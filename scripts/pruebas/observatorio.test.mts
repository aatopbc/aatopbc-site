// Pruebas del Observatorio Turístico: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import type { PGlite } from "@electric-sql/pglite";

import { socios } from "./semilla.mts";
import { comoUsuario, crearBase, crearUsuario, leerMigracion } from "./base.mts";

const [socioA, socioB] = socios.filter((s) => s.email);

async function preparar() {
  const db = await crearBase();
  const uidA = await crearUsuario(db, socioA.email!);
  const uidB = await crearUsuario(db, socioB.email!);
  const uidAdmin = await crearUsuario(db, "admin@aatopbc.com");
  const ids = await db.query<{ nombre: string; id: string }>("select nombre, id from public.empresas");
  const id = (nombre: string) => ids.rows.find((r) => r.nombre === nombre)!.id;
  return { db, uidA, uidB, uidAdmin, idA: id(socioA.nombre), idB: id(socioB.nombre) };
}

/** Lunes de una semana ya terminada (n semanas antes de la actual). */
const lunesHace = async (db: PGlite, n = 1) =>
  (
    await db.query<{ f: string }>(
      `select (public.hoy_tijuana() - (extract(isodow from public.hoy_tijuana())::int - 1) - 7 * $1)::text as f`,
      [n],
    )
  ).rows[0].f;

const mesPasado = async (db: PGlite) =>
  (
    await db.query<{ f: string }>(
      "select (date_trunc('month', public.hoy_tijuana()) - interval '1 month')::date::text as f",
    )
  ).rows[0].f;

const habilitar = (db: PGlite, uidAdmin: string, empresa: string, si = true) =>
  comoUsuario(db, uidAdmin, "select public.obs_habilitar($1, $2)", [empresa, si]);

const guardarTipos = (db: PGlite, uid: string, empresa: string, tipos: string[]) =>
  comoUsuario(db, uid, "select public.obs_guardar_tipos($1, $2)", [empresa, tipos]);

const guardarSemana = (db: PGlite, uid: string, empresa: string, semana: string, lineas: unknown[]) =>
  comoUsuario(db, uid, "select public.obs_guardar_semana($1, $2, $3::jsonb)", [
    empresa,
    semana,
    JSON.stringify(lineas),
  ]);

const guardarCierre = (db: PGlite, uid: string, empresa: string, mes: string, lineas: unknown[]) =>
  comoUsuario(db, uid, "select public.obs_guardar_cierre($1, $2, $3::jsonb)", [
    empresa,
    mes,
    JSON.stringify(lineas),
  ]);

/** Empresa A habilitada con transporte y tours. */
async function conPiloto() {
  const p = await preparar();
  await habilitar(p.db, p.uidAdmin, p.idA);
  await guardarTipos(p.db, p.uidA, p.idA, ["transporte", "tours"]);
  return p;
}

test("nadie está habilitado al inicio", async () => {
  const { db, uidA } = await preparar();
  const n = await db.query<{ n: number }>("select count(*)::int as n from public.obs_empresas");
  assert.equal(n.rows[0].n, 0);
  const [r] = await comoUsuario<{ en: boolean }>(db, uidA, "select public.en_observatorio() as en");
  assert.equal(r.en, false);
  await db.close();
});

test("solo la AATOPBC habilita empresas", async () => {
  const { db, uidA, uidAdmin, idA } = await preparar();
  await assert.rejects(habilitar(db, uidA, idA), /Solo la AATOPBC/);
  await habilitar(db, uidAdmin, idA);
  const [r] = await comoUsuario<{ en: boolean }>(db, uidA, "select public.en_observatorio() as en");
  assert.equal(r.en, true);
  await db.close();
});

test("una empresa habilitada elige sus tipos y captura su semana", async () => {
  const { db, uidA, idA } = await conPiloto();
  const semana = await lunesHace(db);
  await guardarSemana(db, uidA, idA, semana, [
    { tipo: "transporte", servicios: 2, personas: 43 },
    { tipo: "tours", servicios: 2, personas: 48 },
  ]);
  const filas = await comoUsuario<{ tipo: string; servicios: number; personas: number }>(
    db,
    uidA,
    "select tipo, servicios, personas from public.obs_semanas order by tipo",
  );
  assert.deepEqual(filas, [
    { tipo: "tours", servicios: 2, personas: 48 },
    { tipo: "transporte", servicios: 2, personas: 43 },
  ]);
  await db.close();
});

