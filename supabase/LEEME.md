# Supabase · base de datos de socios

Los socios, sus fichas y sus productos viven en Supabase y se editan en el
Panel de Socios (aatopbc.com/panel). Desde la fase 5 ya no existen copias en
archivos `.ts`: el sitio necesita `NEXT_PUBLIC_SUPABASE_URL` y
`NEXT_PUBLIC_SUPABASE_KEY` (en Netlify y en `.env.local`).

Si Supabase falla (o está vacío), el build se detiene y Netlify deja publicada
la versión anterior. Nunca se publica un sitio sin socios.

Las páginas son estáticas. Se actualizan solas cada hora y al momento en que
alguien guarda cambios en el panel.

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

## Fase 3: cada empresa edita su contacto, ficha y logo

- `/panel/contacto`: datos generales, logo, equipo y contactos extra.
- `/panel/ficha`: eslogan, descripción, segmentos, diferenciadores, cobertura,
  dirección y categorías.
- Al guardar, el sitio se actualiza al momento (`updateTag` + `revalidatePath`).
- La base impide que una empresa cambie filas de otra, su nombre, su slug o
  su orden. Quitar un contacto lo desactiva (`activo = false`), no lo borra.
- Cada cambio queda en **historial** (quién, cuándo, antes y después). Solo
  los administradores lo leen.
- Los logos se guardan en Storage, bucket `empresas`, carpeta `<slug>/`.

### Activarlo (una sola vez)

1. **SQL Editor**: corre `migrations/20261209000000_edicion.sql` y
   `migrations/20261209000100_imagenes.sql`.
2. **Aviso por correo** a info@aatopbc.com en cada cambio. En Netlify →
   *Environment variables* agrega:
   - `SMTP_USUARIO` = `admin@aatopbc.com`
   - `SMTP_CONTRASENA` = la contraseña de aplicación de Google (la misma del
     SMTP de Supabase). Marca la variable como **secreta**.
   Sin estas variables los cambios se guardan igual, solo no llega el aviso.

### Deshacer un cambio

Hasta que exista `/panel/admin`: en **Table Editor → historial** busca el
cambio, copia el valor de `antes` y ponlo de vuelta en la fila (o vuelve a
poner `activo = true` en un contacto quitado).

## Fase 4: cada empresa maneja sus productos

- `/panel/productos`: lista con subir, bajar, editar y quitar.
- `/panel/productos/nuevo` y `/panel/productos/<id>`: nombre, descripción,
  categorías, capacidad, cobertura, duración, precio, qué incluye y foto.
- Un producto nuevo va al final de la lista de la empresa.
- Quitar un producto lo desactiva (`activo = false`), no lo borra. Para
  recuperarlo: **Table Editor → productos**, vuelve a poner `activo = true`.
- Las fotos van al bucket `empresas`, carpeta `<slug>/producto-<fecha>.<ext>`.
- No necesita SQL nuevo: usa los permisos y el historial de la fase 3.

## Fase 5: administración (aatopbc.com/panel/admin)

1. En Supabase → **SQL Editor** → *New query*: pega todo
   `migrations/20261211000000_administracion.sql` y presiona **Run**.
   Se puede correr de nuevo sin problema.

Con eso, quien entra con un correo de administrador (`accesos.es_admin`) ve en
el panel:

- **Empresas y accesos**: todas las empresas, su correo de acceso, cuándo
  entraron por última vez y cuántos productos tienen.
  - **Editar**: abre el panel de esa empresa (contacto, logo, ficha,
    productos) con un aviso arriba. Cada cambio queda en el historial con el
    correo del administrador. «Volver a administración» lo cierra.
  - **Correo de acceso**: al cambiarlo, el correo anterior deja de entrar al
    momento.
  - **Colaboradores**: hasta 3 correos extra por empresa
    (`migrations/20261219000000_colaboradores.sql`). Entran con su propio
    enlace a todo el panel de su empresa menos la cobranza: no ven estado de
    cuenta, pagos, facturas ni datos fiscales, ni aceptan documentos. La base
    lo bloquea con `mi_empresa_titular()`. Al quitar uno, solo ese deja de
    entrar. En la tabla `accesos` son las filas con `colaborador = true`.
  - **Nombre y visibilidad**: una empresa oculta desaparece del sitio, pero
    puede seguir entrando al panel. Su dirección (/socios/…) no cambia.
  - **Agregar empresa**: nace oculta, con su correo de acceso listo.
