import { AwsClient } from "aws4fetch";

// Enlaces temporales (firmados) para el bucket privado de galerías en Cloudflare R2.
// Solo servidor: usa las credenciales de R2.
const env = import.meta.env;

const aws = new AwsClient({
  accessKeyId: env.R2_ACCESS_KEY_ID,
  secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  service: "s3",
  region: "auto",
});

const objectUrl = (key: string) =>
  `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}/${key}`;

async function signedUrl(
  method: "PUT" | "GET",
  key: string,
  expiresSec: number,
  saveAs?: string,
) {
  const url = new URL(objectUrl(key));
  url.searchParams.set("X-Amz-Expires", String(expiresSec));
  // Con saveAs, R2 responde pidiendo al navegador guardar el archivo con ese nombre
  if (saveAs) url.searchParams.set("response-content-disposition", `attachment; filename="${saveAs}"`);
  const signed = await aws.sign(new Request(url, { method }), { aws: { signQuery: true } });
  return signed.url;
}

export const uploadUrl = (key: string, expiresSec: number) => signedUrl("PUT", key, expiresSec);
export const downloadUrl = (key: string, expiresSec: number, saveAs?: string) =>
  signedUrl("GET", key, expiresSec, saveAs);

// Borra un archivo del bucket (desde el servidor, no necesita CORS)
export async function deleteFile(key: string) {
  const res = await aws.fetch(objectUrl(key), { method: "DELETE" });
  if (!res.ok) throw new Error(`R2 no pudo borrar el archivo (${res.status})`);
}