test("volver a guardar la semana reemplaza lo anterior", async () => {
  const { db, uidA, idA } = await conPiloto();
  const semana = await lunesHace(db);
  await guardarSemana(db, uidA, idA, semana, [
    { tipo: "transporte", servicios: 2, personas: 43 },
    { tipo: "tours", servicios: 2, personas: 48 },
  ]);
  await guardarSemana(db, uidA, idA, semana, [{ tipo: "tours", servicios: null, personas: null }]);
  const filas = await db.query<{ tipo: string; servicios: number | null }>(
    "select tipo, servicios from public.obs_semanas",
  );
  assert.deepEqual(filas.rows, [{ tipo: "tours", servicios: null }]);
  await db.close();
});

test("se captura la semana en curso; no una futura, una fecha que no es lunes ni un tipo no marcado", async () => {
  const { db, uidA, idA } = await conPiloto();
  const actual = await lunesHace(db, 0);
  const siguiente = await lunesHace(db, -1);
  const anterior = await lunesHace(db);
  const martes = (await db.query<{ f: string }>("select ($1::date + 1)::text as f", [anterior])).rows[0].f;
  const linea = [{ tipo: "tours", servicios: 1, personas: 12 }];
  await guardarSemana(db, uidA, idA, actual, linea);
  await assert.rejects(guardarSemana(db, uidA, idA, siguiente, linea), /Semana no válida/);
  await assert.rejects(guardarSemana(db, uidA, idA, martes, linea), /Semana no válida/);
  await assert.rejects(
    guardarSemana(db, uidA, idA, anterior, [{ tipo: "agencia", servicios: 1, personas: 4 }]),
    /no marcado/,
  );
  await assert.rejects(guardarSemana(db, uidA, idA, anterior, [...linea, ...linea]), /repetido/);
  await assert.rejects(guardarSemana(db, uidA, idA, anterior, []), /Faltan/);
  await db.close();
});

test("las personas no pueden ser menos que los servicios", async () => {
  const { db, uidA, idA } = await conPiloto();
  const semana = await lunesHace(db);
  await assert.rejects(guardarSemana(db, uidA, idA, semana, [{ tipo: "tours", servicios: 3, personas: 2 }]));
  await assert.rejects(guardarSemana(db, uidA, idA, semana, [{ tipo: "tours", servicios: 0, personas: 5 }]));
  await assert.rejects(guardarSemana(db, uidA, idA, semana, [{ tipo: "tours", servicios: 1, personas: null }]));
  await guardarSemana(db, uidA, idA, semana, [{ tipo: "tours", servicios: 0, personas: 0 }]);
  await db.close();
});

test("una empresa no ve ni captura las cifras de otra", async () => {
  const { db, uidA, uidB, uidAdmin, idA, idB } = await conPiloto();
  await habilitar(db, uidAdmin, idB);
  await guardarTipos(db, uidB, idB, ["agencia"]);
  const semana = await lunesHace(db);
  await guardarSemana(db, uidA, idA, semana, [{ tipo: "tours", servicios: 1, personas: 12 }]);

  const vistas = await comoUsuario(db, uidB, "select * from public.obs_semanas");
  assert.equal(vistas.length, 0);
  const empresas = await comoUsuario<{ empresa_id: string }>(db, uidB, "select empresa_id from public.obs_empresas");
  assert.deepEqual(empresas.map((e) => e.empresa_id), [idB]);
  await assert.rejects(
    guardarSemana(db, uidB, idA, semana, [{ tipo: "tours", servicios: 9, personas: 99 }]),
    /Sin acceso/,
  );
  await assert.rejects(guardarTipos(db, uidB, idA, ["agencia"]), /Sin acceso/);
  await db.close();
});

test("la AATOPBC ve todo y puede capturar por una empresa habilitada", async () => {
  const { db, uidAdmin, idA } = await conPiloto();
  const semana = await lunesHace(db);
  await guardarSemana(db, uidAdmin, idA, semana, [{ tipo: "transporte", servicios: 1, personas: 18 }]);
  const filas = await comoUsuario(db, uidAdmin, "select * from public.obs_semanas");
  assert.equal(filas.length, 1);
  await db.close();
});

