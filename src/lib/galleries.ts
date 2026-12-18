import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE } from "../data/site";
import { deleteFile, downloadUrl, uploadUrl } from "./r2";

// Código de acceso: 6 caracteres, mayúsculas y números sin los que se confunden (0/O, 1/I/L)
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generateCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

const galleryUrl = (id: string) => `${SITE.url}/entrega/${id}`;

async function getOrCreateGallery(db: SupabaseClient, sessionId: string) {
  const found = await db
    .from("galleries")
    .select("id, code")
    .eq("session_id", sessionId)
    .maybeSingle();
  if (found.error) throw found.error;
  if (found.data) return found.data;

  const created = await db
    .from("galleries")
    .insert({ session_id: sessionId, code: generateCode() })
    .select("id, code")
    .single();
  if (created.error) throw created.error;
  return created.data;
}

// Cada galería pertenece a una sola sesión: Supabase la devuelve como objeto
const sessionType = (session: unknown) => (session as { type: string }).type;

// "Niños" → "ninos", "Por definir" → "por-definir" (para el nombre de las descargas)
const slug = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, "-");

const LINK_SECONDS = 15 * 60;

// Las galerías caducan a los 10 días de subir la primera foto (cuando se crea la galería)
const EXPIRES_MS = 10 * 24 * 60 * 60 * 1000;
const hasExpired = (createdAt: string) => Date.now() - new Date(createdAt).getTime() > EXPIRES_MS;

// Fecha en que caduca la galería (null si no existe)
export async function galleryExpiresAt(db: SupabaseClient, galleryId: string) {
  const { data, error } = await db
    .from("galleries")
    .select("created_at")
    .eq("id", galleryId)
    .maybeSingle();
  if (error) throw error;
  return data && new Date(new Date(data.created_at).getTime() + EXPIRES_MS);
}

// Galería de una sesión, si ya existe (no la crea)
export async function getGallery(db: SupabaseClient, sessionId: string) {
  const { data, error } = await db
    .from("galleries")
    .select("id, code")
    .eq("session_id", sessionId)
    .maybeSingle();
  if (error) throw error;
  return data && { id: data.id as string, code: data.code as string, url: galleryUrl(data.id) };
}

// Prepara la subida de fotos de una sesión: crea su galería la primera vez
// y devuelve un enlace de subida directa a R2 por cada archivo.
export async function startUpload(db: SupabaseClient, sessionId: string, filenames: string[]) {
  const g = await getOrCreateGallery(db, sessionId);
  const uploads = await Promise.all(
    filenames.map(async (filename) => {
      const ext = filename.split(".").pop()?.toLowerCase() || "jpg";
      const key = `galleries/${g.id}/${crypto.randomUUID()}.${ext}`;
      return { filename, key, uploadUrl: await uploadUrl(key, LINK_SECONDS) };
    }),
  );
  return {
    gallery: { id: g.id as string, code: g.code as string, url: galleryUrl(g.id) },
    uploads,
  };
}

// Registra una foto ya subida a R2 en la galería
export async function registerPhoto(
  db: SupabaseClient,
  galleryId: string,
  key: string,
  filename: string,
) {
  const { error } = await db
    .from("gallery_photos")
    .insert({ gallery_id: galleryId, r2_key: key, filename });
  if (error) throw error;
}

// Página pública: devuelve las fotos solo si el código coincide con el de la galería
export async function openGallery(db: SupabaseClient, galleryId: string, code: string) {
  const { data, error } = await db
    .from("galleries")
    .select("code, sessions(type), gallery_photos(filename, r2_key, created_at)")
    .eq("id", galleryId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.code !== code) return null;

  const rows = [...data.gallery_photos].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const photos = await Promise.all(
    rows.map(async (p) => ({
      filename: p.filename as string,
      url: await downloadUrl(p.r2_key, LINK_SECONDS),
    })),
  );
  return { type: sessionType(data.sessions), photos };
}

// Enlace para guardar la foto n (1, 2… en orden de subida), solo si el código coincide.
// Se genera al momento, así funciona aunque la galería lleve mucho rato abierta.
export async function photoDownload(db: SupabaseClient, galleryId: string, code: string, n: number) {
  const { data, error } = await db
    .from("galleries")
    .select("code, created_at, sessions(type), gallery_photos(r2_key, created_at)")
    .eq("id", galleryId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.code !== code || hasExpired(data.created_at)) return null;

  const rows = [...data.gallery_photos].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const photo = rows[n - 1];
  if (!photo) return null;
  const ext = photo.r2_key.split(".").pop();
  const name = `laura-rodriguez-${slug(sessionType(data.sessions))}-${String(n).padStart(2, "0")}.${ext}`;
  return { url: await downloadUrl(photo.r2_key, LINK_SECONDS, name) };
}

// Quita una foto de la galería de una sesión: primero el archivo y luego el registro,
// así, si algo falla, la foto sigue en el panel y se puede volver a intentar.
export async function deletePhoto(db: SupabaseClient, sessionId: string, photoId: string) {
  const found = await db
    .from("gallery_photos")
    .select("r2_key, galleries!inner(session_id)")
    .eq("id", photoId)
    .eq("galleries.session_id", sessionId)
    .single();
  if (found.error) throw found.error;

  await deleteFile(found.data.r2_key);

  const { error } = await db.from("gallery_photos").delete().eq("id", photoId);
  if (error) throw error;
}

// Borra las fotos (archivo en R2 y registro) de las galerías caducadas (GAL-15).
// La galería misma se conserva: así su URL sigue mostrando el mensaje de caducada.
// Si una foto falla se sigue con las demás; la siguiente ejecución la vuelve a intentar.
export async function purgeExpired(db: SupabaseClient) {
  const limit = new Date(Date.now() - EXPIRES_MS).toISOString();
  const { data, error } = await db
    .from("galleries")
    .select("gallery_photos(id, r2_key)")
    .lt("created_at", limit);
  if (error) throw error;

  let deleted = 0;
  let failed = 0;
  for (const photo of data.flatMap((g) => g.gallery_photos)) {
    try {
      await deleteFile(photo.r2_key);
      const { error } = await db.from("gallery_photos").delete().eq("id", photo.id);
      if (error) throw error;
      deleted++;
    } catch (err) {
      console.error("No se pudo borrar una foto caducada:", err);
      failed++;
    }
  }
  return { deleted, failed };
}

// Fotos de la galería de una sesión, con un enlace temporal para mostrarlas
export async function listPhotos(db: SupabaseClient, sessionId: string) {
  const { data, error } = await db
    .from("gallery_photos")
    .select("id, filename, r2_key, galleries!inner(session_id)")
    .eq("galleries.session_id", sessionId)
    .order("created_at");
  if (error) throw error;
  return Promise.all(
    data.map(async (p) => ({
      id: p.id as string,
      filename: p.filename as string,
      url: await downloadUrl(p.r2_key, LINK_SECONDS),
    })),
  );
}
