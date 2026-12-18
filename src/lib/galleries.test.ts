import { readFile } from "node:fs/promises";
import { AwsClient } from "aws4fetch";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { supabaseAdmin as db } from "./supabase-admin";
import { deletePhoto, listPhotos, purgeExpired, openGallery, photoDownload, registerPhoto, startUpload } from "./galleries";

const PHOTO = "public/images/retrato-naury-black.jpeg";
const uploadedKeys: string[] = [];

// Tests de integración contra Supabase (y R2) reales.
// Crean un cliente y una sesión marcados TEST y los borran al terminar
// (la sesión borra en cascada su galería y sus fotos).
const env = import.meta.env;
const hasCreds = Boolean(env.SUPABASE_SERVICE_ROLE_KEY && env.R2_BUCKET);

// Código: 6 caracteres, mayúsculas y números sin 0/O/1/I/L
const CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
const URL_RE = /^https:\/\/photograpy-porfolio\.vercel\.app\/entrega\/[0-9a-f-]{36}$/;

describe.skipIf(!hasCreds)("Galerías (integración)", () => {
  let clientId = "";
  let sessionId = "";

  beforeAll(async () => {
    const c = await db.from("clients").insert({ name: "TEST galerías" }).select("id").single();
    if (c.error) throw c.error;
    clientId = c.data.id;
    const s = await db
      .from("sessions")
      .insert({
        client_id: clientId,
        type: "Navidad",
        starts_at: new Date().toISOString(),
        status: "realizada",
        notes: "TEST",
      })
      .select("id")
      .single();
    if (s.error) throw s.error;
    sessionId = s.data.id;
  });

  afterAll(async () => {
    // Borra de R2 las fotos subidas por los tests
    const aws = new AwsClient({
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      service: "s3",
      region: "auto",
    });
    const base = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;
    await Promise.all(uploadedKeys.map((k) => aws.fetch(`${base}/${k}`, { method: "DELETE" })));

    // Todas las sesiones del cliente TEST (la principal y las creadas en cada test)
    if (clientId) await db.from("sessions").delete().eq("client_id", clientId);
    if (clientId) await db.from("clients").delete().eq("id", clientId);
  });

  it("al subir la primera foto, la sesión obtiene una galería con URL y un código de 6 caracteres", async () => {
    const { gallery } = await startUpload(db, sessionId, ["foto-1.jpeg"]);

    expect(gallery.url).toMatch(URL_RE);
    expect(gallery.code).toMatch(CODE_RE);
  });

  it("la misma sesión conserva su URL y su código aunque se suban más fotos", async () => {
    const first = await startUpload(db, sessionId, ["foto-2.jpeg"]);
    const second = await startUpload(db, sessionId, ["foto-3.jpeg", "foto-4.jpeg"]);

    expect(second.gallery.url).toBe(first.gallery.url);
    expect(second.gallery.code).toBe(first.gallery.code);
  });

  it("una foto subida aparece en la lista de fotos de la sesión en el panel", async () => {
    const { gallery, uploads } = await startUpload(db, sessionId, ["retrato.jpeg"]);
    const [upload] = uploads;
    uploadedKeys.push(upload.key);

    const put = await fetch(upload.uploadUrl, { method: "PUT", body: await readFile(PHOTO) });
    expect(put.ok).toBe(true);
    await registerPhoto(db, gallery.id, upload.key, "retrato.jpeg");

    const photos = await listPhotos(db, sessionId);
    const photo = photos.find((p) => p.filename === "retrato.jpeg");
    expect(photo).toBeDefined();
    expect((await fetch(photo!.url)).ok).toBe(true); // el panel puede mostrarla
  });

  it("con la URL y el código correcto se obtienen todas las fotos de la galería", async () => {
    const { gallery, uploads } = await startUpload(db, sessionId, ["familia-1.jpeg", "familia-2.jpeg"]);
    const body = await readFile(PHOTO);
    for (const u of uploads) {
      uploadedKeys.push(u.key);
      expect((await fetch(u.uploadUrl, { method: "PUT", body })).ok).toBe(true);
      await registerPhoto(db, gallery.id, u.key, u.filename);
    }
    // Total de fotos registradas en la galería, contado directo en la base de datos
    const { count } = await db
      .from("gallery_photos")
      .select("id", { count: "exact", head: true })
      .eq("gallery_id", gallery.id);

    const opened = await openGallery(db, gallery.id, gallery.code);

    expect(opened).not.toBeNull();
    expect(opened!.photos).toHaveLength(count!);
    expect(opened!.photos.map((p) => p.filename)).toEqual(
      expect.arrayContaining(["familia-1.jpeg", "familia-2.jpeg"]),
    );
    for (const p of opened!.photos) expect((await fetch(p.url)).ok).toBe(true);
  });

  it("al eliminar una foto desaparece solo esa, y también su archivo", async () => {
    const { gallery, uploads } = await startUpload(db, sessionId, ["borrar.jpeg", "conservar.jpeg"]);
    const body = await readFile(PHOTO);
    for (const u of uploads) {
      uploadedKeys.push(u.key);
      expect((await fetch(u.uploadUrl, { method: "PUT", body })).ok).toBe(true);
      await registerPhoto(db, gallery.id, u.key, u.filename);
    }
    const before = await listPhotos(db, sessionId);
    const target = before.find((p) => p.filename === "borrar.jpeg")!;

    await deletePhoto(db, sessionId, target.id);

    const after = await listPhotos(db, sessionId);
    expect(after.map((p) => p.id)).toEqual(before.filter((p) => p.id !== target.id).map((p) => p.id));
    expect((await fetch(target.url)).status).toBe(404);
  });

  it("borra las fotos de las galerías caducadas (archivo y registro) y deja intactas las vigentes", async () => {
    const body = await readFile(PHOTO);
    const DAY = 24 * 60 * 60 * 1000;
    async function galleryWithPhoto(daysAgo: number) {
      const s = await db
        .from("sessions")
        .insert({ client_id: clientId, type: "Familia", starts_at: new Date().toISOString(), status: "entregada", notes: "TEST" })
        .select("id")
        .single();
      if (s.error) throw s.error;
      const { gallery, uploads } = await startUpload(db, s.data.id, ["vieja.jpeg"]);
      uploadedKeys.push(uploads[0].key);
      expect((await fetch(uploads[0].uploadUrl, { method: "PUT", body })).ok).toBe(true);
      await registerPhoto(db, gallery.id, uploads[0].key, "vieja.jpeg");
      const up = await db
        .from("galleries")
        .update({ created_at: new Date(Date.now() - daysAgo * DAY).toISOString() })
        .eq("id", gallery.id);
      if (up.error) throw up.error;
      return { sessionId: s.data.id, galleryId: gallery.id };
    }
    const old = await galleryWithPhoto(11);
    const fresh = await galleryWithPhoto(9);
    const oldPhoto = (await listPhotos(db, old.sessionId))[0];

    const result = await purgeExpired(db);

    expect(result.deleted).toBeGreaterThanOrEqual(1);
    expect(await listPhotos(db, old.sessionId)).toHaveLength(0);
    expect((await fetch(oldPhoto.url)).status).toBe(404);
    expect(await listPhotos(db, fresh.sessionId)).toHaveLength(1);
    // La galería caducada se conserva, para seguir mostrando el mensaje de caducada
    const kept = await db.from("galleries").select("id").eq("id", old.galleryId).maybeSingle();
    expect(kept.data).not.toBeNull();
  });

  it("con un código incorrecto no se obtiene ninguna foto", async () => {
    const { gallery } = await startUpload(db, sessionId, []);
    const wrong = gallery.code === "ZZZZZZ" ? "YYYYYY" : "ZZZZZZ";

    expect(await openGallery(db, gallery.id, wrong)).toBeNull();
  });

  it("una sesión que no es de Navidad también tiene galería, y sus descargas llevan su tipo", async () => {
    const s = await db
      .from("sessions")
      .insert({
        client_id: clientId,
        type: "Niños",
        starts_at: new Date().toISOString(),
        status: "realizada",
        notes: "TEST",
      })
      .select("id")
      .single();
    if (s.error) throw s.error;

    const { gallery, uploads } = await startUpload(db, s.data.id, ["foto.jpeg"]);
    const [upload] = uploads;
    uploadedKeys.push(upload.key);
    expect((await fetch(upload.uploadUrl, { method: "PUT", body: await readFile(PHOTO) })).ok).toBe(true);
    await registerPhoto(db, gallery.id, upload.key, "foto.jpeg");

    expect((await openGallery(db, gallery.id, gallery.code))!.type).toBe("Niños");
    const link = await photoDownload(db, gallery.id, gallery.code, 1);
    const file = await fetch(link!.url);
    expect(file.headers.get("content-disposition")).toBe(
      'attachment; filename="laura-rodriguez-ninos-01.jpeg"',
    );
  });
});
