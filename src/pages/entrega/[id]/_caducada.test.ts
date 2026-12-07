// El "_" inicial evita que Astro trate este archivo como una ruta.
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { supabaseAdmin as db } from "../../../lib/supabase-admin";
import GalleryPage from "../[id].astro";
import { POST as download } from "./descarga";

// Tests de integración contra Supabase real, con un cliente y sesiones TEST
// que se borran al terminar (cada sesión borra en cascada su galería).
const env = import.meta.env;
const hasCreds = Boolean(env.SUPABASE_SERVICE_ROLE_KEY);

const EXPIRED_MESSAGE =
  "Esta galería ha caducado. Las galerías están disponibles durante 10 días. Si necesitas tus fotos, escríbele a Laura.";
const DAY = 24 * 60 * 60 * 1000;

// Abre la URL de la galería (sin código), como lo hace el cliente
async function openUrl(galleryId: string) {
  const container = await AstroContainer.create();
  return container.renderToString(GalleryPage, {
    params: { id: galleryId },
    request: new Request(`http://localhost/entrega/${galleryId}`),
  });
}

describe.skipIf(!hasCreds)("Galería caducada (integración)", () => {
  let clientId = "";

  // Galería creada (primera foto subida) hace `daysAgo` días
  async function galleryCreatedDaysAgo(daysAgo: number) {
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
      .insert({
        session_id: s.data.id,
        code: "TESTCD",
        created_at: new Date(Date.now() - daysAgo * DAY).toISOString(),
      })
      .select("id, code")
      .single();
    if (g.error) throw g.error;
    return g.data;
  }

  beforeAll(async () => {
    const c = await db.from("clients").insert({ name: "TEST caducidad GAL-10" }).select("id").single();
    if (c.error) throw c.error;
    clientId = c.data.id;
  });

  afterAll(async () => {
    if (clientId) await db.from("sessions").delete().eq("client_id", clientId);
    if (clientId) await db.from("clients").delete().eq("id", clientId);
  });

  it("con más de 10 días, al abrir la URL se ve el mensaje de galería caducada y no se pide el código", async () => {
    const gallery = await galleryCreatedDaysAgo(11);

    const html = await openUrl(gallery.id);

    expect(html.replace(/\s+/g, " ")).toContain(EXPIRED_MESSAGE);
    expect(html).not.toMatch(/<input[^>]*name="code"/);
  });

  it("con la galería caducada, la descarga no entrega ninguna foto aunque el código sea correcto", async () => {
    const gallery = await galleryCreatedDaysAgo(11);
    // Una foto registrada en la galería (el archivo no hace falta: no debe llegar a pedirse)
    const p = await db
      .from("gallery_photos")
      .insert({ gallery_id: gallery.id, r2_key: `galleries/${gallery.id}/test.jpeg`, filename: "foto.jpeg" });
    if (p.error) throw p.error;

    // Como si el cliente tuviera la galería abierta y tocara descargar la foto 1
    const request = new Request(`http://localhost/entrega/${gallery.id}/descarga`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: gallery.code, n: 1 }),
    });
    const res = (await download({ params: { id: gallery.id }, request } as never)) as Response;

    expect(res.ok).toBe(false);
    expect(await res.text()).not.toMatch(/https?:\/\//);
  });

  it("con menos de 10 días, al abrir la URL se pide el código como siempre", async () => {
    const gallery = await galleryCreatedDaysAgo(9);

    const html = await openUrl(gallery.id);

    expect(html).toMatch(/<input[^>]*name="code"/);
    expect(html.replace(/\s+/g, " ")).not.toContain(EXPIRED_MESSAGE);
  });
});
