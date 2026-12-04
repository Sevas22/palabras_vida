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
   ejecuta [`db/supabase/storage.sql`](db/supabase/storage.sql). Eso crea dos buckets:
   `media`, de lectura pública y 50 MB por archivo, para el contenido gratuito;
   `privado`, sin ninguna política de lectura, donde aterrizan los comprobantes de
   pago; y `curso`, también cerrado, con el material de las clases de FORMA. A los
   dos cerrados solo se llega con URLs firmadas que caducan.
3. Copia la URL del proyecto y la clave `service_role` a `.env.local`.

> Si ya tenías los buckets de antes, vuelve a ejecutar el archivo: es idempotente, y
> además de crear los que falten añade PDF y Word a los tipos permitidos de `media`. Sin eso el
> panel deja elegir un PDF en Recursos y Supabase lo rechaza siempre.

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

## Las subpáginas

El contenido gratuito se agrupa en programas, cada uno con su página y su
color:

| Subpágina | Dirección |
|---|---|
| Predicaciones | `/predicaciones` |
| Cartas sin filtro | `/cartas-sin-filtro` |
| Pa' toda la vida | `/pa-toda-la-vida` |
| Biblia aventuras | `/biblia-aventuras` |

Viven en la tabla `secciones`, no en una lista del código: renombrar un
programa, reordenarlos o apagar uno no debería necesitar un despliegue. Las
cuatro aparecen en la portada con cuántas publicaciones lleva cada una.

Al cargar contenido se elige su programa, y desde la tabla del panel se puede
recolocar cualquier pieza con el desplegable de su fila. La sección es
opcional: lo que se publicó antes de que existieran quedó sin asignar y sigue
visible mientras tanto.

> Las direcciones van en la raíz (`/predicaciones`, no `/programas/...`)
> porque se comparten por WhatsApp y se dictan en voz alta. Next.js resuelve
> antes los segmentos fijos, así que `/admin`, `/recursos` y `/forma` siguen
> ganando — pero por eso mismo no se puede crear una sección con uno de esos
> nombres: quedaría inalcanzable.

---

## FORMA — la escuela

[`/forma`](/forma) es la Escuela de Formación Mazurén: un servicio **pago**,
con marca propia (negro, Inter, aguamarina y naranja) y cuatro escuelas —
Líderes, Predicadores, Líderes de Célula y Alcance.

Comparte proyecto con el sitio de la iglesia, pero no comparte ni un estilo:
todo cuelga de `.forma-zona` en la hoja de estilos. El kit de marca está en
[`public/marca/`](public/marca/LEEME-marca-forma.md).

### Usuarios de verdad

El panel antiguo se abre con una contraseña única compartida. Eso sirve para
una persona que publica prédicas, no para una escuela donde cada estudiante
entra a lo suyo. FORMA trae su propio sistema:

- Contraseñas cifradas con **PBKDF2-HMAC-SHA256**, 600 000 iteraciones (lo que
  recomienda OWASP). Sin dependencias nativas: usa `crypto.subtle`, que va
  igual en cualquier entorno. El número de iteraciones se guarda dentro del
  hash, así que subirlo más adelante no invalida las contraseñas viejas.
- **Sesiones en la base de datos**, no en una cookie autocontenida. En un
  curso pago hace falta poder cerrar una sesión concreta —una cuenta
  compartida, un equipo prestado, un reembolso— y con una cookie firmada sin
  estado no hay forma de revocar nada hasta que caduque.
- Se guarda el **hash** del token de sesión, nunca el token: leer la tabla no
  da accesos vivos.
- Duran 12 horas para `admin` y `profesor`, 30 días para `estudiante`.

Los dos sistemas conviven a propósito: `/admin` sigue funcionando igual que
siempre mientras se construye el resto. Cuando el administrador tenga su
usuario real se retira la contraseña única.

### Crear el primer administrador

```bash
pnpm crear-admin correo@ejemplo.com "Nombre Apellido"
```

Imprime una contraseña al azar una sola vez. Para elegirla tú, ponla en la
variable `PASSWORD` — no se pasa como argumento porque los argumentos quedan
en el historial del terminal. Si el correo ya existe, le cambia la contraseña
y lo asciende a administrador, que es lo que hace falta cuando alguien la
olvida.

### Matrícula: de la consignación al cupo

El panel tiene su propia pestaña, **Escuela FORMA**, con tres caras:

