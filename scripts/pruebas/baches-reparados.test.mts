// Pruebas de "baches reparados" (apagado por defecto): npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import type { PGlite } from "@electric-sql/pglite";

import { comoServidor, comoUsuario, comoVisitante, crearBase, crearUsuario, leerMigracion } from "./base.mts";

const LAT = 32.4;
const LNG = -117.05;

async function preparar({ activo = true } = {}) {
  const db = await crearBase();
  const uidAdmin = await crearUsuario(db, "admin@aatopbc.com");
  const otra = (await db.query<{ email: string }>("select email from public.accesos where not es_admin limit 1")).rows[0];
  const uidEmpresa = await crearUsuario(db, otra.email);
  if (activo) await comoUsuario(db, uidAdmin, "select public.baches_admin_activar_reparados(true)");
  return { db, uidAdmin, uidEmpresa };
}

let siguiente = 0;
async function operador(db: PGlite, uidAdmin: string) {
  const whatsapp = `66410000${String(siguiente++).padStart(2, "0")}`;
  await comoServidor(db, "select public.baches_registrar_operador('Operador', 'Border Tours', $1)", [whatsapp]);
  const id = (await db.query<{ id: string }>("select id from public.bache_operadores where whatsapp = $1", [whatsapp]))
    .rows[0].id;
  await comoUsuario(db, uidAdmin, "select public.baches_admin_aprobar($1, 'scrypt$x')", [id]);
  return id;
}

async function reportar(db: PGlite, op: string) {
  const r = await comoServidor<{ r: { resultado: string; bache_id: string } }>(
    db,
    "select public.baches_registrar_reporte($1, $2, $3, 10) as r",
    [op, LAT, LNG],
  );
  return r[0].r;
}

async function votar(db: PGlite, op: string, bache: string) {
  const r = await comoServidor<{ r: { resultado: string; votos: number } }>(
    db,
    "select public.baches_votar_reparado($1, $2) as r",
    [op, bache],
  );
  return r[0].r;
}

const estadoDe = async (db: PGlite, id: string) =>
  (await db.query<{ estado: string; votos_reparado: number; reparado_en: string | null }>(
    "select estado, votos_reparado, reparado_en from public.baches where id = $1",
    [id],
  )).rows[0];

test("empieza apagado: nadie puede votar ni marcar reparado", async () => {
  const { db, uidAdmin } = await preparar({ activo: false });
  const a = await operador(db, uidAdmin);
  const { bache_id } = await reportar(db, a);
  const activo = await comoVisitante<{ v: boolean }>(db, "select public.baches_reparados_activo() as v");
  assert.equal(activo[0].v, false);
  await assert.rejects(votar(db, a, bache_id), /reparados_inactivo/);
  await assert.rejects(
    comoUsuario(db, uidAdmin, "select public.baches_admin_reparado($1)", [bache_id]),
    /reparados_inactivo/,
  );
  await db.close();
});

test("solo un administrador enciende la opción", async () => {
  const { db, uidEmpresa } = await preparar({ activo: false });
  await assert.rejects(comoUsuario(db, uidEmpresa, "select public.baches_admin_activar_reparados(true)"));
  await assert.rejects(comoVisitante(db, "select public.baches_admin_activar_reparados(true)"));
  await db.close();
});

test("con 2 operadores distintos el bache pasa a reparado y sale del mapa", async () => {
  const { db, uidAdmin } = await preparar();
  const [a, b, c] = [await operador(db, uidAdmin), await operador(db, uidAdmin), await operador(db, uidAdmin)];
  const { bache_id } = await reportar(db, a);

  assert.deepEqual(await votar(db, b, bache_id), { resultado: "voto", votos: 1 });
  assert.equal((await votar(db, b, bache_id)).resultado, "ya_votado");
  const publico = await comoVisitante<{ votos_reparado: number }>(db, "select votos_reparado from public.baches_publicos");
  assert.equal(publico[0].votos_reparado, 1);

  assert.deepEqual(await votar(db, c, bache_id), { resultado: "reparado", votos: 2 });
  const e = await estadoDe(db, bache_id);
  assert.equal(e.estado, "reparado");
  assert.ok(e.reparado_en);
  assert.equal((await comoVisitante(db, "select id from public.baches_publicos")).length, 0);
  await db.close();
});

test("un reporte nuevo en el bache anula los votos", async () => {
  const { db, uidAdmin } = await preparar();
  const [a, b, c] = [await operador(db, uidAdmin), await operador(db, uidAdmin), await operador(db, uidAdmin)];
  const { bache_id } = await reportar(db, a);
  await votar(db, b, bache_id);
  assert.equal((await reportar(db, c)).resultado, "confirmado");
  assert.equal((await estadoDe(db, bache_id)).votos_reparado, 0);
  // El voto anulado ya no cuenta: b puede volver a votar y sigue en 1.
  assert.deepEqual(await votar(db, b, bache_id), { resultado: "voto", votos: 1 });
  await db.close();
});

test("un reporte donde hubo un bache reparado crea uno nuevo", async () => {
  const { db, uidAdmin } = await preparar();
  const [a, b, c] = [await operador(db, uidAdmin), await operador(db, uidAdmin), await operador(db, uidAdmin)];
  const r1 = await reportar(db, a);
  await votar(db, b, r1.bache_id);
  await votar(db, c, r1.bache_id);
  const r2 = await reportar(db, a);
  assert.equal(r2.resultado, "nuevo");
  assert.notEqual(r2.bache_id, r1.bache_id);
  await db.close();
});

test("la AATOPBC marca reparado directo; operadores dados de baja no votan", async () => {
  const { db, uidAdmin, uidEmpresa } = await preparar();
  const [a, b] = [await operador(db, uidAdmin), await operador(db, uidAdmin)];
  const { bache_id } = await reportar(db, a);
  await assert.rejects(comoUsuario(db, uidEmpresa, "select public.baches_admin_reparado($1)", [bache_id]));
  await comoUsuario(db, uidAdmin, "select public.baches_admin_dar_de_baja($1)", [b]);
  await assert.rejects(votar(db, b, bache_id), /operador_inactivo/);
  await comoUsuario(db, uidAdmin, "select public.baches_admin_reparado($1)", [bache_id]);
  assert.equal((await estadoDe(db, bache_id)).estado, "reparado");
  await assert.rejects(votar(db, a, bache_id), /bache_no_activo/);
  await db.close();
});

test("visitantes no votan ni ven quién votó", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await operador(db, uidAdmin);
  const { bache_id } = await reportar(db, a);
  await assert.rejects(comoVisitante(db, "select public.baches_votar_reparado($1, $2)", [a, bache_id]));
  await assert.rejects(comoVisitante(db, "select * from public.bache_votos_reparado"));
  await db.close();
});

test("la migración se puede correr dos veces y no reinicia el interruptor", async () => {
  const { db } = await preparar();
  await db.exec(leerMigracion("20261215000000_baches_reparados.sql"));
  const v = await comoVisitante<{ v: boolean }>(db, "select public.baches_reparados_activo() as v");
  assert.equal(v[0].v, true);
  await db.close();
});
