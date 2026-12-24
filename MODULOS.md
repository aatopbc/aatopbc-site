# Organización del proyecto por módulos

El sitio de la AATOPBC está organizado por **módulos**: cada sección de la página tiene su propia carpeta con sus datos y sus componentes. Para editar una sección, abre su carpeta. Para agregar una sección nueva, crea una carpeta más.

## Estructura

```
src/
  app/                        ← solo rutas (cada carpeta es una URL)
    layout.tsx                ← <html>, fuentes y metadatos generales
    globals.css               ← estilos globales y colores
    (sitio)/                  ← grupo de rutas; "(sitio)" no aparece en la URL
      layout.tsx              ← navbar + pie, una sola vez para todo el sitio
      page.tsx                ← inicio: aquí se elige el orden de las secciones
      aviso-de-privacidad/    → /aviso-de-privacidad
      categorias/[slug]/      → /categorias/enoturismo, …
      destinos/[slug]/        → /destinos/tijuana, …
      socios/[slug]/          → /socios/tebsa-transportes, …
    baches/                   → /baches: Mapa de Baches a pantalla completa (sin navbar ni pie); /baches/boton: solo el botón, para junto a Google Maps
    api/cron/diario/          → trabajo diario de la cobranza (cuotas, recordatorios, mora); lo llama netlify/functions/cobranza-diario.mjs
    api/cron/observatorio/    → recordatorios del Observatorio (lunes y miércoles 8 am); lo llama netlify/functions/observatorio-recordatorios.mjs
    api/baches/               → API del mapa: baches, registro, login, logout, me, reportes, reparado
    panel/baches/             → /panel/baches: administración del mapa (también /baches/admin)
  compartido/                 ← piezas que usan todas las páginas
    navbar.tsx
    footer.tsx
  modulos/                    ← una carpeta por sección o tema
    inicio/                   hero, "¿Por qué AATOPBC?", contacto
    socios/                   tipos de los datos (datos.ts, perfiles.ts), directorio.tsx
    catalogo/                 tipo Producto (datos.ts), catalogo.tsx
    categorias/               datos.ts (lista), contenido.ts (texto de cada página), categorias.tsx
    destinos/                 datos.ts, destinos.tsx
    mesa-directiva/           datos.ts, mesa-directiva.tsx
    panel/                    acceso (sesion.ts, acciones.ts), edición (guardar.ts, validacion.ts, editor-*.tsx) y administración (admin.ts, historial.ts)
    bolsa-tramos/             Bolsa de Tramos Vacíos (/panel/tramos): datos.ts, formato.ts, acciones.ts, tablero.tsx
    baches/                   Mapa de Baches (/baches): datos.ts (reglas), pantalla.tsx, mapa.tsx, boton-bache.tsx, cola.ts (sin conexión), sesion.ts y pin.ts (operadores), admin-*.ts(x) (/panel/baches)
    cobranza/                 Estado de cuenta del socio (/panel/estado-cuenta, /panel/documentos, /panel/datos-fiscales) y Tesorería (/panel/tesoreria): datos.ts, servidor*.ts, acciones*.ts, vista-*.tsx
    flotilla/                 Censo de flotilla (/panel/flotilla): datos.ts (tipos de unidad), validacion.ts, acciones.ts, formulario.tsx, vista-empresa.tsx, vista-aatopbc.tsx (censo completo), publico.ts y totales.tsx (sección del inicio)
    observatorio/             Observatorio Turístico (/panel/observatorio): datos.ts, fechas.ts, calculos.ts, acciones.ts, vista-socio.tsx, vista-secretaria.tsx
public/
  images/<módulo>/            ← imágenes de cada módulo (socios, productos, categorias…)
  fonts/                      ← tipografías
  navidad/                    ← micrositio estático → aatopbc.com/navidad
  __forms.html                ← formularios de Netlify (no borrar)
```

## Dónde edito…