| Pestaña | Para qué |
|---|---|
| **Solicitudes** | La bandeja. Cada tarjeta trae el contacto de quien pide el cupo y un botón para abrir su comprobante. Se aprueba o se rechaza, y el rechazo exige un motivo porque es lo que la persona lee en su aula. |
| **Promociones** | Una promoción es un grupo que empieza en una fecha. Ahí se pone el precio, el cupo, las fechas y **dónde consignar**. Mientras esté en *borrador* nadie la ve. |
| **Códigos** | `ABCD-2345` para quien entra sin comprobante: el que pagó en efectivo, un invitado, una beca. La inscripción nace aprobada. |

Y el camino de la persona:

1. Crea su cuenta en `/forma/registro`.
2. En `/forma/inscripcion` elige escuela, lee dónde consignar y sube una foto
   del comprobante o el PDF del banco. El archivo va del navegador a Supabase
   directamente, sin pasar por el servidor, por el límite de 4,5 MB de Vercel.
3. Su aula (`/forma/aula`) le dice en qué va: en revisión, aprobada o
   rechazada con el motivo.
4. A quien rechazan puede volver a intentarlo con una foto que se lea. Su
   solicitud revive en vez de chocar contra la de antes.

Nada de esto toca el `/admin` de siempre: la contraseña única sigue abriendo
el panel entero, códigos y comprobantes incluidos.

### El catálogo: 10 módulos de 6 clases

La forma la puso el cliente y es igual en las cuatro escuelas:

| | Clase a clase | Por módulo |
|---|---|---|
| Una clase | $ 10.000 | — |
| Un módulo (6 clases) | $ 60.000 | **$ 50.000** |
| Una escuela (10 módulos) | $ 600.000 | **$ 500.000** |

Son **240 clases** entre las cuatro escuelas. La migración siembra el
esqueleto entero —40 módulos, 240 clases, todo sin publicar— para que al
administrador le toque ponerles nombre y no crearlas una por una.

El dinero entra por módulo, así que **estar inscrito ya no abre nada**.
Estar inscrito significa *es alumno de esta escuela*; lo que abre contenido
es tener un **acceso**, y los accesos se compran de a un módulo:

1. El comprobante de la inscripción **es** el pago del módulo 1. No hay
   matrícula aparte.
2. Del 2 al 10 se pagan desde el aula: la persona sube el comprobante y el
   pago aparece en *Pagos de módulos*, en la pestaña Escuela FORMA.
3. Al aprobarlo se le abre el módulo, y sus seis clases salen **de a una por
   semana** contadas desde ese día. Quien compra el módulo 3 en marzo y quien
   lo compra en junio tienen cada uno sus seis semanas.
4. Una clase puede llevar fecha fija en vez de semana, para cuando un grupo
   avanza junto y nadie debe adelantarse.

El panel tiene una pestaña **Catálogo** con el árbol: escuela → módulo →
clase → materiales. Publicar un módulo lo pone a la venta; publicar una
clase la hace visible a quien pagó ese módulo, cuando le llegue su semana.

> **El video y los 50 MB.** Una clase grabada de 45 minutos pesa entre 300 y
> 600 MB y el plan gratuito de Supabase no acepta más de 50 MB por archivo.
> Mientras tanto hay dos caminos, los dos previstos en la tabla `materiales`:
> subir ahí los PDF, imágenes y audio, y pegar el enlace del video subido a
> YouTube (**no listado**) o a Vimeo, que se ve incrustado dentro del aula.
> El día que todo se mude a un VPS se añade `'vps'` al check de esa tabla y
> se cambia `urlDeMaterial` en `lib/acceso.ts`. Las filas no se tocan:
> guardan una ruta relativa, nunca una URL completa.

### Lo que todavía no está

Certificados, notas y seguimiento de quién vio qué.

