# Supabase · base de datos de socios

Fase 1 del panel de socios (ver `PLAN-PANEL-SOCIOS.md`). Desde esta fase, los
socios, sus fichas y sus productos pueden vivir en Supabase en lugar de los
archivos `.ts`. El sitio se ve exactamente igual.

## Cómo decide el sitio de dónde leer

| Variables en Netlify | El sitio lee de… |
|---|---|
| Sin `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_KEY` | Los archivos `src/modulos/socios/*.ts` y `src/modulos/catalogo/datos.ts` |
| Con las dos variables | Supabase |

Si Supabase está configurado pero falla (o está vacío), el build se detiene y
Netlify deja publicada la versión anterior. Nunca se publica un sitio sin socios.

Las páginas siguen siendo estáticas. Se actualizan solas cada hora y, desde la
fase 2, al momento en que una empresa guarda cambios en el panel.

## Archivos

| Archivo | Qué es |
|---|---|
| `migrations/20261207000000_esquema_inicial.sql` | Tablas, reglas de seguridad (RLS) y validaciones |
| `seed.sql` | Carga inicial con los datos actuales. **No se edita a mano** |
| `../scripts/generar-semilla.mts` | Genera `seed.sql` a partir de los `.ts` (`npm run semilla`) |
| `../scripts/pruebas/datos.test.mts` | Pruebas del esquema y la carga (`npm run test:datos`) |
| `../src/compartido/datos-sitio.ts` | `obtenerDatos()`: lo que usan todas las páginas |
| `../src/compartido/supabase/mapeo.ts` | Conversión filas ↔ tipos del sitio |

## Activarlo (una sola vez)

1. En Supabase → **SQL Editor** → *New query*: pega todo
   `migrations/20261207000000_esquema_inicial.sql` y presiona **Run**.
2. Nueva consulta: pega todo `seed.sql` y presiona **Run**.
   Debe terminar sin errores; si la tabla ya tenía datos, se detiene sin tocar nada.
3. Comprueba en **Table Editor**: 17 empresas, 29 contactos, 56 productos.
4. En Netlify → *Site configuration* → *Environment variables*, agrega:
   - `NEXT_PUBLIC_SUPABASE_URL` = la *Project URL*
   - `NEXT_PUBLIC_SUPABASE_KEY` = la *Publishable key* (`sb_publishable_…`)
5. *Deploys* → **Trigger deploy**. Desde ese momento el sitio lee de Supabase.

Para trabajar en tu computadora, pon las mismas dos variables en `.env.local`
(copia `.env.example`). Ese archivo no se sube a GitHub.

**Nunca** pongas la *secret key* (o `service_role`) en Netlify como
`NEXT_PUBLIC_…` ni en el código: daría permiso de escritura a cualquiera.

## Fase 2: acceso al panel (aatopbc.com/panel)

Cada empresa entra con un enlace que le llega por correo, sin contraseña.
Solo pueden entrar los correos de la tabla `accesos`: el de cada empresa en
el directorio 2026 y los administradores. Cualquier otro correo es rechazado
por la base de datos.

### Activarlo (una sola vez)

1. **SQL Editor**: pega y corre `migrations/20261208000000_accesos.sql`.
2. **Authentication → URL Configuration**:
   - *Site URL*: `https://aatopbc.com`
   - *Redirect URLs* (agrega cada una):
     - `https://aatopbc.com/panel/auth/confirmar`
     - `https://deploy-preview-*--aatopbc.netlify.app/panel/auth/confirmar`
     - `http://localhost:3000/panel/auth/confirmar`
     - `http://localhost:3100/panel/auth/confirmar`
3. **Authentication → Emails → Templates** (Supabase solo deja editarlas con SMTP propio, paso 5): en **Magic link** y en
   **Confirm signup** cambia el asunto a `Tu enlace para entrar al panel de
   socios AATOPBC` y el cuerpo por el contenido de
   `plantillas/enlace-acceso.html`. Mientras tanto funciona la plantilla estándar
   (en inglés), pero el enlace solo sirve en el mismo navegador donde se pidió.
4. **Authentication → Sign In / Providers → Email**: deja activado *Email*
   y activado *Allow new users to sign up* (la lista de `accesos` es la que
   decide quién entra).
5. **Correo de salida (SMTP)**: el correo de prueba de Supabase solo envía a
   los miembros de tu equipo en Supabase y muy pocos por hora. Antes de avisar
   a las empresas, configura en *Authentication → Emails → SMTP Settings* un
   servicio con remitente `@aatopbc.com`.

### Cambiar quién entra

En **Table Editor → accesos** (hasta que exista `/panel/admin`):

- Cambiar el correo de una empresa: edita `email` en su fila.
- Agregar un administrador: nueva fila con `email` y `es_admin = true`.
- Quitar el acceso: borra la fila y, en *Authentication → Users*, borra al usuario.

Los correos van en minúsculas.

## Mientras no exista el panel (fase 1)

Después de activar Supabase, los cambios de datos se hacen en el **Table Editor**
de Supabase (no en los `.ts`, que ya no se leen en producción). Tras editar, el
sitio lo refleja en menos de una hora, o al instante con *Trigger deploy*.