- **Historial de cambios**: quién cambió qué y cuándo. **Deshacer** regresa
  solo los campos de ese guardado; en un producto quitado lo recupera, y en uno
  agregado lo quita.

Agregar o quitar administradores sigue siendo en **Table Editor → accesos**
(`es_admin = true`, sin `empresa_id`).

## Bolsa de Tramos Vacíos (aatopbc.com/panel/tramos)

Piloto donde las empresas publican los tramos en que sus unidades viajarán
vacías (de ida a recoger, de regreso o en traslado) para que otro socio les
asigne un servicio y oferte por WhatsApp. La asociación no cobra ni factura.

- Entran con el mismo acceso por correo del panel. Solo ven la Bolsa las
  empresas habilitadas en `bolsa_participantes` y la AATOPBC.
- Cada empresa publica los suyos y **solo ella** cambia el estatus de sus
  tramos. La empresa sale de la sesión: no se puede publicar a nombre de otra.
- La AATOPBC (`admin@aatopbc.com`) administra zonas y empresas del piloto y
  puede borrar cualquier tramo; no publica ni cambia estatus.
- El WhatsApp se precarga con el de la empresa en el directorio y se puede
  cambiar al publicar.
- "Hoy" y "vencido" se calculan con la hora de Tijuana. Los tramos vencidos se
  ocultan solos (siguen en la base; "Ver vencidos" los muestra).
- No necesita variables de entorno nuevas.

### Activarlo (una sola vez)

1. **SQL Editor**: corre `migrations/20261210000000_bolsa_tramos.sql` (crea
   las 19 zonas iniciales y habilita a Border Tours & Transfers) y después
   `migrations/20261210000100_bolsa_permisos.sql` (quita los permisos que
   Supabase da por defecto a las tablas nuevas).
2. Listo: la tarjeta "Bolsa de tramos vacíos" aparece en el panel de las
   empresas habilitadas.

### Habilitar o quitar a una empresa

- En `/panel/tramos`, entrando como `admin@aatopbc.com`: botón **Empresas del
  piloto** y marca o desmarca la empresa. El cambio es inmediato.
- O en **Table Editor → bolsa_participantes**: agrega o borra la fila con el
  `empresa_id` de la empresa.

La empresa necesita además su correo en `accesos` (ya lo tienen las 17 del
directorio) y el SMTP de la fase 2 para recibir su enlace de entrada.

## Observatorio Turístico (aatopbc.com/panel/observatorio)

Cada lunes las empresas reportan, por tipo de servicio (transportación, tours,
agencia, grupos/DMC), los **servicios realizados** y las **personas
atendidas** de la semana anterior. Una vez al mes confirman el total, el
estado de la cifra (registro, estimado o sin dato) y su fuente. No se piden
tarifas, ingresos ni datos de clientes.

- `obs_empresas`: empresas habilitadas y los tipos de servicio de cada una.
  Solo la AATOPBC habilita; cada empresa marca sus tipos la primera vez.
- `obs_semanas`: corte semanal, una fila por empresa, semana (su lunes) y tipo.
- `obs_meses`: cierre mensual, una fila por empresa, mes y tipo. Es la base
  oficial del Observatorio.
- Servicios y personas vacíos = **sin dato** (hubo operación, falta la
  cifra). El 0 es "no hubo actividad".
- Cada empresa ve solo sus cifras; la AATOPBC ve todas, la participación, los
  totales y descarga la base en CSV. La AATOPBC también puede capturar por una
  empresa (Empresas y accesos → Editar → Observatorio).
- Nadie escribe directo en las tablas: todo pasa por funciones `obs_*()` que
  revisan quién escribe, que la semana o el mes ya terminaron y que las
  personas no sean menos que los servicios.
