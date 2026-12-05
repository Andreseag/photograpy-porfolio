# Contexto del proyecto — Laura Rodríguez Fotografía

Portafolio web y panel de gestión para **Laura Rodríguez Fotografía**, fotógrafa profesional en Colombia
(familia, retratos, niños, bebés/newborn, embarazadas y bodas).

- Dominio: `https://laurarodriguezfotografia.com`
- Idioma del sitio y del código de negocio: **español** (textos, mensajes de error, nombres de estados).
- Zona horaria de negocio: **America/Bogota (UTC-5, sin horario de verano)**. Moneda: **COP**.

El proyecto tiene dos partes:

1. **Sitio público** (portafolio): home, galería, reservas y una encuesta navideña.
2. **Panel admin privado** (`/admin`): CRM ligero de clientes y sesiones fotográficas, con calendario
   y sincronización automática de reservas desde Cal.com.

---

## Stack

| Pieza | Tecnología |
|---|---|
| Framework | Astro 6 (`astro.config.mjs` en la raíz) |
| Deploy | Vercel (`@astrojs/vercel`). Páginas públicas estáticas; admin y API con `export const prerender = false` (SSR) |
| Base de datos y auth | Supabase (`@supabase/supabase-js`, `@supabase/ssr` con cookies) |
| Estilos | CSS puro con variables (`src/styles/global.css`, `src/styles/admin.css`). Sin Tailwind |
| Tipografía | Cormorant Garamond (display) + Jost (cuerpo), vía Google Fonts |
| Imágenes | `sharp` (dev), archivos en `public/images/` (webp/jpeg) |
| Reservas | Cal.com (enlace público + webhook) y WhatsApp |
| Encuesta navideña | Google Sheets vía endpoint (`PUBLIC_SHEETS_ENDPOINT`, p. ej. Apps Script) |

Paleta (variables en `global.css`): tonos salvia (`--sage*`), crema (`--cream`, `--warm-white`),
piedra (`--stone`) y tinta (`--ink`, `--ink-soft`). Estética: minimalista, cálida, delicada.

