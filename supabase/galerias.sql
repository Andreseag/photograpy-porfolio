-- GAL-02 · Galerías de entrega
-- Ejecutar una vez en Supabase → SQL Editor.

create table public.galleries (
  id uuid primary key default gen_random_uuid(),         -- va en la URL: /entrega/<id>
  session_id uuid not null unique references public.sessions(id) on delete cascade,
  code text not null,                                     -- código de acceso (6 caracteres)
  created_at timestamptz not null default now()
);

create table public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  r2_key text not null unique,                            -- ruta del archivo en R2
  filename text not null,                                 -- nombre original del archivo
  created_at timestamptz not null default now()
);

create index gallery_photos_gallery_id_idx on public.gallery_photos (gallery_id);

-- Solo el panel (usuarios con sesión iniciada) lee y escribe.
-- La página pública verifica el código en el servidor con la service role key.
alter table public.galleries enable row level security;
alter table public.gallery_photos enable row level security;

create policy "admin gestiona galerías" on public.galleries
  for all to authenticated using (true) with check (true);

create policy "admin gestiona fotos de galerías" on public.gallery_photos
  for all to authenticated using (true) with check (true);
