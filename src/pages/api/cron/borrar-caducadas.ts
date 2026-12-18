import type { APIRoute } from "astro";
import { supabaseAdmin } from "../../../lib/supabase-admin";
import { purgeExpired } from "../../../lib/galleries";

export const prerender = false;

// Lo llama el cron de Vercel una vez al día (vercel.json). Vercel manda
// "Authorization: Bearer <CRON_SECRET>"; sin ese secreto nadie más puede ejecutarlo.
export const GET: APIRoute = async ({ request }) => {
  const secret = import.meta.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("No autorizado", { status: 401 });
  }
  try {
    return Response.json(await purgeExpired(supabaseAdmin));
  } catch (err) {
    console.error("Borrado de galerías caducadas falló:", err);
    return new Response("Error", { status: 500 });
  }
};
