# Palabras de Vida

Sitio de la comunidad con panel administrativo para publicar prédicas en video y
podcasts en audio.

- **Next.js 16** (App Router, React 19)
- **Neon Postgres** — el catálogo de contenido
- **Supabase Storage** — los archivos de audio y video
- Autenticación del panel por contraseña única + cookie firmada

## Por qué dos servicios

Neon es Postgres: guarda filas, no archivos. Un mp4 en la base de datos sería
caro y lento, y no permitiría saltar al minuto 20 sin descargar todo. Así que:

| Servicio | Qué guarda |
|---|---|
| **Neon** | Título, descripción, duración, fecha, tipo, y la **ruta** del archivo |
| **Supabase Storage** | El mp4/mp3 en sí, servido por HTTP con CDN y saltos de tiempo |

---

## Puesta en marcha

### 1. Base de datos (Neon)

1. Crea un proyecto en [neon.tech](https://neon.tech).
2. Copia la cadena **Pooled connection** de *Connection Details*.
3. Ponla en `.env.local` como `DATABASE_URL`.
4. Aplica el esquema:

```bash
pnpm db:migrate
```

El script lleva registro en la tabla `schema_migrations`, así que es seguro
correrlo varias veces: solo aplica lo que falte. Cada migración corre dentro de
una transacción.

### 2. Almacenamiento (Supabase)

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En el **SQL Editor de Supabase** (no el de Neon — son dos consolas distintas),
   ejecuta [`db/supabase/storage.sql`](db/supabase/storage.sql). Eso crea el bucket
   `media` con lectura pública y límite de 50 MB por archivo.
3. Copia la URL del proyecto y la clave `service_role` a `.env.local`.

### 3. Variables de entorno

```bash
cp .env.example .env.local
```

| Variable | Dónde se saca |
|---|---|
| `DATABASE_URL` | Neon → Connection Details → Pooled connection |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → Data API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys → `service_role` |
| `ADMIN_PASSWORD` | La eliges tú. Larga y única. |
| `ADMIN_SESSION_SECRET` | `openssl rand -base64 32` |

> ⚠️ `DATABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` son secretas. No las pongas
> nunca en una variable que empiece por `NEXT_PUBLIC_`, y no las subas a git.

### 4. Levantar el sitio

```bash
pnpm install
```

```bash
pnpm dev
```

- Sitio público: <http://localhost:3000>
- Panel: <http://localhost:3000/admin>

---

## Cómo publica contenido el pastor

1. Entra a `/admin` y escribe la contraseña.
2. **Cargar contenido** → selecciona el archivo (mp3, m4a, mp4, mov, wav, ogg).
3. Opcionalmente añade la **foto del mensaje** (jpg, png o webp, hasta 5 MB).
   Sin foto, las tarjetas usan una imagen de relleno y los podcasts un icono.
4. El navegador lee la duración del archivo y detecta si un `.mp4` trae imagen o
   es solo audio, para publicarlo en la sección correcta.
5. El archivo sube **directo a Supabase**, sin pasar por el servidor de la web —
   por eso hay barra de progreso y por eso no aplica el límite de 4.5 MB de las
   funciones serverless.
6. Al terminar se guarda la fila en Neon y el contenido aparece en el sitio.

Desde la tabla del panel se puede **despublicar** (queda como borrador, invisible
para el público y sin contar reproducciones) o **borrar** (elimina también el
archivo del almacenamiento).

---

## Eventos

Un evento es puntual (*"el 12 de diciembre"*) o recurrente (*"cada domingo a
las 10"*, *"el día 15 de cada mes"*). Se guarda **la regla, no las
ocurrencias**: generar una fila por cada domingo del año llenaría la tabla de
ruido y habría que ir creando más cada temporada. La próxima fecha se calcula
al mostrar.

Los eventos puntuales desaparecen del sitio pasadas 36 horas de su fecha; los
recurrentes siempre tienen una próxima vez.

> La zona horaria está fija en `America/Bogota` ([lib/events.ts](lib/events.ts)).
> El servidor de Vercel corre en UTC, y calcular "el próximo domingo a las 10"
> con su reloj dejaría los eventos cinco horas corridos. Si la comunidad se
> muda de país, ese es el único valor a cambiar.

Cada evento admite además un afiche, un lugar y un enlace de inscripción que
lleva a un formulario externo.

## Recursos

Cuatro formas de compartir material, cada una con su propio formulario:

| Tipo | Qué es | Cómo lo recibe el visitante |
|---|---|---|
| **Documento** | PDF o Word, hasta 20 MB | Se descarga |
| **Enlace** | Spotify, un plan de lectura, un formulario | Abre en otra pestaña |
| **Lectura** | Un devocional escrito en el panel | Se lee en `/recursos/<slug>` |
| **Imagen** | Un versículo gráfico, un afiche | Se abre a tamaño completo |

Los recursos aparecen en dos lugares: un adelanto de tres en la portada y la
lista completa en [`/recursos`](/recursos), agrupada por categoría. Marcar uno
como **destacado** lo sube al principio.

> El texto de una lectura se guarda como texto plano y se muestra partiendo por
> líneas en blanco, no interpretando HTML. Es a propósito: permitir marcado
> abriría la puerta a inyectar cualquier cosa en el sitio.

---

## Límite de tamaño de archivo

El plan **gratuito de Supabase** permite **50 MB por archivo** y 1 GB en total.

| Contenido | Peso aproximado | ¿Entra en el plan gratis? |
|---|---|---|
| Audio 40 min a 128 kbps | ~38 MB | Sí, justo |
| Audio 40 min a 192 kbps | ~57 MB | No |
| Video 40 min en 1080p | 1–2 GB | No, ni cerca |

**Para video pesado hay dos caminos:**

- **Gratis:** súbelo a YouTube y pega el enlace en el campo *"O pega un enlace de
  YouTube"*. El sitio lo incrusta y reproduce igual, sin consumir almacenamiento.
- **Pago:** plan Pro de Supabase (US$25/mes) sube el límite a 50 GB por archivo.
  Si lo activas, cambia el límite en dos lugares:
  1. `NEXT_PUBLIC_MAX_UPLOAD_MB` en `.env.local`
  2. Supabase → Storage → `media` → Settings → File size limit

---

## Estructura

```
app/
  page.tsx                     Sitio público (Server Component, lee de Neon)
  admin/
    login/page.tsx             Formulario de acceso
    (panel)/                   Rutas protegidas por sesión
      layout.tsx               Guarda: sin sesión → redirige a /admin/login
      page.tsx                 Panel de contenido
  api/
    admin/login|logout         Sesión del panel
    admin/upload-url           Emite la URL firmada para subir a Storage
    admin/content              Crear contenido
    admin/content/[id]         Publicar / despublicar / borrar
    play/[id]                  Contador de reproducciones (público)

lib/
  db.ts                        Conexión a Neon por HTTP
  queries.ts                   Consultas del sitio y del panel
  storage.ts                   URL pública de los archivos del bucket
  supabase-admin.ts            Cliente de Supabase, solo para Storage
  auth.ts                      Firma y verificación de la cookie de sesión
  content.ts                   Tipos, slugify, normalización de filas
  probe-media.ts               Lee duración y detecta si un mp4 es audio o video
  media.ts                     Formatos permitidos
  format.ts                    Duraciones, fechas, tamaños

components/
  site/                        Sitio público
  admin/                       Panel

db/
  neon/migrations/             Esquema de Neon        → pnpm db:migrate
  supabase/storage.sql         Bucket de Supabase     → pegar en SU SQL Editor

scripts/migrate.mjs            Runner de migraciones
```

## Modelo de seguridad

- El navegador **nunca** habla directo con Postgres. Todas las consultas pasan
  por Server Components o rutas de `/api`, que son las que filtran borradores.
  Por eso la base no necesita Row Level Security: solo se conecta el servidor.
- Las escrituras verifican la sesión antes de tocar nada. El layout del panel es
  comodidad de navegación; la defensa real está en cada ruta de API.
- El bucket `media` es de **lectura** pública pero **no tiene política de
  escritura**: la única forma de subir es con una URL firmada que emite el
  servidor tras comprobar la sesión.
- La cookie de sesión es `httpOnly`, firmada con HMAC-SHA256, y expira a las 8 horas.
- El login tiene un freno de 8 intentos por IP cada 10 minutos. Vive en memoria,
  así que en serverless es por instancia — suficiente para un panel de una sola
  clave, pero no es un rate limiter real.

## Problemas comunes

**"NEXT_PUBLIC_SUPABASE_URL sigue con el valor de plantilla"**
Supabase no está configurado. Los archivos no van a Neon: necesitas crear el
proyecto de Supabase, ejecutar `db/supabase/storage.sql` y poner la URL y la
clave `service_role` en `.env.local`. Mientras tanto puedes publicar contenido
con enlaces de YouTube, que no tocan el almacenamiento.

**"El bucket media no existe todavía"**
Las credenciales son correctas pero falta ejecutar
[`db/supabase/storage.sql`](db/supabase/storage.sql) en el SQL Editor de Supabase.

**`ERROR: relation "storage.buckets" does not exist`**
Estás ejecutando `db/supabase/storage.sql` en la consola de **Neon**. Ese archivo
va en el SQL Editor de **Supabase**: `storage` es un esquema propio de Supabase
que Neon no tiene. Las dos consolas se llaman igual, por eso confunde.

**"Supabase rechazó la clave"**
Pusiste la clave `anon` en lugar de la `service_role`. La primera es pública y no
puede escribir en el bucket.

**"No hay conexión con la base de datos" en el panel**
Revisa `DATABASE_URL` y que hayas corrido `pnpm db:migrate`. El sitio público
sigue en pie durante un corte: muestra los estados vacíos en vez de caerse.

**`password authentication failed for user 'neondb_owner'` de forma intermitente**
No es la contraseña. Neon en plan gratuito suspende el cómputo tras unos minutos
sin uso, y al despertar su pooler devuelve ese error engañoso. La capa de datos
reintenta hasta 3 veces con espera creciente, así que normalmente ni lo notas.
Si el mensaje es constante y no intermitente, ahí sí revisa la contraseña.

> Solo se reintentan errores que garantizan que la consulta nunca llegó a
> Postgres. Un corte a media consulta no se reintenta: el INSERT pudo haberse
> ejecutado y reintentarlo duplicaría contenido.

**El archivo pesa más del límite**
El plan gratuito de Supabase corta en 50 MB por archivo. Ver la sección de
límites más arriba.

## Comandos

```bash
pnpm db:migrate
```

```bash
pnpm typecheck
```

```bash
pnpm build
```
