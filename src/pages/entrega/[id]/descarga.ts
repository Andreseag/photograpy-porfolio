import type { APIRoute } from "astro";
import { supabaseAdmin } from "../../../lib/supabase-admin";
import { photoDownload } from "../../../lib/galleries";

export const prerender = false;

// Galería del cliente: { code, n } → { url } para guardar la foto n con su nombre amable
export const POST: APIRoute = async ({ params, request }) => {
  const body = await request.json().catch(() => null);
  const code = String(body?.code ?? "").trim().toUpperCase();
  const n = Number(body?.n);
  if (!code || !Number.isInteger(n) || n < 1) return new Response("Petición no válida", { status: 400 });

  // Un id mal formado hace fallar la consulta: se trata igual que un código incorrecto
  const link = await photoDownload(supabaseAdmin, String(params.id), code, n).catch(() => null);
  if (!link) return new Response("No encontrada", { status: 404 });
  return Response.json(link);
};