| Quiero cambiar… | Archivo |
|---|---|
| Contacto, ficha, logo o productos de un socio | aatopbc.com/panel (la empresa, o un admin en «Empresas y accesos» → Editar) |
| Agregar, renombrar, ocultar o mostrar una empresa | `/panel/admin` como admin |
| Correo con el que una empresa entra al panel | `/panel/admin` → la empresa → «Correo de acceso» |
| Colaboradores de una empresa (hasta 3, sin estado de cuenta) | `/panel/admin` → la empresa → «Colaboradores» |
| Deshacer un cambio o recuperar un producto quitado | `/panel/admin/historial` |
| La lista de categorías o su color/imagen | `src/modulos/categorias/datos.ts` |
| El texto de una página de categoría | `src/modulos/categorias/contenido.ts` |
| Un destino | `src/modulos/destinos/datos.ts` |
| La mesa directiva | `src/modulos/mesa-directiva/datos.ts` |
| Correo o teléfono de la asociación | `src/compartido/footer.tsx`, `src/modulos/inicio/contacto.tsx` y `src/app/(sitio)/aviso-de-privacidad/page.tsx` |
| Orden de las secciones del inicio | `src/app/(sitio)/page.tsx` |
| Menú de navegación | `src/compartido/navbar.tsx` |
| Quién es administrador del panel | Supabase → Table Editor → `accesos`, `es_admin` (ver `supabase/LEEME.md`) |
| Qué puede editar una empresa en el panel y sus límites | `src/modulos/panel/validacion.ts` |
| Qué empresas entran a la Bolsa de Tramos Vacíos | `/panel/tramos` como admin → "Empresas del piloto", o Supabase → `bolsa_participantes` |
| Qué empresas capturan en el Observatorio Turístico | `/panel/observatorio` como admin → "Empresas del piloto" |
| Tipos de servicio, estados, fuentes y reglas de conteo del Observatorio | `src/modulos/observatorio/datos.ts` (los tipos también en `supabase/migrations/20261213000000_observatorio.sql`) |
| Tipos de unidad y capacidades usuales del censo de flotilla | `src/modulos/flotilla/datos.ts` (los tipos también en `supabase/migrations/20261224000000_flotilla.sql`) |
| Desde cuántas empresas se publican los totales de flotilla en el inicio | la función `flotilla_publica` en `supabase/migrations/20261225000000_flotilla_publica.sql` |
| Pausar los recordatorios de una empresa, ver a quién se le mandaron o enviar una prueba | `/panel/observatorio` como admin → "Recordatorios" |
| Texto y destinatarios de los recordatorios del Observatorio | `src/modulos/observatorio/recordatorios-reglas.ts`; envío en `recordatorios.ts`; se programa en `netlify/functions/observatorio-recordatorios.mjs` |
| Encender, probar o apagar los recordatorios del Observatorio | Netlify → variable `OBSERVATORIO_RECORDATORIOS` (`activo`, `prueba` o vacía) |
| Zonas de origen y destino de la Bolsa | `/panel/tramos` como admin → "Administrar zonas" |
| Reglas del piloto, unidades y tipos de tramo de la Bolsa | `src/modulos/bolsa-tramos/datos.ts` |
| Aprobar operadores del Mapa de Baches, mandar su PIN, dar de baja o eliminar baches | `/panel/baches` como admin |
| Reglas del Mapa de Baches (radio, precisión del GPS, límites) | `src/modulos/baches/datos.ts` y la función `baches_registrar_reporte` en `supabase/migrations/20261214000000_baches.sql` |
| Activar o apagar «baches reparados» (votos «Ya no está» de los operadores) | `/panel/baches` como admin → Baches → Activar (ver `supabase/LEEME.md`) |
| Oficio mensual de baches (destinatario, texto, folio) | `/panel/baches/oficio` como admin; corte y agrupado en `src/modulos/baches/oficio.ts`, diseño en `vista-oficio.tsx` |
| Cómo se obtiene la carretera y el municipio de cada bache | `src/modulos/baches/lugar.ts` (OpenStreetMap) |
| Ícono y manifest del mapa instalable | `src/modulos/baches/icono.tsx` y `public/baches/manifest.webmanifest` |
| Cuota mensual, inscripción, día de vencimiento, días para mora y fecha de inicio de la cobranza | Supabase → Table Editor → `cobranza_ajustes` |
| Quién es tesorería, presidencia o secretaría | Supabase → Table Editor → `accesos`, columna `rol_consejo` |
| Qué correos manda la cobranza y qué día (recordatorios, adeudo, mora) | `src/modulos/cobranza/reglas-cron.ts`; envío en `cron.ts` y `correo.ts`; se programa en `netlify/functions/cobranza-diario.mjs` |
| A quién le llega la alerta de mora (Art. 20) | Supabase → `cobranza_ajustes`, columna `avisos_mora` |
| Validar comprobantes, registrar pagos o agregar adeudos anteriores | `/panel/tesoreria` (tesorería o admin) |
| Procedimiento de mora (Art. 20): informar, notificar, fecha límite y baja | `/panel/tesoreria/mora`; plazos en Supabase → `cobranza_ajustes` (`plazo_notificar`, `plazo_liquidar`); reglas en `supabase/migrations/20261222000000_cobranza_mora.sql` |
| Texto del oficio de notificación de adeudo | `src/modulos/cobranza/vista-oficio-mora.tsx` |
| Reportes (contador, asamblea, lista de voto) | `/panel/tesoreria/reportes` (Consejo o admin); consultas en `src/modulos/cobranza/servidor-reportes.ts` |
| Cuenta bancaria que ven los socios para pagar | Supabase → Table Editor → `cobranza_cuenta` (no ponerla en el código: el repositorio es público) |
| A qué empresas se les genera cuota mensual | Supabase → `empresas`, columna `cobranza_activa` |
| Reglas de cobranza (aplicación de pagos, estatus, permisos) | `supabase/migrations/20261218000000_cobranza.sql` |
| Los PDF de Estatutos, Reglamento y Código de Ética | Supabase → Storage → `documentos` (nombres en la tabla `documentos`) |
| Cómo leen las páginas los socios y productos (Supabase) | `src/compartido/datos-sitio.ts` y `supabase/LEEME.md` |

