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
  compartido/                 ← piezas que usan todas las páginas
    navbar.tsx
    footer.tsx
  modulos/                    ← una carpeta por sección o tema
    inicio/                   hero, "¿Por qué AATOPBC?", contacto
    socios/                   datos.ts (contacto), perfiles.ts (fichas), directorio.tsx
    catalogo/                 datos.ts (productos/experiencias), catalogo.tsx
    categorias/               datos.ts (lista), contenido.ts (texto de cada página), categorias.tsx
    destinos/                 datos.ts, destinos.tsx
    mesa-directiva/           datos.ts, mesa-directiva.tsx
    panel/                    acceso (sesion.ts, acciones.ts) y edición (guardar.ts, validacion.ts, editor-*.tsx)
    bolsa-tramos/             Bolsa de Tramos Vacíos (/panel/tramos): datos.ts, formato.ts, acciones.ts, tablero.tsx
public/
  images/<módulo>/            ← imágenes de cada módulo (socios, productos, categorias…)
  fonts/                      ← tipografías
  navidad/                    ← micrositio estático → aatopbc.com/navidad
  __forms.html                ← formularios de Netlify (no borrar)
```

## Dónde edito…

| Quiero cambiar… | Archivo |
|---|---|
| Datos de contacto de un socio (contacto, teléfono, correo, WhatsApp, redes) | `src/modulos/socios/datos.ts` |
| La ficha de un socio (descripción, equipo, cobertura) | `src/modulos/socios/perfiles.ts` |
| Un producto o experiencia del catálogo | `src/modulos/catalogo/datos.ts` |
| La lista de categorías o su color/imagen | `src/modulos/categorias/datos.ts` |
| El texto de una página de categoría | `src/modulos/categorias/contenido.ts` |
| Un destino | `src/modulos/destinos/datos.ts` |
| La mesa directiva | `src/modulos/mesa-directiva/datos.ts` |
| Correo o teléfono de la asociación | `src/compartido/footer.tsx`, `src/modulos/inicio/contacto.tsx` y `src/app/(sitio)/aviso-de-privacidad/page.tsx` |
| Orden de las secciones del inicio | `src/app/(sitio)/page.tsx` |
| Menú de navegación | `src/compartido/navbar.tsx` |
| Quién puede entrar al panel de socios | Supabase → Table Editor → `accesos` (ver `supabase/LEEME.md`) |
| Qué puede editar una empresa en el panel y sus límites | `src/modulos/panel/validacion.ts` |
| Recuperar un producto que una empresa quitó en el panel | Supabase → Table Editor → `productos`, `activo = true` (ver `supabase/LEEME.md`) |
| Qué empresas entran a la Bolsa de Tramos Vacíos | `/panel/tramos` como admin → "Empresas del piloto", o Supabase → `bolsa_participantes` |
| Zonas de origen y destino de la Bolsa | `/panel/tramos` como admin → "Administrar zonas" |
| Reglas del piloto, unidades y tipos de tramo de la Bolsa | `src/modulos/bolsa-tramos/datos.ts` |
| De dónde leen las páginas los socios y productos (archivos o Supabase) | `src/compartido/datos-sitio.ts` y `supabase/LEEME.md` |

**Si Supabase ya está activo** (ver `supabase/LEEME.md`), los socios, fichas y productos se editan en Supabase, no en los `.ts`.

**Importante:** el `nombre` de un socio debe ser idéntico en `socios/datos.ts`, en `perfiles.ts` y en el campo `empresa` de cada producto de `catalogo/datos.ts`. Así es como se enlazan.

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
