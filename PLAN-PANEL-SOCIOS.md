# Plan: panel de socios AATOPBC

Herramienta para que cada empresa asociada edite su propia información en aatopbc.com sin pasar por la AATOPBC ni por el código.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Publicación | **Inmediata.** Lo que guarda la empresa sale al instante; la AATOPBC recibe aviso y puede deshacerlo desde el historial. |
| Acceso | **Enlace por correo** (sin contraseña). La AATOPBC registra qué correo pertenece a cada empresa. |
| Usuarios | **Uno por empresa.** |
| Qué edita la empresa | Contactos (agregar, cambiar, quitar), productos/servicios (agregar, cambiar, quitar), **fotos de productos**, **logo**, **ficha** (descripción, diferenciadores, cobertura, dirección) y **categorías**. |
| Qué edita solo la AATOPBC | Nombre de la empresa y su dirección web en el sitio (`/socios/<slug>`), alta y baja de empresas y de usuarios, y la lista de categorías disponibles. |

## Arquitectura

```
Empresa ──(enlace por correo)──► aatopbc.com/panel  (Next.js, mismo proyecto)
                                      │  guarda con Server Functions
                                      ▼
                                Supabase
                                  ├─ Postgres: empresas, contactos, productos, historial
                                  ├─ Auth: inicio de sesión por enlace
                                  └─ Storage: logos y fotos de productos
                                      │
Visitantes ──► aatopbc.com  ◄── páginas generadas desde la base de datos;
                                 al guardar se actualizan con revalidatePath
```

- **Supabase** reúne la base de datos, el inicio de sesión y las imágenes en un solo servicio con plan gratuito. Hay que revisar sus límites al contratarlo (ver *Riesgos*).
- **El panel vive en el mismo proyecto** como módulo `src/modulos/panel/` con rutas en `src/app/panel/`. Tiene su propio layout, sin el navbar público.
- **El sitio público sigue siendo rápido**: las páginas se generan y se guardan en caché. Al guardar un cambio se llama a `revalidatePath` y solo esas páginas se regeneran en segundos, sin recompilar todo el sitio.
- **Seguridad en dos capas**: el panel solo deja entrar con sesión válida, y además la base de datos tiene reglas (Row Level Security) para que una empresa **solo pueda leer y cambiar sus propias filas**, aunque alguien manipule la página.

## Modelo de datos

Hoy los datos están en `src/modulos/socios/datos.ts`, `perfiles.ts` y `src/modulos/catalogo/datos.ts`. Pasan a estas tablas:

| Tabla | Contenido | Quién edita |
|---|---|---|
| `empresas` | slug, nombre, ciudad, teléfono, WhatsApp, correo, web, Facebook, Instagram, logo, categorías, eslogan, descripción, años de experiencia, segmentos, diferenciadores, cobertura, dirección, activa | La empresa, excepto slug, nombre y activa |
| `contactos` | personas del equipo (nombre, puesto, teléfono, correo) y otros canales (oficina, ventas, horario), con orden; una marcada como **contacto principal** | La empresa |
| `productos` | nombre, descripción, categorías, capacidad, cobertura, duración, precio, incluye, foto, orden, activo | La empresa |
| `usuarios_empresa` | qué usuario (correo) pertenece a qué empresa; uno por empresa | Solo la AATOPBC |
| `administradores` | usuarios de la AATOPBC con acceso total | Solo la AATOPBC |
| `historial` | quién cambió qué, cuándo, valor anterior y nuevo | Nadie; se llena solo |

- **Borrar no borra**: quitar un contacto o producto lo marca como inactivo, así se puede recuperar desde el historial.
- **Categorías**: la lista de 10 categorías sigue en el código (`src/modulos/categorias/datos.ts`). La empresa elige de esa lista y no puede inventar categorías nuevas.
- **Imágenes**: carpeta por empresa en Storage (`empresas/<slug>/…`), solo JPG, PNG o WebP, de 4 MB como máximo. La empresa solo puede escribir en su carpeta.