- Se pueden cerrar meses desde enero de 2026 (para recuperar el cierre 2026).
- Solo los recordatorios por correo necesitan variables de entorno (abajo).

### Activarlo (una sola vez)

1. **SQL Editor**: corre `migrations/20261213000000_observatorio.sql`. Se
   puede correr más de una vez.
2. En `/panel/observatorio`, entrando como `admin@aatopbc.com`, marca las
   empresas del piloto en **Empresas del piloto**. La tarjeta "Observatorio
   Turístico" aparece en su panel al momento.

Quitar a una empresa le quita el acceso, pero conserva sus tipos y sus cifras.

### Recordatorios por correo

Lunes y miércoles a las 8:00 am (Tijuana) se le escribe a cada usuario de
`accesos` de las empresas habilitadas que no han capturado la semana
anterior. Una semana en 0 o "sin dato" cuenta como capturada. Salen de
secretaria@aatopbc.com y quedan anotados en `recordatorios_observatorio`.

1. **SQL Editor**: corre `migrations/20261226000000_observatorio_recordatorios.sql`.
2. En el Gmail de la cuenta `SMTP_USUARIO`: *Configuración → Cuentas →
   Enviar correo como* debe incluir secretaria@aatopbc.com. Sin eso, Gmail
   cambia el remitente.
3. En Netlify deben existir `SMTP_USUARIO`, `SMTP_CONTRASENA`,
   `SUPABASE_SECRET_KEY` y `CRON_SECRET`.
4. En `/panel/observatorio` como admin → **Recordatorios** → *Enviar prueba*.
   Llega solo a secretaria@aatopbc.com: revisa remitente y textos.
5. En Netlify agrega `OBSERVATORIO_RECORDATORIOS` = `activo` y vuelve a
   publicar. Con `prueba`, los envíos automáticos llegan solo a la
   Secretaría; sin la variable no sale nada.

La pausa por empresa está en la misma sección. Si un envío falla, el error
queda a la vista; el aviso del miércoles se intenta de todos modos.

## Mapa de Baches (aatopbc.com/baches)

Mapa público de baches en carreteras de Baja California. Los operadores dados
de alta registran un bache con un toque desde su ubicación; los visitantes ven
el mapa sin datos de nadie.

- `bache_operadores`: quién puede reportar (nombre, empresa, WhatsApp, estado
  y el hash de su PIN). Entran con WhatsApp + PIN; **no** son usuarios de
  Supabase. Solo el servidor del sitio los lee, con la llave secreta.
- `baches`: un punto por bache. `confirmaciones` cuenta operadores distintos.
  Lo público sale de la vista `baches_publicos` (sin operadores).
- `bache_reportes`: cada toque de "Bache aquí".
- Un reporte a 50 m o menos de un bache activo reportado en los últimos 90
  días se suma a ese bache. El mismo operador no suma dos veces al mismo
  bache. Máximo 60 reportes por operador en 24 h. GPS con precisión peor que
  50 m se rechaza.
- 5 PIN equivocados bloquean ese número 15 minutos.
- La AATOPBC (administradores del panel, el mismo correo de `/panel`) aprueba,
  rechaza, da de baja, cambia PINes y elimina baches en `/panel/baches`
  (también entra por `/baches/admin`). Ahí mismo se descarga el CSV.
  Eliminar es borrado suave (`estado = 'eliminado'`).

### Activarlo (una sola vez)

1. **SQL Editor**: corre `migrations/20261214000000_baches.sql`. Se puede
   correr más de una vez.
2. **Project Settings → API Keys**: copia una *Secret key* (`sb_secret_…`).
   Si no hay, crea una con *Create new secret key*.
3. En Netlify → *Environment variables* agrega, marcadas como **secretas**:
   - `SUPABASE_SECRET_KEY` = la *Secret key* del paso 2
   - `BACHES_SESION_SECRETO` = un texto aleatorio largo (ver `.env.example`)
   - `ADMIN_WHATSAPP` = el WhatsApp de la AATOPBC (10 dígitos), para dudas
     de los operadores

