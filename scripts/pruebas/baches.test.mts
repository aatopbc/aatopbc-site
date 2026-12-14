// Pruebas del Mapa de Baches: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import type { PGlite } from "@electric-sql/pglite";

import { comoServidor, comoUsuario, comoVisitante, crearBase, crearUsuario } from "./base.mts";

// Un punto en la carretera Tijuana–Ensenada y desplazamientos en metros.
const LAT = 32.4;
const LNG = -117.05;
const alNorte = (m: number) => LAT + m / 111_320;
const HASH = "scrypt$prueba";

type Resultado = { resultado: string; bache_id: string };

async function preparar() {
  const db = await crearBase();
  const uidAdmin = await crearUsuario(db, "admin@aatopbc.com");
  const otra = (await db.query<{ email: string }>("select email from public.accesos where not es_admin limit 1")).rows[0];
  const uidEmpresa = await crearUsuario(db, otra.email);
  return { db, uidAdmin, uidEmpresa };
}

async function registrar(db: PGlite, whatsapp: string, nombre = "Operador") {
  await comoServidor(db, "select public.baches_registrar_operador($1, $2, $3)", [nombre, "Border Tours", whatsapp]);
  return (await db.query<{ id: string }>("select id from public.bache_operadores where whatsapp = $1", [whatsapp]))
    .rows[0].id;
}

async function operadorActivo(db: PGlite, uidAdmin: string, whatsapp: string) {
  const id = await registrar(db, whatsapp);
  await comoUsuario(db, uidAdmin, "select public.baches_admin_aprobar($1, $2)", [id, HASH]);
  return id;
}

async function reportar(
  db: PGlite,
  operador: string,
  lat = LAT,
  precision = 10,
  idCliente: string | null = null,
): Promise<Resultado> {
  const filas = await comoServidor<{ r: Resultado }>(
    db,
    "select public.baches_registrar_reporte($1, $2, $3, $4, $5) as r",
    [operador, lat, LNG, precision, idCliente],
  );
  return filas[0].r;
}

const bache = async (db: PGlite, id: string) =>
  (await db.query<{ confirmaciones: number; estado: string }>(
    "select confirmaciones, estado from public.baches where id = $1",
    [id],
  )).rows[0];

test("registro: queda pendiente y no se repite el WhatsApp", async () => {
  const { db } = await preparar();
  const id = await registrar(db, "6641234567");
  const fila = (await db.query<{ estado: string; pin_hash: string | null }>(
    "select estado, pin_hash from public.bache_operadores where id = $1", [id],
  )).rows[0];
  assert.deepEqual(fila, { estado: "pendiente", pin_hash: null });
  await assert.rejects(registrar(db, "6641234567"), /ya_solicitado/);
  await assert.rejects(registrar(db, "664123456"), /check/); // 9 dígitos
  await db.close();
});

test("un rechazado puede volver a solicitar; un dado de baja no", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await registrar(db, "6640000001");
  await comoUsuario(db, uidAdmin, "select public.baches_admin_rechazar($1)", [a]);
  await registrar(db, "6640000001", "Otro nombre");
  const b = await operadorActivo(db, uidAdmin, "6640000002");
  await comoUsuario(db, uidAdmin, "select public.baches_admin_dar_de_baja($1)", [b]);
  await assert.rejects(registrar(db, "6640000002"), /dado_de_baja/);
  await db.close();
});

test("solo un administrador del panel aprueba, da de baja o elimina", async () => {
  const { db, uidEmpresa } = await preparar();
  const id = await registrar(db, "6640000003");
  await assert.rejects(comoUsuario(db, uidEmpresa, "select public.baches_admin_aprobar($1, $2)", [id, HASH]));
  await assert.rejects(comoVisitante(db, "select public.baches_admin_aprobar($1, $2)", [id, HASH]));
  await assert.rejects(comoUsuario(db, uidEmpresa, "select public.baches_admin_eliminar($1)", [id]));
  await db.close();
});

