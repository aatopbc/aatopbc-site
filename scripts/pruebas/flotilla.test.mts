// Censo de flotilla (20261224000000_flotilla.sql): npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import type { PGlite } from "@electric-sql/pglite";

import { comoUsuario, comoVisitante, crearBase, crearUsuario, leerMigracion } from "./base.mts";

async function preparar() {
  const db = await crearBase();
  const { rows } = await db.query<{ id: string; email: string }>(
    "select e.id, a.email from public.empresas e join public.accesos a on a.empresa_id = e.id order by e.orden limit 2",
  );
  const uidA = await crearUsuario(db, rows[0].email);
  const uidB = await crearUsuario(db, rows[1].email);
  const uidAdmin = await crearUsuario(db, "admin@aatopbc.com");
  return { db, uidA, uidB, uidAdmin, idA: rows[0].id, idB: rows[1].id };
}

const base = { tipo: "van_xl", otro: "", capacidad: 18, us: true, est: false, fed: true, cruza: true };

const agregar = (db: PGlite, uid: string, empresa: string, cambios: Partial<typeof base> = {}) => {
  const u = { ...base, ...cambios };
  return comoUsuario<{ id: string }>(
    db,
    uid,
    `insert into public.flotilla
       (empresa_id, tipo, otro_tipo, capacidad, placas_americanas, placas_estatales, placas_federales, cruza)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
    [empresa, u.tipo, u.otro, u.capacidad, u.us, u.est, u.fed, u.cruza],
  );
};

const cuantas = async (db: PGlite, uid: string) =>
  (await comoUsuario(db, uid, "select id from public.flotilla where activo")).length;

test("una empresa agrega, edita y quita sus unidades", async () => {
  const { db, uidA, idA } = await preparar();
  const [{ id }] = await agregar(db, uidA, idA);
  await agregar(db, uidA, idA);
  assert.equal(await cuantas(db, uidA), 2, "puede haber unidades iguales");

  const editadas = await comoUsuario<{ capacidad: number }>(
    db,
    uidA,
    "update public.flotilla set capacidad = 20, cruza = false where id = $1 returning capacidad",
    [id],
  );
  assert.deepEqual(editadas, [{ capacidad: 20 }]);
  await comoUsuario(db, uidA, "update public.flotilla set activo = false where id = $1", [id]);
  assert.equal(await cuantas(db, uidA), 1);
  await db.close();
});

test("una empresa no ve, agrega ni cambia las unidades de otra", async () => {
  const { db, uidA, uidB, idA, idB } = await preparar();
  const [{ id }] = await agregar(db, uidA, idA);
  assert.equal(await cuantas(db, uidB), 0);
  await assert.rejects(agregar(db, uidB, idA), /row-level security/);
  const tocadas = await comoUsuario(db, uidB, "update public.flotilla set capacidad = 1 where id = $1 returning id", [id]);
  assert.equal(tocadas.length, 0);
  await assert.rejects(
    comoUsuario(db, uidA, "update public.flotilla set empresa_id = $1 where id = $2", [idB, id]),
    /permission denied/,
  );
  await db.close();
});

test("un colaborador captura por su empresa", async () => {
  const { db, uidA, uidAdmin, idA } = await preparar();
  await comoUsuario(
    db,
    uidAdmin,
    "insert into public.accesos (email, empresa_id, colaborador) values ('colab@ejemplo.com', $1, true)",
    [idA],
  );
  const uidColab = await crearUsuario(db, "colab@ejemplo.com");
  await agregar(db, uidColab, idA);
  assert.equal(await cuantas(db, uidA), 1);
  await db.close();
});

test("la AATOPBC ve todas y captura por una empresa", async () => {
  const { db, uidA, uidB, uidAdmin, idA, idB } = await preparar();
  await agregar(db, uidA, idA);
  await agregar(db, uidB, idB);
  await agregar(db, uidAdmin, idA);
  assert.equal(await cuantas(db, uidAdmin), 3);
  assert.equal(await cuantas(db, uidA), 2);
  await db.close();
});

test("un visitante no entra y nadie borra", async () => {
  const { db, uidA, idA } = await preparar();
  await agregar(db, uidA, idA);
  await assert.rejects(comoVisitante(db, "select * from public.flotilla"), /permission denied/);
  await assert.rejects(comoUsuario(db, uidA, "delete from public.flotilla"), /permission denied/);
  await db.close();
});

test("revisa tipo, capacidad y placas", async () => {
  const { db, uidA, idA } = await preparar();
  await assert.rejects(agregar(db, uidA, idA, { tipo: "avion" }), /flotilla_tipo_check/);
  await assert.rejects(agregar(db, uidA, idA, { capacidad: 0 }), /flotilla_capacidad_check/);
  await assert.rejects(agregar(db, uidA, idA, { capacidad: 81 }), /flotilla_capacidad_check/);
  await assert.rejects(agregar(db, uidA, idA, { us: false, est: false, fed: false }), /flotilla_con_placas/);
  await assert.rejects(agregar(db, uidA, idA, { tipo: "otro" }), /flotilla_otro_tipo/);
  await assert.rejects(agregar(db, uidA, idA, { otro: "Limusina" }), /flotilla_otro_tipo/);
  await agregar(db, uidA, idA, { tipo: "otro", otro: "Doble piso", capacidad: 80 });
  await db.close();
});

test("la migración se puede correr otra vez sin perder datos", async () => {
  const { db, uidA, idA } = await preparar();
  await agregar(db, uidA, idA);
  await db.exec(leerMigracion("20261224000000_flotilla.sql"));
  assert.equal(await cuantas(db, uidA), 1);
  await db.close();
});