## Comandos

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # salida en dist/
npm run preview
```

---

## Estructura

```
astro.config.mjs        ← config REAL (adapter Vercel). Ver "Archivos legados".
src/
├── data/site.ts        ← Contenido central del sitio: SITE, ABOUT, SERVICES, GALLERY_ITEMS,
│                          GALLERY_FILTERS, BOOKING_PLATFORMS, SOCIAL_LINKS. Editar aquí el contenido.
├── components/         ← Secciones del sitio público
│   ├── Nav, Hero, Stats, Services, GalleryPreview, About, Booking, Footer
│   └── ClientForm, SessionForm   ← formularios reutilizados por el admin
├── layouts/
│   ├── Layout.astro       ← HTML base público, SEO / OG image
│   ├── AdminLayout.astro  ← base del admin (login)
│   └── AdminPanel.astro   ← shell del admin con navegación
├── lib/
│   ├── supabase.ts        ← cliente SSR (anon key + cookies del request)
│   ├── supabase-admin.ts  ← cliente con SERVICE ROLE (solo servidor; usado por el webhook)
│   ├── clients.ts         ← parseo/validación del formulario de clientes
│   └── sessions.ts        ← estados, tipos de sesión, parseo de formulario, fechas Bogotá, formato COP
├── middleware.ts       ← protege /admin/* (excepto /admin/login); expone locals.user y locals.supabase
├── pages/
│   ├── index.astro, galeria.astro            ← sitio público
│   ├── navidad.astro                         ← encuesta de decoración navideña (activa)
│   ├── navidad-old.astro                     ← versión anterior de la encuesta
│   ├── admin/
│   │   ├── login.astro, logout.ts
│   │   ├── index.astro                       ← dashboard (próximas sesiones, conteo de clientes)
│   │   ├── calendario.astro                  ← vista mensual (?mes=YYYY-MM), semanas lunes→domingo
│   │   ├── clientes/ index, nuevo, [id]
│   │   └── sesiones/ index, nueva, [id]
│   └── api/webhooks/cal.ts                   ← webhook de Cal.com
└── styles/ global.css, admin.css
public/
├── images/             ← fotos del portafolio (hero, galería, retratos de Laura)
├── navidad/            ← imágenes de las opciones de la encuesta
├── og-image.png, favicon.svg, robots.txt
```

---

## Modelo de datos (Supabase)

Inferido del código (no hay migraciones en el repo):

**`clients`**: `id`, `name` (obligatorio), `phone`, `email`, `notes`.

**`sessions`**: `id`, `client_id` → clients, `type`, `starts_at` / `ends_at` (timestamptz, UTC),
`location`, `price` (entero COP), `status`, `notes`, `cal_uid` (uid de la reserva en Cal.com),
`source` (p. ej. `"cal"`).

- Estados (`STATUSES` en `lib/sessions.ts`): `cotizada` → `confirmada` → `realizada` → `entregada`, o `cancelada`.
- Tipos (`SESSION_TYPES`): Familia, Retrato, Bebé, Embarazo, Niños, Boda, Otro.
  Las sesiones creadas por el webhook llegan con tipo `"Por definir"` para que Laura las complete.

## Flujos clave

- **Auth admin**: email + contraseña con Supabase (`signInWithPassword`). El middleware redirige a
  `/admin/login` si no hay usuario. Las páginas admin usan `Astro.locals.supabase` (respeta RLS del usuario).
- **Fechas**: los formularios usan `datetime-local` en hora de Bogotá; `parseSessionForm` convierte a ISO
  UTC con offset `-05:00` y `toLocalInput` hace lo inverso. Mostrar con `formatDate` (es-CO, TZ Bogotá).
- **Webhook Cal.com** (`POST /api/webhooks/cal`):
  - Valida firma HMAC-SHA256 (`x-cal-signature-256`) con `CAL_WEBHOOK_SECRET`, leyendo el cuerpo crudo.
  - `BOOKING_CREATED`: busca cliente por email (o lo crea) e inserta sesión `confirmada`; idempotente por `cal_uid`.
  - `BOOKING_RESCHEDULED`: actualiza la sesión con `rescheduleUid`; si no existe, crea una nueva.
  - `BOOKING_CANCELLED`: marca la sesión como `cancelada`.
  - Responde 500 ante errores para que Cal.com reintente.
- **Encuesta navideña**: `navidad.astro` muestra opciones de decoración y envía el voto a `PUBLIC_SHEETS_ENDPOINT`.

## Variables de entorno

| Variable | Uso |
|---|---|
| `PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `PUBLIC_SUPABASE_ANON_KEY` | Cliente SSR del admin |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo servidor (webhook). Nunca exponer al cliente |
| `CAL_WEBHOOK_SECRET` | Firma del webhook de Cal.com |
| `PUBLIC_SHEETS_ENDPOINT` | Endpoint de Google Sheets para la encuesta navideña |

---

## Convenciones

- Contenido editable del sitio va en `src/data/site.ts`, no hardcodeado en componentes.
- Toda página/endpoint que lea sesión o base de datos debe declarar `export const prerender = false`.
- Validación de formularios en `src/lib/*.ts` (funciones `parse*Form` que devuelven `{ values, error }`).
- Mensajes al usuario en español; formatos `es-CO`.
- Commits estilo Conventional Commits con emoji: `feat: ... :sparkles:`.

## Archivos legados / deuda técnica a tener en cuenta

- `src/package.json`, `src/package-lock.json`, `src/astro.config.mjs` y `src/README.md` son copias antiguas;
  la configuración válida es la de la raíz.
- `achs.css` y `asdasd.css` en la raíz parecen archivos sueltos sin uso.
- `dist/` está versionado en git aunque es salida de build.
- `.gitignore` es el de Next.js (el repo nació con Create Next App); no ignora `dist/`.
- `.env` se ignora en git; la plantilla de variables está en `.env.example`. El `.env` estuvo versionado
  en commits anteriores, así que las claves que contenía deben rotarse.
- `admin/login.astro` tiene `console.log` de depuración.
- `site.ts` tiene teléfono/WhatsApp de ejemplo en `SITE` (`+57 300 000 0000`) distinto al real usado en
  `BOOKING_PLATFORMS` y `SOCIAL_LINKS`.
- No hay tests ni migraciones SQL en el repo.
