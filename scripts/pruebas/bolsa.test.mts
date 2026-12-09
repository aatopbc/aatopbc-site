// Pruebas de la Bolsa de Tramos Vacíos: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import type { PGlite } from "@electric-sql/pglite";

import { socios } from "../../src/modulos/socios/datos.ts";
import { comoUsuario, crearBase, crearUsuario } from "./base.mts";

const BORDER = "Border Tours & Transfers";
const otraConCorreo = socios.find((s) => s.email && s.nombre !== BORDER)!;
const borderTours = socios.find((s) => s.nombre === BORDER)!;

async function preparar() {
  const db = await crearBase();
  const uidA = await crearUsuario(db, borderTours.email!); // habilitada al inicio
  const uidB = await crearUsuario(db, otraConCorreo.email!); // no habilitada
  const uidAdmin = await crearUsuario(db, "admin@aatopbc.com");
  const ids = await db.query<{ nombre: string; id: string }>("select nombre, id from public.empresas");
  const id = (nombre: string) => ids.rows.find((r) => r.nombre === nombre)!.id;
  return { db, uidA, uidB, uidAdmin, idA: id(BORDER), idB: id(otraConCorreo.nombre) };
}

const manana = async (db: PGlite) =>
  (await db.query<{ f: string }>("select (public.hoy_tijuana() + 1)::text as f")).rows[0].f;

async function publicar(db: PGlite, uid: string, cambios: Record<string, unknown> = {}) {
  const t = {
    tipo: "regreso",
    origen: "Aeropuerto Tijuana",
    destino: "Mexicali",
    fecha: await manana(db),
    hora: "14:00",
    unidad: "Sprinter",
    capacidad: 14,
    precio: null,
    negociable: true,
    whatsapp: "526862018837",
    notas: "",
    ...cambios,
  };
  const cols = Object.keys(t);
  const filas = await comoUsuario<{ id: string; empresa_id: string; estatus: string }>(
    db,
    uid,
    `insert into public.tramos (${cols.join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")})
     returning id, empresa_id, estatus`,
    Object.values(t),
  );
  return filas[0];
}

const estatusDe = async (db: PGlite, id: string) =>
  (await db.query<{ estatus: string }>("select estatus from public.tramos where id = $1", [id])).rows[0]?.estatus;

test("solo Border Tours está habilitada al inicio y hay 19 zonas", async () => {
  const { db } = await preparar();
  const p = await db.query<{ nombre: string }>(
    "select e.nombre from public.bolsa_participantes p join public.empresas e on e.id = p.empresa_id",
  );
  assert.deepEqual(p.rows.map((r) => r.nombre), [BORDER]);
  const z = await db.query<{ n: number }>("select count(*)::int as n from public.zonas");
  assert.equal(z.rows[0].n, 19);
  await db.close();
});

test("una empresa habilitada publica; la empresa sale de la sesión y empieza Disponible", async () => {
  const { db, uidA, idA } = await preparar();
  const t = await publicar(db, uidA);
  assert.equal(t.empresa_id, idA);
  assert.equal(t.estatus, "Disponible");
  await db.close();
});

test("no se puede publicar a nombre de otra empresa ni con otro estatus", async () => {
  const { db, uidA, idB } = await preparar();
  await assert.rejects(publicar(db, uidA, { empresa_id: idB }));
  await assert.rejects(publicar(db, uidA, { estatus: "Cerrado" }));
  await db.close();
});

test("una empresa no habilitada no ve ni publica tramos", async () => {
  const { db, uidA, uidB } = await preparar();
  await publicar(db, uidA);
  assert.deepEqual(await comoUsuario(db, uidB, "select id from public.tramos"), []);
  assert.deepEqual(await comoUsuario(db, uidB, "select id from public.zonas"), []);
  await assert.rejects(publicar(db, uidB), /row-level security/);
  await db.close();
});

test("otra empresa habilitada ve el tramo pero no cambia su estatus ni lo borra", async () => {
  const { db, uidA, uidB, idB } = await preparar();
  await db.query("insert into public.bolsa_participantes (empresa_id) values ($1)", [idB]);
  const t = await publicar(db, uidA);
  const vistos = await comoUsuario<{ id: string }>(db, uidB, "select id from public.tramos");
  assert.deepEqual(vistos.map((v) => v.id), [t.id]);

  await comoUsuario(db, uidB, "update public.tramos set estatus = 'Cerrado' where id = $1", [t.id]);
  await comoUsuario(db, uidB, "delete from public.tramos where id = $1", [t.id]);
  assert.equal(await estatusDe(db, t.id), "Disponible");
  await db.close();
});

test("la dueña cambia el estatus; no puede cambiar otros campos", async () => {
  const { db, uidA } = await preparar();
  const t = await publicar(db, uidA);
  await comoUsuario(db, uidA, "update public.tramos set estatus = 'En negociación' where id = $1", [t.id]);
  assert.equal(await estatusDe(db, t.id), "En negociación");
  await assert.rejects(comoUsuario(db, uidA, "update public.tramos set precio = 1 where id = $1", [t.id]));
  await assert.rejects(comoUsuario(db, uidA, "update public.tramos set estatus = 'Otro' where id = $1", [t.id]));
  await db.close();
});

