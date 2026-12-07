// El "_" inicial evita que Astro trate este archivo como una ruta.
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { supabaseAdmin as db } from "../../../lib/supabase-admin";
import GalleryPage from "../[id].astro";

// Tests de integración contra Supabase real, con un cliente y sesiones TEST
// que se borran al terminar (cada sesión borra en cascada su galería).
const env = import.meta.env;
const hasCreds = Boolean(env.SUPABASE_SERVICE_ROLE_KEY);

// La página pide el código / muestra la galería
const asksForCode = (html: string) => /<input[^>]*name="code"/.test(html);
const showsGallery = (html: string) => /id="galeria"/.test(html);

// Escribe el código en la página, como el cliente, y devuelve lo que el servidor deja en el navegador
async function typeCode(galleryId: string, code: string) {
  const container = await AstroContainer.create();
  const res = await container.renderToResponse(GalleryPage, {
    params: { id: galleryId },
    request: new Request(`http://localhost/entrega/${galleryId}`, {
      method: "POST",
      body: new URLSearchParams({ code }),
      headers: { "content-type": "application/x-www-form-urlencoded" },
    }),
  });
  // El container no escribe las cookies en las cabeceras: las tomamos de donde las deja Astro,
  // que es de donde el servidor real saca las cabeceras Set-Cookie
  const cookies = Reflect.get(res, Symbol.for("astro.cookies")) as
    | { consume(): Iterable<string> }
    | undefined;
  const setCookies = cookies ? [...cookies.consume()] : [];
  // Cookies tal como las volvería a enviar el navegador: "nombre=valor; nombre2=valor2"
  return setCookies.map((c) => c.split(";")[0]).join("; ");
}

// Vuelve a abrir la URL desde el mismo navegador (con lo que recordó)
async function reopen(galleryId: string, cookies: string) {
  const container = await AstroContainer.create();
  return container.renderToString(GalleryPage, {
    params: { id: galleryId },
    request: new Request(`http://localhost/entrega/${galleryId}`, { headers: { cookie: cookies } }),
  });
}

describe.skipIf(!hasCreds)("Recordar el código (integración)", () => {
  let clientId = "";

  async function newGallery(code: string) {
    const s = await db
      .from("sessions")
      .insert({
        client_id: clientId,
        type: "Navidad",
        starts_at: new Date().toISOString(),
        status: "entregada",
        notes: "TEST",
      })
      .select("id")
      .single();
    if (s.error) throw s.error;
    const g = await db
      .from("galleries")
      .insert({ session_id: s.data.id, code })
      .select("id, code")
      .single();
    if (g.error) throw g.error;
    return g.data;
  }

  beforeAll(async () => {
    const c = await db.from("clients").insert({ name: "TEST recordar GAL-11" }).select("id").single();
    if (c.error) throw c.error;
    clientId = c.data.id;
  });

  afterAll(async () => {
    if (clientId) await db.from("sessions").delete().eq("client_id", clientId);
    if (clientId) await db.from("clients").delete().eq("id", clientId);
  });

  it("después de escribir el código correcto, al volver a abrir la URL se ve la galería sin pedir el código", async () => {
    const gallery = await newGallery("TESTRA");
    const remembered = await typeCode(gallery.id, gallery.code);

    const html = await reopen(gallery.id, remembered);

    expect(showsGallery(html)).toBe(true);
    expect(asksForCode(html)).toBe(false);
  });

  it("lo recordado de una galería no abre otra galería", async () => {
    // Mismo código en las dos: así solo cuenta a qué galería pertenece lo recordado
    const a = await newGallery("TESTRS");
    const b = await newGallery("TESTRS");
    const rememberedA = await typeCode(a.id, a.code);

    const html = await reopen(b.id, rememberedA);

    expect(asksForCode(html)).toBe(true);
    expect(showsGallery(html)).toBe(false);
  });

  it("con la galería caducada, aunque el código esté recordado, se ve el mensaje de caducada", async () => {
    const gallery = await newGallery("TESTRC");
    const remembered = await typeCode(gallery.id, gallery.code);
    // Pasa el tiempo: la primera foto se subió hace 11 días
    const old = await db
      .from("galleries")
      .update({ created_at: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000).toISOString() })
      .eq("id", gallery.id);
    if (old.error) throw old.error;

    const html = await reopen(gallery.id, remembered);

    expect(html.replace(/\s+/g, " ")).toContain(
      "Esta galería ha caducado. Las galerías están disponibles durante 10 días. Si necesitas tus fotos, escríbele a Laura.",
    );
    expect(showsGallery(html)).toBe(false);
  });
});