Los socios, fichas y productos viven en Supabase y se editan en el panel: ya no hay copias en archivos `.ts`. Para trabajar en tu computadora necesitas `.env.local` (copia `.env.example`, ver `supabase/LEEME.md`).

## Cómo se ve un módulo

```
src/modulos/<nombre>/
  datos.ts        ← la información (tipos + listas). Sin diseño.
  <nombre>.tsx    ← el componente que muestra la sección
  index.ts        ← exporta lo que el resto del sitio puede usar
```

Reglas:

- Las **páginas** (`src/app/...`) importan desde el módulo completo: `import { socios } from "@/modulos/socios";`
- **Dentro** de un módulo, importa el archivo exacto (`./datos`, `@/modulos/categorias/datos`), no el `index.ts`. Así los componentes de cliente (`"use client"`) no cargan código que no necesitan.
- Las imágenes del módulo van en `public/images/<nombre>/`.
- Los nombres de carpetas y archivos van en minúsculas, con guiones y sin acentos: `mesa-directiva`, `preorden-navidad`.

## Agregar un módulo nuevo

### A) Una sección más en la página de inicio

1. Crea `src/modulos/<nombre>/` con `datos.ts`, `<nombre>.tsx` e `index.ts` (copia la forma de `mesa-directiva/`, que es el módulo más simple).
2. Agrégalo en `src/app/(sitio)/page.tsx`, en el lugar donde quieres que aparezca.
3. Si necesita un enlace en el menú, agrégalo en `src/compartido/navbar.tsx` (`links`) y en `src/compartido/footer.tsx`.

### B) Una página nueva del sitio (con navbar y pie)

1. Crea el módulo como en (A) si tiene datos propios.
2. Crea `src/app/(sitio)/<ruta>/page.tsx`. Solo debe devolver su `<main>`: el navbar y el pie ya los pone `(sitio)/layout.tsx`.
3. Si son varias páginas por elemento (como socios o destinos), usa `src/app/(sitio)/<ruta>/[slug]/page.tsx` con `generateStaticParams`, como en `socios/[slug]/page.tsx`.

### C) Un micrositio independiente (HTML propio, sin navbar ni pie)

Para páginas sueltas como la preorden navideña:

1. Pon el HTML en `public/<nombre>/index.html`.
2. Agrega en `next.config.ts` la regla `{ source: "/<nombre>", destination: "/<nombre>/index.html" }`. Sin ella, la URL corta no funciona.
3. Si usa Netlify Forms, agrega el formulario oculto en `public/__forms.html` con los mismos nombres de campo.

## Antes de publicar

```
npm run lint
npm run build
```

Los dos deben terminar sin errores. Las advertencias de `<img>` ya existían y no bloquean.