test("quitar a una empresa le quita el acceso pero conserva sus tipos y cifras", async () => {
  const { db, uidA, uidAdmin, idA } = await conPiloto();
  const semana = await lunesHace(db);
  await guardarSemana(db, uidA, idA, semana, [{ tipo: "tours", servicios: 1, personas: 12 }]);
  await habilitar(db, uidAdmin, idA, false);

  assert.equal((await comoUsuario(db, uidA, "select * from public.obs_semanas")).length, 0);
  await assert.rejects(
    guardarSemana(db, uidA, idA, semana, [{ tipo: "tours", servicios: 1, personas: 12 }]),
    /Sin acceso/,
  );

  await habilitar(db, uidAdmin, idA, true);
  const [o] = await comoUsuario<{ tipos: string[] }>(db, uidA, "select tipos from public.obs_empresas");
  assert.deepEqual(o.tipos, ["tours", "transporte"]);
  assert.equal((await comoUsuario(db, uidA, "select * from public.obs_semanas")).length, 1);
  await db.close();
});

test("cierre mensual: solo meses terminados desde enero de 2026, con estado coherente", async () => {
  const { db, uidA, idA } = await conPiloto();
  const mes = await mesPasado(db);
  await guardarCierre(db, uidA, idA, mes, [
    { tipo: "transporte", servicios: 8, personas: 150, estado: "registro", fuente: "manifiesto" },
    { tipo: "tours", servicios: null, personas: null, estado: "sin_dato", fuente: "" },
  ]);
  const filas = await db.query<{ tipo: string; estado: string }>(
    "select tipo, estado from public.obs_meses order by tipo",
  );
  assert.deepEqual(filas.rows, [
    { tipo: "tours", estado: "sin_dato" },
    { tipo: "transporte", estado: "registro" },
  ]);

  // Recuperar el cierre 2026: enero sí, diciembre de 2025 no.
  await guardarCierre(db, uidA, idA, "2026-01-01", [
    { tipo: "tours", servicios: 4, personas: 40, estado: "estimado", fuente: "agenda" },
  ]);
  await assert.rejects(
    guardarCierre(db, uidA, idA, "2025-12-01", [{ tipo: "tours", servicios: 1, personas: 1, estado: "registro" }]),
    /Mes no válido/,
  );
  const actual = (
    await db.query<{ f: string }>("select date_trunc('month', public.hoy_tijuana())::date::text as f")
  ).rows[0].f;
  await assert.rejects(
    guardarCierre(db, uidA, idA, actual, [{ tipo: "tours", servicios: 1, personas: 1, estado: "registro" }]),
    /Mes no válido/,
  );
  // "Sin dato" con cifra, o cifra vacía sin "sin dato": no.
  await assert.rejects(
    guardarCierre(db, uidA, idA, mes, [{ tipo: "tours", servicios: 1, personas: 5, estado: "sin_dato" }]),
  );
  await assert.rejects(
    guardarCierre(db, uidA, idA, mes, [{ tipo: "tours", servicios: null, personas: null, estado: "registro" }]),
  );
  await assert.rejects(
    guardarCierre(db, uidA, idA, mes, [{ tipo: "tours", servicios: 1, personas: 5, estado: "registro", fuente: "x" }]),
  );
  await db.close();
});

test("nadie escribe directo en las tablas ni lee sin sesión", async () => {
  const { db, uidA, idA } = await conPiloto();
  const semana = await lunesHace(db);
  await assert.rejects(
    comoUsuario(
      db,
      uidA,
      "insert into public.obs_semanas (empresa_id, semana, tipo, servicios, personas) values ($1, $2, 'tours', 1, 1)",
      [idA, semana],
    ),
    /permission denied/,
  );
  await assert.rejects(
    comoUsuario(db, uidA, "update public.obs_empresas set habilitada = true"),
    /permission denied/,
  );
  await assert.rejects(comoUsuario(db, uidA, "select public.obs_tipos_si_puedo($1)", [idA]), /permission denied/);

  await db.exec("set role anon");
  for (const t of ["obs_empresas", "obs_semanas", "obs_meses"]) {
    await assert.rejects(db.query(`select * from public.${t}`), /permission denied/, t);
  }
  await assert.rejects(db.query("select public.en_observatorio()"), /permission denied/);
  await db.exec("reset role");
  await db.close();
});

test("la migración se puede correr dos veces sin perder datos", async () => {
  const { db, uidA, idA } = await conPiloto();
  const semana = await lunesHace(db);
  await guardarSemana(db, uidA, idA, semana, [{ tipo: "tours", servicios: 1, personas: 12 }]);
  await db.exec(leerMigracion("20261213000000_observatorio.sql"));
  await db.exec(leerMigracion("20261220000000_observatorio_semana_en_curso.sql"));
  assert.equal((await comoUsuario(db, uidA, "select * from public.obs_semanas")).length, 1);
  await guardarSemana(db, uidA, idA, await lunesHace(db, 0), [{ tipo: "tours", servicios: 1, personas: 12 }]);
  await db.close();
});
