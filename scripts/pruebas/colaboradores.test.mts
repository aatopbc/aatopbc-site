// Colaboradores de una empresa (20261219000000_colaboradores.sql): npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import type { PGlite } from "@electric-sql/pglite";

import { comoUsuario, crearBase, crearUsuario, leerMigracion } from "./base.mts";

const ADMIN = "admin@aatopbc.com";
const COLAB = "enavarro@ejemplo.com";

async function preparar() {
  const db = await crearBase();
  const { rows } = await db.query<{ id: string; email: string }>(
    "select e.id, a.email from public.empresas e join public.accesos a on a.empresa_id = e.id order by e.orden limit 1",
  );
  const empresa = rows[0];
  const uidAdmin = await crearUsuario(db, ADMIN);
  const uidTitular = await crearUsuario(db, empresa.email);
  // Un cargo y un pago validado para que haya estado de cuenta que ver.
  await db.query(
    "insert into public.cargos (empresa_id, concepto, periodo, monto, vence_el) values ($1, 'mensualidad', '2026-12-01', 500, '2026-12-10')",
    [empresa.id],
  );
  await db.query(
    "insert into public.pagos (empresa_id, monto, fecha_pago, metodo, estatus) values ($1, 200, '2026-12-05', 'transferencia', 'validado')",
    [empresa.id],
  );
  await db.query("insert into public.datos_fiscales (empresa_id, rfc, razon_social) values ($1, 'XAXX010101000', 'Ejemplo SA')", [
    empresa.id,
  ]).catch(() => {});
  return { db, empresa, uidAdmin, uidTitular };
}

async function agregarColaborador(db: PGlite, uidAdmin: string, empresaId: string, email = COLAB) {
  await comoUsuario(db, uidAdmin, "insert into public.accesos (email, empresa_id, colaborador) values ($1, $2, true)", [
    email,
    empresaId,
  ]);
}

const empresaDe = async (db: PGlite, uid: string) =>
  (await db.query<{ empresa_id: string }>("select empresa_id from public.usuarios_empresa where user_id = $1", [uid]))
    .rows[0]?.empresa_id ?? null;

const cuantas = async (db: PGlite, uid: string, tabla: string) =>
  (await comoUsuario(db, uid, `select 1 from ${tabla}`)).length;

test("el colaborador entra a la misma empresa sin sacar al titular", async () => {
  const { db, empresa, uidAdmin, uidTitular } = await preparar();
  await agregarColaborador(db, uidAdmin, empresa.id);
  const uidColab = await crearUsuario(db, COLAB);

  assert.equal(await empresaDe(db, uidColab), empresa.id);
  assert.equal(await empresaDe(db, uidTitular), empresa.id, "el titular sigue ligado");

  const [c] = await comoUsuario<{ e: string; t: string | null; col: boolean }>(
    db,
    uidColab,
    "select public.mi_empresa() as e, public.mi_empresa_titular() as t, public.soy_colaborador() as col",
  );
  assert.deepEqual(c, { e: empresa.id, t: null, col: true });
  const [t] = await comoUsuario<{ t: string; col: boolean }>(
    db,
    uidTitular,
    "select public.mi_empresa_titular() as t, public.soy_colaborador() as col",
  );
  assert.deepEqual(t, { t: empresa.id, col: false });
  await db.close();
});

test("el colaborador edita la ficha de su empresa", async () => {
  const { db, empresa, uidAdmin } = await preparar();
  await agregarColaborador(db, uidAdmin, empresa.id);
  const uidColab = await crearUsuario(db, COLAB);
  await comoUsuario(db, uidColab, "update public.empresas set eslogan = 'Hecho por colaborador' where id = $1", [empresa.id]);
  const { rows } = await db.query<{ eslogan: string }>("select eslogan from public.empresas where id = $1", [empresa.id]);
  assert.equal(rows[0].eslogan, "Hecho por colaborador");
  await db.close();
});

