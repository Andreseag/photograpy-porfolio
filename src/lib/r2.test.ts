import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { AwsClient } from "aws4fetch";
import { afterAll, describe, expect, it } from "vitest";
import { downloadUrl, uploadUrl } from "./r2";

// Tests de integración contra el bucket real de R2.
// Se saltan si las credenciales no están en .env.
const env = import.meta.env;
const hasR2 = Boolean(
  env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET,
);

const PHOTO = "public/images/retrato-naury-black.jpeg";
const created: string[] = [];
const testKey = () => {
  const key = `test/${randomUUID()}.jpeg`;
  created.push(key);
  return key;
};

describe.skipIf(!hasR2)("R2 (integración)", () => {
  afterAll(async () => {
    // Limpieza: borra los archivos de prueba
    const aws = new AwsClient({
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      service: "s3",
      region: "auto",
    });
    const base = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;
    await Promise.all(created.map((k) => aws.fetch(`${base}/${k}`, { method: "DELETE" })));
  });

  it("una foto en resolución original subida con un enlace de subida se descarga idéntica", async () => {
    const original = await readFile(PHOTO);
    const key = testKey();

    const put = await fetch(await uploadUrl(key, 60), { method: "PUT", body: original });
    expect(put.ok).toBe(true);

    const get = await fetch(await downloadUrl(key, 60));
    expect(get.ok).toBe(true);
    const downloaded = Buffer.from(await get.arrayBuffer());

    expect(downloaded.length).toBe(original.length);
    expect(downloaded.equals(original)).toBe(true);
  });

  it("una foto guardada no se puede abrir sin enlace firmado", async () => {
    const key = testKey();
    const put = await fetch(await uploadUrl(key, 60), {
      method: "PUT",
      body: await readFile(PHOTO),
    });
    expect(put.ok).toBe(true);

    // La dirección directa de la foto, sin firma
    const plain = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}/${key}`;
    const get = await fetch(plain);

    expect(get.status).toBeGreaterThanOrEqual(400);
    expect(get.status).toBeLessThan(500);
  });

  it("un enlace de descarga vencido ya no abre la foto", async () => {
    const key = testKey();
    const put = await fetch(await uploadUrl(key, 60), {
      method: "PUT",
      body: await readFile(PHOTO),
    });
    expect(put.ok).toBe(true);

    const link = await downloadUrl(key, 1); // vence en 1 segundo
    // Espera 5 s: el enlace se firma con el reloj local y el de R2 puede ir unos segundos por detrás
    await new Promise((r) => setTimeout(r, 5_000));
    const get = await fetch(link);

    expect(get.status).toBe(403);
  });
});