test("aprobar guarda el hash y sube la versión de sesión", async () => {
  const { db, uidAdmin } = await preparar();
  const id = await operadorActivo(db, uidAdmin, "6640000004");
  const f = (await db.query<{ estado: string; pin_hash: string; sesion_version: number }>(
    "select estado, pin_hash, sesion_version from public.bache_operadores where id = $1", [id],
  )).rows[0];
  assert.deepEqual(f, { estado: "activo", pin_hash: HASH, sesion_version: 2 });
  await comoUsuario(db, uidAdmin, "select public.baches_admin_nuevo_pin($1, $2)", [id, "scrypt$otro"]);
  const v = (await db.query<{ sesion_version: number }>(
    "select sesion_version from public.bache_operadores where id = $1", [id],
  )).rows[0];
  assert.equal(v.sesion_version, 3);
  await db.close();
});

test("un reporte crea un bache que el visitante ve en la vista pública", async () => {
  const { db, uidAdmin } = await preparar();
  const op = await operadorActivo(db, uidAdmin, "6640000005");
  const r = await reportar(db, op);
  assert.equal(r.resultado, "nuevo");
  const publicos = await comoVisitante<Record<string, unknown>>(db, "select * from public.baches_publicos");
  assert.equal(publicos.length, 1);
  assert.deepEqual(Object.keys(publicos[0]).sort(), [
    "confirmaciones", "id", "lat", "lng", "primer_reporte_en", "ultimo_reporte_en", "votos_reparado",
  ]);
  await db.close();
});

test("un visitante no lee operadores ni reportes", async () => {
  const { db, uidAdmin, uidEmpresa } = await preparar();
  const op = await operadorActivo(db, uidAdmin, "6640000006");
  await reportar(db, op);
  await assert.rejects(comoVisitante(db, "select * from public.bache_operadores"));
  await assert.rejects(comoVisitante(db, "select * from public.bache_reportes"));
  await assert.rejects(comoVisitante(db, "select * from public.baches"));
  // Una empresa del panel (no admin) tampoco ve operadores.
  assert.equal((await comoUsuario(db, uidEmpresa, "select id from public.bache_operadores")).length, 0);
  // El hash del PIN no sale ni para el administrador.
  await assert.rejects(comoUsuario(db, uidAdmin, "select pin_hash from public.bache_operadores"));
  assert.equal((await comoUsuario(db, uidAdmin, "select id, whatsapp from public.bache_operadores")).length, 1);
  await db.close();
});

test("un segundo operador a 30 m confirma; a 80 m crea otro bache", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await operadorActivo(db, uidAdmin, "6640000007");
  const b = await operadorActivo(db, uidAdmin, "6640000008");
  const c = await operadorActivo(db, uidAdmin, "6640000009");
  const r1 = await reportar(db, a);
  const r2 = await reportar(db, b, alNorte(30));
  assert.equal(r2.resultado, "confirmado");
  assert.equal(r2.bache_id, r1.bache_id);
  assert.equal((await bache(db, r1.bache_id)).confirmaciones, 2);
  const r3 = await reportar(db, c, alNorte(80));
  assert.equal(r3.resultado, "nuevo");
  await db.close();
});

test("el mismo operador no suma dos veces al mismo bache", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await operadorActivo(db, uidAdmin, "6640000010");
  const r1 = await reportar(db, a);
  assert.equal((await reportar(db, a, alNorte(10))).resultado, "repetido");
  // Pasadas 24 h su reporte cuenta como "último reporte", pero no como confirmación nueva.
  await db.query("update public.bache_reportes set creado_en = now() - interval '25 hours'");
  assert.equal((await reportar(db, a)).resultado, "confirmado");
  assert.equal((await bache(db, r1.bache_id)).confirmaciones, 1);
  await db.close();
});

test("un bache sin reportes en 90 días no agrupa los nuevos", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await operadorActivo(db, uidAdmin, "6640000011");
  const b = await operadorActivo(db, uidAdmin, "6640000012");
  await reportar(db, a);
  await db.query("update public.baches set ultimo_reporte_en = now() - interval '91 days'");
  assert.equal((await reportar(db, b)).resultado, "nuevo");
  await db.close();
});