test("el colaborador no ve la cobranza; el titular sí", async () => {
  const { db, empresa, uidAdmin, uidTitular } = await preparar();
  await agregarColaborador(db, uidAdmin, empresa.id);
  const uidColab = await crearUsuario(db, COLAB);

  for (const tabla of ["public.cargos", "public.pagos", "public.v_estado_cuenta"]) {
    assert.ok((await cuantas(db, uidTitular, tabla)) > 0, `el titular ve ${tabla}`);
    assert.equal(await cuantas(db, uidColab, tabla), 0, `el colaborador no ve ${tabla}`);
  }
  for (const tabla of ["public.aplicaciones", "public.facturas", "public.procesos_mora", "public.datos_fiscales", "public.aceptaciones"]) {
    assert.equal(await cuantas(db, uidColab, tabla), 0, `el colaborador no ve ${tabla}`);
  }

  await assert.rejects(
    comoUsuario(
      db,
      uidColab,
      "insert into public.pagos (empresa_id, monto, fecha_pago, metodo) values ($1, 100, '2026-12-06', 'transferencia')",
      [empresa.id],
    ),
    "el colaborador no sube pagos",
  );
  await assert.rejects(
    comoUsuario(db, uidColab, "insert into public.datos_fiscales (empresa_id, rfc) values ($1, 'XAXX010101000')", [empresa.id]),
    "el colaborador no captura datos fiscales",
  );
  await assert.rejects(
    comoUsuario(db, uidColab, "insert into storage.objects (bucket_id, name) values ('comprobantes', $1)", [
      `${empresa.id}/pago.pdf`,
    ]),
    "el colaborador no sube comprobantes",
  );
  await comoUsuario(db, uidTitular, "insert into storage.objects (bucket_id, name) values ('comprobantes', $1)", [
    `${empresa.id}/pago.pdf`,
  ]);
  assert.equal(
    (await comoUsuario(db, uidColab, "select 1 from storage.objects where bucket_id = 'comprobantes'")).length,
    0,
    "el colaborador no ve comprobantes",
  );
  await db.close();
});

test("hasta 3 colaboradores por empresa y un solo titular", async () => {
  const { db, empresa, uidAdmin } = await preparar();
  for (const n of [1, 2, 3]) await agregarColaborador(db, uidAdmin, empresa.id, `colab${n}@ejemplo.com`);
  await assert.rejects(agregarColaborador(db, uidAdmin, empresa.id, "colab4@ejemplo.com"), /hasta 3 colaboradores/);
  // Cambiar el correo de uno de los 3 no cuenta como cuarto.
  await comoUsuario(db, uidAdmin, "update public.accesos set email = 'colab1b@ejemplo.com' where email = 'colab1@ejemplo.com'");
  await assert.rejects(
    comoUsuario(db, uidAdmin, "insert into public.accesos (email, empresa_id) values ('otro-titular@ejemplo.com', $1)", [
      empresa.id,
    ]),
    "no puede haber dos titulares",
  );
  await db.close();
});

test("quitar un colaborador solo lo saca a él", async () => {
  const { db, empresa, uidAdmin, uidTitular } = await preparar();
  await agregarColaborador(db, uidAdmin, empresa.id);
  const uidColab = await crearUsuario(db, COLAB);
  await comoUsuario(db, uidAdmin, "delete from public.accesos where email = $1", [COLAB]);
  assert.equal(await empresaDe(db, uidColab), null);
  assert.equal(await empresaDe(db, uidTitular), empresa.id);
  await db.close();
});

test("cambiar el correo titular deja entrar a los colaboradores", async () => {
  const { db, empresa, uidAdmin, uidTitular } = await preparar();
  await agregarColaborador(db, uidAdmin, empresa.id);
  const uidColab = await crearUsuario(db, COLAB);
  await comoUsuario(db, uidAdmin, "update public.accesos set email = 'nuevo@ejemplo.com' where empresa_id = $1 and not colaborador", [
    empresa.id,
  ]);
  assert.equal(await empresaDe(db, uidTitular), null, "el titular anterior sale");
  assert.equal(await empresaDe(db, uidColab), empresa.id, "el colaborador sigue");
  await db.close();
});

test("solo la AATOPBC agrega colaboradores, y no a cargos de administrador", async () => {
  const { db, empresa, uidTitular, uidAdmin } = await preparar();
  await assert.rejects(agregarColaborador(db, uidTitular, empresa.id));
  await assert.rejects(
    comoUsuario(db, uidAdmin, "insert into public.accesos (email, colaborador) values ('x@ejemplo.com', true)"),
    "un colaborador necesita empresa",
  );
  const lista = await comoUsuario<{ email: string; colaborador: boolean }>(
    db,
    uidAdmin,
    "select email, colaborador from public.accesos_admin()",
  );
  assert.ok(lista.every((r) => r.colaborador === false));
  await db.close();
});

test("la migración se puede correr dos veces", async () => {
  const { db } = await preparar();
  await db.exec(leerMigracion("20261219000000_colaboradores.sql"));
  const { rows } = await db.query<{ d: string }>("select pg_get_viewdef('public.v_estado_cuenta'::regclass) as d");
  assert.match(rows[0].d, /mi_empresa_titular\(\)/);
  assert.doesNotMatch(rows[0].d, /mi_empresa\(\)/);
  await db.close();
});
