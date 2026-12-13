import type { APIRoute } from "astro";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deletePhoto, registerPhoto, startUpload } from "../../../../lib/galleries";

export const prerender = false;

// Protegido por el middleware (/admin/*): solo Laura con sesión iniciada.
// action "start":    { filenames: string[] }               → galería + enlaces de subida a R2
// action "register": { galleryId, key, filename }          → registra una foto ya subida
// action "delete":   { photoId }                            → borra una foto de la galería
export const POST: APIRoute = async ({ params, request, locals }) => {
  const db = (locals as { supabase: SupabaseClient }).supabase;
  const sessionId = String(params.id);
  const body = await request.json().catch(() => null);

  try {
    if (body?.action === "start" && Array.isArray(body.filenames)) {
      return Response.json(await startUpload(db, sessionId, body.filenames.map(String)));
    }
    if (body?.action === "register" && body.galleryId && body.key && body.filename) {
      await registerPhoto(db, String(body.galleryId), String(body.key), String(body.filename));
      return Response.json({ ok: true });
    }
    if (body?.action === "delete" && body.photoId) {
      await deletePhoto(db, sessionId, String(body.photoId));
      return Response.json({ ok: true });
    }
    return new Response("Petición no válida", { status: 400 });
  } catch (err) {
    console.error("Operación con fotos falló:", err);
    return new Response("Error", { status: 500 });
  }
};