## Pantallas del panel

| Ruta | Para qué |
|---|---|
| `/panel/entrar` | Escribir el correo y recibir el enlace |
| `/panel` | Resumen de la empresa y enlace a su página pública |
| `/panel/contacto` | Datos generales, logo y lista de contactos (agregar, cambiar, quitar, ordenar) |
| `/panel/ficha` | Descripción, diferenciadores, cobertura, dirección y categorías |
| `/panel/productos` | Lista de productos (agregar, quitar, ordenar) |
| `/panel/productos/[id]` | Editar un producto y su foto |
| `/panel/admin` | Solo AATOPBC: empresas, usuarios, historial y deshacer |

Cada formulario muestra una vista previa de cómo se verá en el sitio y valida en el servidor: formato de teléfono y correo, URLs, largo de los textos y tipo y peso de las imágenes. El texto se guarda como texto plano, sin HTML.

## Avisos

- Cada cambio guardado manda un correo a **info@aatopbc.com** con la empresa, qué cambió y un enlace al historial para deshacerlo.
- Los correos (enlaces de acceso y avisos) salen desde el dominio **aatopbc.com** por un servicio de envío propio (SMTP), no desde el correo de prueba de Supabase, que tiene un límite muy bajo de envíos.

## Fases

| Fase | Qué se entrega | Cambio visible |
|---|---|---|
| **0. Preparación** | Proyecto en Supabase, servicio de correo con el dominio aatopbc.com, variables de entorno en Netlify | Ninguno |
| **1. Datos en la base** | Tablas y reglas de seguridad. Script que copia los 17 socios, sus perfiles y todos los productos actuales. El sitio lee de la base de datos. Se compara página por página que todo se vea igual | Ninguno (debe verse idéntico) |
| **2. Acceso** | Enlace por correo, alta de los 17 correos de empresa, protección de `/panel` | Existe `/panel/entrar` |
| **3. Contacto, ficha y logo** | `/panel/contacto` y `/panel/ficha`, historial y aviso por correo | Las empresas editan su información |
| **4. Productos y fotos** | `/panel/productos` con fotos y categorías | Las empresas editan su catálogo |
| **5. Administración** | `/panel/admin`: usuarios, historial y deshacer. Se retiran los archivos de datos viejos del código | La AATOPBC administra todo desde el panel |

Cada fase se publica por separado con su PR, y el sitio funciona igual entre una fase y otra.

## Riesgos y cómo cubrirlos

| Riesgo | Cómo se cubre |
|---|---|
| El plan gratuito de Supabase puede **pausar el proyecto por inactividad** | Revisar la política vigente al crear el proyecto. Si aplica, programar una consulta periódica o pasar al plan de pago. El sitio público queda en caché, así que una pausa no lo tira; solo afecta al panel |
| Una empresa borra o desordena su información por error | Borrado suave, historial con deshacer y aviso inmediato a info@aatopbc.com |
| Fotos muy pesadas o de mala calidad | Límite de 4 MB, solo JPG, PNG o WebP, y vista previa antes de guardar. Next.js las optimiza al mostrarlas |
| Alguien intenta editar otra empresa | Reglas de seguridad en la base de datos, no solo en la página |
| Cambiar el nombre rompe enlaces | El nombre y el slug solo los cambia la AATOPBC |
| Se pierde el acceso al correo de la empresa | La AATOPBC cambia el correo registrado desde `/panel/admin` |

## Lo que necesita hacer la AATOPBC

- Crear la cuenta de **Supabase** y la del servicio de correo, con la cuenta de la asociación. Claude no puede crear cuentas.
- Confirmar el **correo de acceso de cada empresa**. Por defecto, el del directorio 2026.
- Avisar a las empresas cuando el panel esté listo. Se puede preparar un instructivo corto.