test("sin sesión no se puede leer ni escribir nada de la Bolsa", async () => {
  const { db } = await preparar();
  await db.exec("set role anon");
  for (const t of ["tramos", "zonas", "bolsa_participantes"]) {
    await assert.rejects(db.query(`select * from public.${t}`), /permission denied/, t);
  }
  await assert.rejects(db.query("update public.zonas set orden = 0"), /permission denied/);
  await assert.rejects(db.query(`select public.guardar_zonas('[]'::jsonb)`), /permission denied/);
  await db.exec("reset role");
  await db.close();
});

test("la dueña no puede cambiar la fecha, la empresa ni el WhatsApp después de publicar", async () => {
  const { db, uidA } = await preparar();
  const t = await publicar(db, uidA);
  for (const cambio of ["fecha = '2020-01-01'", "whatsapp = '520000000000'", "creado_en = now()"]) {
    await assert.rejects(
      comoUsuario(db, uidA, `update public.tramos set ${cambio} where id = $1`, [t.id]),
      /permission denied/,
      cambio,
    );
  }
  await assert.rejects(
    comoUsuario(db, uidA, "insert into public.zonas (region, nombre) values ('X', 'Y')"),
    /permission denied/,
  );
  await db.close();
});

test("la AATOPBC ve y borra cualquier tramo, pero no cambia su estatus", async () => {
  const { db, uidA, uidAdmin } = await preparar();
  const t = await publicar(db, uidA);
  await comoUsuario(db, uidAdmin, "update public.tramos set estatus = 'Cerrado' where id = $1", [t.id]);
  assert.equal(await estatusDe(db, t.id), "Disponible");
  await comoUsuario(db, uidAdmin, "delete from public.tramos where id = $1", [t.id]);
  assert.equal(await estatusDe(db, t.id), undefined);
  await db.close();
});

test("deshabilitar a una empresa le quita el acceso de inmediato", async () => {
  const { db, uidA, uidAdmin, idA } = await preparar();
  const t = await publicar(db, uidA);
  await comoUsuario(db, uidAdmin, "delete from public.bolsa_participantes where empresa_id = $1", [idA]);
  assert.deepEqual(await comoUsuario(db, uidA, "select id from public.tramos"), []);
  await comoUsuario(db, uidA, "update public.tramos set estatus = 'Cerrado' where id = $1", [t.id]);
  assert.equal(await estatusDe(db, t.id), "Disponible");
  await assert.rejects(publicar(db, uidA));
  await db.close();
});

test("solo la AATOPBC habilita empresas", async () => {
  const { db, uidA, uidAdmin, idB } = await preparar();
  await assert.rejects(
    comoUsuario(db, uidA, "insert into public.bolsa_participantes (empresa_id) values ($1)", [idB]),
  );
  await comoUsuario(db, uidAdmin, "insert into public.bolsa_participantes (empresa_id) values ($1)", [idB]);
  const n = await db.query<{ n: number }>("select count(*)::int as n from public.bolsa_participantes");
  assert.equal(n.rows[0].n, 2);
  await db.close();
});

test("se rechazan fechas pasadas, mismo origen y destino y zonas fuera del catálogo", async () => {
  const { db, uidA } = await preparar();
  const ayer = (await db.query<{ f: string }>("select (public.hoy_tijuana() - 1)::text as f")).rows[0].f;
  await assert.rejects(publicar(db, uidA, { fecha: ayer }), /ya pasó/);
  await assert.rejects(publicar(db, uidA, { destino: "Aeropuerto Tijuana" }));
  await assert.rejects(publicar(db, uidA, { origen: "Cancún" }), /catálogo/);
  await assert.rejects(publicar(db, uidA, { capacidad: 61 }));
  await assert.rejects(publicar(db, uidA, { hora: "14:00:00" }));
  // Ventana de tiempo: "hasta" solo con "desde" y después de ella.
  await publicar(db, uidA, { hora_hasta: "18:00" });
  await assert.rejects(publicar(db, uidA, { hora_hasta: "13:00" }));
  await assert.rejects(publicar(db, uidA, { hora: null, hora_hasta: "18:00" }));
  await assert.rejects(publicar(db, uidA, { hora_hasta: "25:00" }));
  await assert.rejects(publicar(db, uidA, { notas: "x".repeat(301) }));
  const hoy = (await db.query<{ f: string }>("select public.hoy_tijuana()::text as f")).rows[0].f;
  await publicar(db, uidA, { fecha: hoy });
  await db.close();
});

test("solo la AATOPBC cambia las zonas; los tramos conservan la suya", async () => {
  const { db, uidA, uidAdmin } = await preparar();
  const t = await publicar(db, uidA);
  const nuevas = JSON.stringify([
    { region: "Tijuana", nombre: "Tijuana" },
    { region: "Ensenada", nombre: "Ensenada" },
  ]);
  await assert.rejects(comoUsuario(db, uidA, "select public.guardar_zonas($1::jsonb)", [nuevas]));
  await comoUsuario(db, uidAdmin, "select public.guardar_zonas($1::jsonb)", [nuevas]);
  const z = await db.query<{ nombre: string }>("select nombre from public.zonas order by orden");
  assert.deepEqual(z.rows.map((r) => r.nombre), ["Tijuana", "Ensenada"]);
  const o = await db.query<{ origen: string }>("select origen from public.tramos where id = $1", [t.id]);
  assert.equal(o.rows[0].origen, "Aeropuerto Tijuana");
  await db.close();
});