test("el mismo id_cliente (cola sin conexión) no se registra dos veces", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await operadorActivo(db, uidAdmin, "6640000013");
  const id = "11111111-1111-4111-8111-111111111111";
  const r1 = await reportar(db, a, LAT, 10, id);
  const r2 = await reportar(db, a, LAT, 10, id);
  assert.equal(r2.resultado, "duplicado");
  assert.equal(r2.bache_id, r1.bache_id);
  const n = (await db.query<{ n: number }>("select count(*)::int as n from public.bache_reportes")).rows[0].n;
  assert.equal(n, 1);
  await db.close();
});

test("se rechazan GPS débil, puntos fuera de la zona y operadores no activos", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await operadorActivo(db, uidAdmin, "6640000014");
  await assert.rejects(reportar(db, a, LAT, 51), /gps_debil/);
  await assert.rejects(reportar(db, a, 0), /fuera_de_zona/);
  const p = await registrar(db, "6640000015");
  await assert.rejects(reportar(db, p), /operador_inactivo/);
  await comoUsuario(db, uidAdmin, "select public.baches_admin_dar_de_baja($1)", [a]);
  await assert.rejects(reportar(db, a), /operador_inactivo/);
  await db.close();
});

test("máximo 60 reportes por operador en 24 h", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await operadorActivo(db, uidAdmin, "6640000016");
  for (let i = 0; i < 60; i++) await reportar(db, a, alNorte(i * 100));
  await assert.rejects(reportar(db, a, alNorte(10_000)), /limite_diario/);
  await db.close();
});

test("5 intentos fallidos bloquean 15 minutos; uno bueno reinicia la cuenta", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await operadorActivo(db, uidAdmin, "6640000017");
  const fallar = async () =>
    (await comoServidor<{ h: string | null }>(db, "select public.baches_intento_fallido($1) as h", [a]))[0].h;
  for (let i = 0; i < 4; i++) assert.equal(await fallar(), null);
  await comoServidor(db, "select public.baches_intento_exitoso($1)", [a]);
  for (let i = 0; i < 4; i++) assert.equal(await fallar(), null);
  assert.notEqual(await fallar(), null);
  await db.close();
});

test("eliminar oculta el bache del mapa y ya no agrupa reportes", async () => {
  const { db, uidAdmin } = await preparar();
  const a = await operadorActivo(db, uidAdmin, "6640000018");
  const b = await operadorActivo(db, uidAdmin, "6640000019");
  const r = await reportar(db, a);
  await comoUsuario(db, uidAdmin, "select public.baches_admin_eliminar($1)", [r.bache_id]);
  assert.equal((await comoVisitante(db, "select id from public.baches_publicos")).length, 0);
  assert.equal((await bache(db, r.bache_id)).estado, "eliminado");
  assert.equal((await reportar(db, b)).resultado, "nuevo");
  await db.close();
});

test("visitantes y empresas no llaman las funciones del servidor", async () => {
  const { db, uidEmpresa } = await preparar();
  await assert.rejects(comoVisitante(db, "select public.baches_registrar_operador('a b', 'c d', '6640000020')"));
  await assert.rejects(
    comoUsuario(db, uidEmpresa, "select public.baches_registrar_operador('a b', 'c d', '6640000020')"),
  );
  await assert.rejects(comoVisitante(db, "select public.baches_intento_exitoso(gen_random_uuid())"));
  await db.close();
});

test("la migración se puede correr dos veces", async () => {
  // Hasta esta migración (las siguientes cambian la vista pública).
  const { leerMigracion, MIGRACIONES } = await import("./base.mts");
  const db = await crearBase(MIGRACIONES.indexOf("20261214000000_baches.sql") + 1);
  await db.exec(leerMigracion("20261214000000_baches.sql"));
  await db.close();
});
