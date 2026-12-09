// Pruebas de la fase 5 (administración): npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import type { PGlite } from "@electric-sql/pglite";

import { comoUsuario, crearBase, crearUsuario } from "./base.mts";

const ADMIN = "admin@aatopbc.com";

async function preparar() {
  const db = await crearBase();
  const { rows } = await db.query<{ id: string; nombre: string; email: string }>(
    "select e.id, e.nombre, a.email from public.empresas e join public.accesos a on a.empresa_id = e.id order by e.orden limit 2",
  );
  const [a, b] = rows;
  const uidAdmin = await crearUsuario(db, ADMIN);
  const uidA = await crearUsuario(db, a.email);
  return { db, a, b, uidAdmin, uidA };
}

const empresaDe = async (db: PGlite, uid: string) =>
  (await db.query<{ empresa_id: string }>("select empresa_id from public.usuarios_empresa where user_id = $1", [uid]))
    .rows[0]?.empresa_id ?? null;

test("la AATOPBC ve los accesos; una empresa no", async () => {
  const { db, uidAdmin, uidA } = await preparar();
  const lista = await comoUsuario<{ email: string }>(db, uidAdmin, "select * from public.accesos_admin()");
  assert.ok(lista.length >= 18);
  assert.ok(lista.some((r) => r.email === ADMIN));
  await assert.rejects(comoUsuario(db, uidA, "select * from public.accesos_admin()"), /Solo la AATOPBC/);
  assert.equal((await comoUsuario(db, uidA, "select * from public.accesos")).length, 0);
  await db.close();
});

test("cambiar el correo de una empresa desliga la cuenta anterior y liga la nueva", async () => {
  const { db, a, uidAdmin, uidA } = await preparar();
  assert.equal(await empresaDe(db, uidA), a.id);

  await comoUsuario(db, uidAdmin, "update public.accesos set email = 'otro@ejemplo.com' where empresa_id = $1", [a.id]);
  assert.equal(await empresaDe(db, uidA), null, "la cuenta anterior ya no entra a la empresa");

  const uidNuevo = await crearUsuario(db, "otro@ejemplo.com");
  assert.equal(await empresaDe(db, uidNuevo), a.id, "la cuenta nueva queda ligada");
  await db.close();
});

test("una empresa no cambia accesos ni el admin toca los de administrador", async () => {
  const { db, a, uidAdmin, uidA } = await preparar();
  await comoUsuario(db, uidA, "update public.accesos set email = 'x@ejemplo.com' where empresa_id = $1", [a.id]);
  const propio = await db.query<{ email: string }>("select email from public.accesos where empresa_id = $1", [a.id]);
  assert.equal(propio.rows[0].email, a.email, "una empresa no cambia su correo de acceso");
  await comoUsuario(db, uidAdmin, "update public.accesos set email = 'x@ejemplo.com' where email = $1", [ADMIN]);
  await comoUsuario(db, uidAdmin, "delete from public.accesos where email = $1", [ADMIN]);
  const { rows } = await db.query("select 1 from public.accesos where email = $1", [ADMIN]);
  assert.equal(rows.length, 1, "el acceso de administrador sigue igual");
  await db.close();
});

test("la AATOPBC agrega una empresa oculta con su acceso, y la empresa la puede editar", async () => {
  const { db, uidAdmin } = await preparar();
  const [{ id }] = await comoUsuario<{ id: string }>(
    db,
    uidAdmin,
    "select public.admin_crear_empresa('Nueva Prueba', 'nueva-prueba', 'Tijuana', 'Ana', 'Nueva@Ejemplo.com') as id",
  );
  const { rows } = await db.query<{ activo: boolean; email: string }>(
    "select e.activo, a.email from public.empresas e join public.accesos a on a.empresa_id = e.id where e.id = $1",
    [id],
  );
  assert.deepEqual(rows[0], { activo: false, email: "nueva@ejemplo.com" });

  // La empresa nueva entra y ve su ficha aunque esté oculta.
  const uid = await crearUsuario(db, "nueva@ejemplo.com");
  assert.equal(await empresaDe(db, uid), id);
  const propia = await comoUsuario(db, uid, "select id from public.empresas where id = $1", [id]);
  assert.equal(propia.length, 1);
  // El público no la ve.
  await db.exec("set role anon");
  const publico = await db.query("select id from public.empresas where id = $1", [id]);
  await db.exec("reset role");
  assert.equal(publico.rows.length, 0);
  await db.close();
});

test("solo la AATOPBC renombra y oculta empresas", async () => {
  const { db, a, uidAdmin, uidA } = await preparar();
  await assert.rejects(
    comoUsuario(db, uidA, "select public.admin_guardar_empresa($1, 'Otro nombre', false)", [a.id]),
    /Solo la AATOPBC/,
  );
  await comoUsuario(db, uidAdmin, "select public.admin_guardar_empresa($1, 'Nombre Nuevo', false)", [a.id]);
  const { rows } = await db.query<{ nombre: string; activo: boolean }>(
    "select nombre, activo from public.empresas where id = $1",
    [a.id],
  );
  assert.deepEqual(rows[0], { nombre: "Nombre Nuevo", activo: false });
  await db.close();
});