Cada solicitud nueva de operador manda un aviso por correo a `AVISOS_PARA`
(o info@aatopbc.com) con la misma cuenta de los avisos del panel
(`SMTP_USUARIO`/`SMTP_CONTRASENA`), con un botón a *Solicitudes*.

La *Secret key* da acceso total a la base: nunca va en una variable
`NEXT_PUBLIC_…`, en el código ni en GitHub. Si se filtra, en *API Keys* se
borra y se crea otra.

### Baches reparados (desarrollado, apagado)

`migrations/20261215000000_baches_reparados.sql` agrega la opción de marcar
baches como reparados. Se puede correr ya: **empieza apagada** y el mapa se ve
igual que siempre hasta que se active.

- **Activar o apagar**: `/panel/baches` → *Baches* → *Activar* (se guarda en
  la tabla `baches_ajustes`).
- **Encendida**: los operadores con sesión ven «Ya no está (reparado)» al tocar
  un bache; con **2 operadores distintos** pasa a `reparado` y sale del mapa. Si
  alguien lo vuelve a reportar, los votos se anulan. La AATOPBC lo marca
  directo con *Reparado*. Los baches sin reportes en 90 días se ven tenues.
- El CSV trae `reparado`, `dias_hasta_reparar` y `votos_ya_no_esta`.
- Los 2 votos están en `baches_votar_reparado()` y en `VOTOS_REPARADO`
  (`src/modulos/baches/datos.ts`): si se cambia, se cambia en los dos.

### Carretera y municipio (para el oficio)

`migrations/20261216000000_baches_lugar.sql` agrega a cada bache su vía,
clave de carretera (`MEX 2` = Federal 2), localidad y municipio. El sitio se
los pregunta a OpenStreetMap (Nominatim) **una sola vez por bache**, enviando
solo las coordenadas:

- Los baches **nuevos** se completan solos justo después del reporte.
- Los que ya existían, o si OpenStreetMap no respondió: `/panel/baches` →
  *Baches* → *Completar carretera y municipio* (uno por segundo).
- No se publican en el mapa; salen en el panel, el CSV y el oficio.

### Oficio mensual (aatopbc.com/panel/baches/oficio)

`migrations/20261216000100_baches_oficio.sql` guarda el destinatario (por
defecto la Secretaría de Turismo del Estado) y el texto del oficio, que se
reusan cada mes. Solo administradores. El oficio toma el corte del mes en
hora de Tijuana, lo firma el Presidente de la mesa directiva
(`src/modulos/mesa-directiva/datos.ts`) y se guarda como PDF desde el
navegador. La lógica del corte está en `src/modulos/baches/oficio.ts`.

## Censo de flotilla

Cada empresa da de alta sus unidades: tipo, capacidad (pasajeros, sin contar
al chofer), qué placas tiene (americanas, estatales, federales) y si cruza a
Estados Unidos. Una fila por unidad en la tabla `flotilla`.

- No se guarda el número de placa, solo su tipo.
- Cada empresa (titular y colaboradores) ve y edita solo las suyas; la AATOPBC
  ve y edita todas. En el sitio público solo pueden salir los totales de todas
  las empresas juntas, nunca la flotilla de una empresa.
- `/panel/flotilla` como administrador muestra el censo completo (por tipo, placas
  y empresa, y quién falta) y lo descarga en CSV. Solo cuentan las empresas
  visibles en el sitio.
- Quitar una unidad la desactiva (`activo = false`), no la borra.
- No necesita variables de entorno nuevas.

### Activarlo (una sola vez)

1. **SQL Editor**: corre `migrations/20261224000000_flotilla.sql` y después
   `migrations/20261225000000_flotilla_publica.sql`. Se pueden correr más de una
   vez.

La segunda es la función `flotilla_publica()`, lo único de la flotilla que lee
el sitio: las sumas de todas las empresas juntas. Mientras haya menos de 5
empresas visibles con unidades no devuelve nada y el inicio no muestra la
sección.

## Cambios directos en la base

Los datos de las empresas se editan en el panel o en el **Table Editor** de
Supabase. Un cambio hecho en
el Table Editor aparece en el sitio en menos de una hora, o al instante con
*Trigger deploy*.
