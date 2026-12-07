// El "_" inicial evita que Astro trate este archivo como una ruta.
import { readFile } from "node:fs/promises";
import { AwsClient } from "aws4fetch";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { supabaseAdmin as db } from "../../../lib/supabase-admin";
import { registerPhoto, startUpload } from "../../../lib/galleries";
import { POST } from "./descarga";

// Tests de integración contra Supabase y R2 reales, con un cliente y una sesión TEST
// que se borran al terminar (la sesión borra en cascada su galería y sus fotos).
const env = import.meta.env;
const hasCreds = Boolean(env.SUPABASE_SERVICE_ROLE_KEY && env.R2_BUCKET);

const FIRST = "public/images/foto-laura-1.jpeg";
const SECOND = "public/images/retrato-naury-color.jpeg";
const uploadedKeys: string[] = [];

// Pide a la ruta de descarga el enlace de la foto n (1, 2…) de la galería
function askDownload(galleryId: string, code: string, n: number) {
  const request = new Request(`http://localhost/entrega/${galleryId}/descarga`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, n }),
  });
  return POST({ params: { id: galleryId }, request } as never) as Promise<Response>;
}

describe.skipIf(!hasCreds)("Descargar una foto (integración)", () => {
  let clientId = "";
  let gallery = { id: "", code: "" };

  beforeAll(async () => {
    const c = await db.from("clients").insert({ name: "TEST descarga GAL-08" }).select("id").single();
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

    // Dos fotos, subidas en orden: la 1 y luego la 2
    for (const [file, filename] of [
      [FIRST, "IMG_0001.jpeg"],
      [SECOND, "IMG_4321.jpeg"],
    ]) {
      const { gallery: g, uploads } = await startUpload(db, s.data.id, [filename]);
      gallery = g;
      uploadedKeys.push(uploads[0].key);
      const put = await fetch(uploads[0].uploadUrl, { method: "PUT", body: await readFile(file) });
      expect(put.ok).toBe(true);
      await registerPhoto(db, g.id, uploads[0].key, filename);
    }
  });

  afterAll(async () => {
    const aws = new AwsClient({
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      service: "s3",
      region: "auto",
    });
    const base = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;
    await Promise.all(uploadedKeys.map((k) => aws.fetch(`${base}/${k}`, { method: "DELETE" })));
    if (clientId) await db.from("sessions").delete().eq("client_id", clientId);
    if (clientId) await db.from("clients").delete().eq("id", clientId);
  });

  it("con el código correcto, descargar la foto 2 entrega la foto original con el nombre laura-rodriguez-navidad-02", async () => {
    const res = await askDownload(gallery.id, gallery.code, 2);
    expect(res.status).toBe(200);
    const { url } = await res.json();

    const file = await fetch(url);
    expect(file.ok).toBe(true);
    // El navegador la guarda como archivo, con el nombre amable y la extensión original
    expect(file.headers.get("content-disposition")).toBe(
      'attachment; filename="laura-rodriguez-navidad-02.jpeg"',
    );
    // Es la foto 2, en resolución original (bytes idénticos)
    const downloaded = Buffer.from(await file.arrayBuffer());
    expect(downloaded.equals(await readFile(SECOND))).toBe(true);
  });

  it("con un código incorrecto no se obtiene enlace de descarga", async () => {
    const wrong = gallery.code === "ZZZZZZ" ? "YYYYYY" : "ZZZZZZ";

    const res = await askDownload(gallery.id, wrong, 2);

    expect(res.ok).toBe(false);
    expect(await res.text()).not.toMatch(/https?:\/\//);
  });
});