test("historial legible con el correo de quien cambió", async () => {
  const { db, a, uidAdmin, uidA } = await preparar();
  await comoUsuario(db, uidA, "update public.empresas set telefono = '111' where id = $1", [a.id]);
  const h = await comoUsuario<{ empresa: string; quien: string; accion: string }>(
    db,
    uidAdmin,
    "select * from public.historial_admin($1, 10)",
    [a.id],
  );
  assert.equal(h[0].empresa, a.nombre);
  assert.equal(h[0].quien, a.email);
  assert.equal(h[0].accion, "editar");
  await assert.rejects(comoUsuario(db, uidA, "select * from public.historial_admin()"), /Solo la AATOPBC/);
  await db.close();
});

test("deshacer regresa solo los campos de ese cambio", async () => {
  const { db, a, uidAdmin, uidA } = await preparar();
  const original = (await db.query<{ telefono: string }>(
    "select telefono from public.empresas where id = $1",
    [a.id],
  )).rows[0];

  await comoUsuario(db, uidA, "update public.empresas set telefono = '111' where id = $1", [a.id]);
  const [{ id: cambio }] = await comoUsuario<{ id: number }>(db, uidAdmin, "select id from public.historial_admin($1, 1)", [
    a.id,
  ]);
  // Un cambio posterior a otro campo se respeta.
  await comoUsuario(db, uidA, "update public.empresas set eslogan = 'Nuevo eslogan' where id = $1", [a.id]);

  await assert.rejects(comoUsuario(db, uidA, "select public.deshacer_cambio($1)", [cambio]), /Solo la AATOPBC/);
  await comoUsuario(db, uidAdmin, "select public.deshacer_cambio($1)", [cambio]);

  const ahora = (await db.query<{ telefono: string; eslogan: string | null }>(
    "select telefono, eslogan from public.empresas where id = $1",
    [a.id],
  )).rows[0];
  assert.equal(ahora.telefono, original.telefono);
  assert.equal(ahora.eslogan, "Nuevo eslogan");
  await db.close();
});

test("deshacer recupera un producto quitado y quita uno creado", async () => {
  const { db, a, uidAdmin, uidA } = await preparar();
  const [prod] = (await db.query<{ id: string }>(
    "select id from public.productos where empresa_id = $1 and activo order by orden limit 1",
    [a.id],
  )).rows;
  await comoUsuario(db, uidA, "update public.productos set activo = false where id = $1", [prod.id]);
  const [quitado] = await comoUsuario<{ id: number; accion: string }>(
    db,
    uidAdmin,
    "select id, accion from public.historial_admin($1, 1)",
    [a.id],
  );
  assert.equal(quitado.accion, "eliminar");
  await comoUsuario(db, uidAdmin, "select public.deshacer_cambio($1)", [quitado.id]);
  const activo = (await db.query<{ activo: boolean }>("select activo from public.productos where id = $1", [prod.id]))
    .rows[0].activo;
  assert.equal(activo, true);

  const [nuevo] = await comoUsuario<{ id: string }>(
    db,
    uidA,
    "insert into public.productos (empresa_id, nombre, descripcion, categorias) values ($1, 'P', 'D', '{Transporte}') returning id",
    [a.id],
  );
  const [creado] = await comoUsuario<{ id: number; accion: string }>(
    db,
    uidAdmin,
    "select id, accion from public.historial_admin($1, 1)",
    [a.id],
  );
  assert.equal(creado.accion, "crear");
  await comoUsuario(db, uidAdmin, "select public.deshacer_cambio($1)", [creado.id]);
  const sigue = (await db.query<{ activo: boolean }>("select activo from public.productos where id = $1", [nuevo.id]))
    .rows[0].activo;
  assert.equal(sigue, false);
  await db.close();
});

test("historial legible y dirección de empresas nuevas", async () => {
  const { diferencias, titulo } = await import("../../src/modulos/panel/historial.ts");
  const { slugDe, correoAcceso } = await import("../../src/modulos/panel/validacion.ts");

  const editar = {
    tabla: "productos",
    accion: "editar",
    antes: { id: "x", nombre: "Ruta", precio: "100", actualizado_en: "a" },
    despues: { id: "x", nombre: "Ruta", precio: "120", actualizado_en: "b" },
  };
  assert.deepEqual(diferencias(editar), [{ campo: "Precio", antes: "100", despues: "120" }]);
  assert.equal(titulo(editar), "Producto editado: Ruta");
  assert.equal(titulo({ ...editar, tabla: "empresas" }), "Ficha editada");

  assert.equal(slugDe("Ñandú Café & Tours"), "nandu-cafe-tours");
  assert.equal(correoAcceso.parse("  Ventas@Ejemplo.COM "), "ventas@ejemplo.com");
  assert.equal(correoAcceso.safeParse("no-es-correo").success, false);
});