> **Antes de subir un solo video del curso**: el bucket `media` es de lectura
> pública, lo que está bien para las prédicas gratuitas y mal para contenido
> pagado — cualquiera con la URL la reenvía. El material de FORMA necesita un
> bucket privado y URLs firmadas de pocas horas, emitidas por una ruta que
> antes compruebe que esa persona está inscrita y que esa semana ya se le
> abrió.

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
  page.tsx                     Portada (Server Component, lee de Neon)
  [seccion]/page.tsx           Las subpáginas: /predicaciones, /cartas-sin-filtro...
  recursos/                    Lista de recursos y páginas de lectura
  forma/                       LA ESCUELA — marca y sesión propias
    layout.tsx                 Envuelve todo en .forma-zona + fuente Inter
    page.tsx                   Portada de FORMA y las cuatro escuelas
    registro|entrar/           Crear cuenta y entrar
    inscripcion/page.tsx       Elegir escuela, subir comprobante o canjear código
    aula/page.tsx              Aula: módulos, clases y candados
    modulo/[id]/page.tsx       Pagar un módulo suelto
    clase/[id]/page.tsx        Ver la clase (video, PDF, audio)
  admin/
    login/page.tsx             Acceso del panel (contraseña única, el de siempre)
    (panel)/                   Contenido, eventos, recursos, escuela y catálogo
      escuela/page.tsx         Solicitudes, pagos, promociones y códigos
      catalogo/                Módulos, clases y material del curso
  api/
    admin/...                  Panel: sesión, subidas y CRUD
    admin/inscripcion/[id]     Aprobar o rechazar una solicitud
    admin/comprobante/[pagoId] Abre el comprobante con una URL firmada de 10 min
    admin/cohorte|codigo       Promociones y códigos de acceso
    admin/modulo|clase         Editar y publicar el catálogo
    admin/material[-url]       Subir o enlazar el material de una clase
    admin/pago/[id]            Aprobar el pago de un módulo suelto
    forma/registro|entrar|salir  Usuarios de la escuela
    forma/inscripcion|codigo   Pedir el cupo: con comprobante o con código
    forma/compra               Pagar un módulo del 2 al 10
    forma/comprobante-url      Firma la subida del comprobante al bucket privado
    play/[id]                  Contador de reproducciones (público)

lib/
  db.ts                        Conexión a Neon por HTTP, con reintentos
  queries.ts                   Consultas del sitio, del panel y de FORMA
  auth.ts                      Panel antiguo: cookie firmada, contraseña única
  passwords.ts                 FORMA: cifrado PBKDF2 (lleva 'server-only')
  reglas-password.ts           Reglas compartidas con el formulario
  sesion.ts                    FORMA: sesiones en base de datos
  usuarios.ts                  FORMA: alta y autenticación
  guardia.ts                   ¿Quien pregunta puede administrar? Las dos puertas
  inscripciones.ts             Cohortes, inscripciones, pagos y códigos
  catalogo.ts                  Módulos, clases y la regla de desbloqueo
  acceso.ts                    La puerta del contenido pagado y las URLs
  freno.ts                     Freno por IP contra fuerza bruta
  secciones.ts                 Las subpáginas del sitio gratuito
  escuelas.ts                  Las cuatro escuelas de FORMA
  content.ts                   Tipos, slugify, normalización de filas
  storage.ts                   Nombres de los tres buckets y URL pública
  admin-storage.ts             Borrar del bucket y firmar lo del privado
  supabase-admin.ts            Cliente de Supabase, solo para Storage
  probe-media.ts               Lee duración y detecta si un mp4 es audio o video
  media.ts / format.ts         Formatos permitidos · duraciones, fechas, tamaños

components/
  site/                        Sitio público
  forma/                       Escuela
  admin/                       Panel

public/marca/                  Kit de marca de FORMA (logos, fondos, LEEME)

db/
  neon/migrations/             Esquema de Neon        → pnpm db:migrate
  supabase/storage.sql         Buckets de Supabase    → pegar en SU SQL Editor

scripts/
  migrate.mjs                  Runner de migraciones
  crear-admin.mjs              Primer administrador   → pnpm crear-admin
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
- El bucket `privado` no tiene ninguna de las dos. Un comprobante lleva el
  nombre de una persona y un número de cuenta, así que solo se abre por
  `/api/admin/comprobante/[pagoId]`, que comprueba la sesión y redirige a una
  URL firmada de diez minutos. Esas URLs no se generan al pintar la bandeja:
  si lo hicieran, quedarían veinte enlaces válidos dentro del HTML de una
  página que el administrador quizá deja abierta.
- El archivo se guarda con un uuid por nombre, nunca con el de quien lo sube:
  la ruta viaja en la petición y no tiene por qué contar de quién es el pago.
- La cookie de sesión es `httpOnly`, firmada con HMAC-SHA256, y expira a las 8 horas.
- Las contraseñas de FORMA van cifradas con PBKDF2, y de las sesiones se
  guarda el hash del token, no el token. Al entrar se responde lo mismo para
  un correo que no existe y para una contraseña equivocada: distinguirlos
  regalaría la lista de quién está inscrito.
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
pnpm crear-admin correo@ejemplo.com "Nombre Apellido"
```

```bash
pnpm typecheck
```

```bash
pnpm build
```
