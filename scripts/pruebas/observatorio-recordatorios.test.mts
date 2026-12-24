// Pruebas de los recordatorios del Observatorio: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  destinatarios,
  modoDe,
  redactar,
  tipoDelMomento,
  type DatosDestinatarios,
} from "../../src/modulos/observatorio/recordatorios-reglas.ts";
import { comoServidor, comoUsuario, comoVisitante, crearBase, crearUsuario, leerMigracion } from "./base.mts";
import { socios } from "./semilla.mts";

test("solo las 8 am de lunes o miércoles en Tijuana, en invierno y verano", () => {
  const casos: [string, string | null][] = [
    ["2027-01-04T16:00:00Z", "lunes"],
    ["2027-01-04T15:00:00Z", null],
    ["2027-01-06T16:00:40Z", "miercoles"],
    ["2027-07-05T15:00:00Z", "lunes"],
    ["2027-07-05T16:00:00Z", null],
    ["2027-07-07T15:00:00Z", "miercoles"],
    // Semana del cambio de horario (14 de marzo y 7 de noviembre de 2027).
    ["2027-03-15T15:00:00Z", "lunes"],
    ["2027-11-08T16:00:00Z", "lunes"],
    ["2027-01-05T16:00:00Z", null],
  ];
  for (const [f, esperado] of casos) assert.equal(tipoDelMomento(new Date(f)), esperado, f);
});

test("sin variable, o con otro valor, están apagados", () => {
  assert.equal(modoDe(undefined), "apagado");
  assert.equal(modoDe("si"), "apagado");
  assert.equal(modoDe(" Activo "), "activo");
  assert.equal(modoDe("prueba"), "prueba");
});

const datos: DatosDestinatarios = {
  empresas: ["a", "b", "c", "d"].map((id) => ({ id, nombre: `Empresa ${id}`, contacto_principal: `Titular ${id}` })),
  observatorio: [
    { empresa_id: "a", habilitada: true, recordatorios: true },
    { empresa_id: "b", habilitada: true, recordatorios: false },
    { empresa_id: "c", habilitada: false, recordatorios: true },
    { empresa_id: "d", habilitada: true, recordatorios: true },
  ],
  accesos: [
    { email: "titular@a.mx", empresa_id: "a", colaborador: false },
    { email: "ana@a.mx", empresa_id: "a", colaborador: true },
    { email: "otro@a.mx", empresa_id: "a", colaborador: true },
    { email: "b@b.mx", empresa_id: "b", colaborador: false },
    { email: "c@c.mx", empresa_id: "c", colaborador: false },
    { email: "d@d.mx", empresa_id: "d", colaborador: false },
    { email: "admin@x.mx", empresa_id: null, colaborador: false },
  ],
  contactos: [{ empresa_id: "a", nombre: "Ana", email: " Ana@A.mx" }],
  capturaron: ["d"],
};

test("destinatarios: habilitadas, sin pausa y sin captura", () => {
  assert.deepEqual(
    destinatarios(datos).map((d) => [d.usuario, d.nombre]),
    [
      ["ana@a.mx", "Ana"],
      ["otro@a.mx", null],
      ["titular@a.mx", "Titular a"],
    ],
  );
});

test("textos: asunto, saludo, botón al panel y prueba solo a la Secretaría", () => {
  const d = { empresaId: "a", empresa: "Tours <B&C>", usuario: "ana@a.mx", nombre: "Ana" };
  const lunes = redactar("lunes", "2026-12-28", d, false);
  assert.equal(lunes.para, "ana@a.mx");
  assert.equal(lunes.asunto, "Tu reporte semanal del Observatorio (28 dic al 3 ene)");
  assert.match(lunes.texto, /^Hola, Ana:/);
  assert.match(lunes.html, /href="https:\/\/aatopbc\.com\/panel"/);
  assert.match(lunes.html, /Tours &lt;B&amp;C&gt;/);
  const prueba = redactar("miercoles", "2026-12-14", { ...d, nombre: null }, true);
  assert.equal(prueba.para, "secretaria@aatopbc.com");
  assert.equal(prueba.asunto, "[PRUEBA] Falta tu reporte de la semana (14 al 20 dic)");
  assert.match(prueba.texto, /Hola, equipo de Tours <B&C>:/);
});

test("base: sin duplicados, solo admin lee y pausa, solo el servidor escribe", async () => {
  const db = await crearBase();
  await db.exec(leerMigracion("20261226000000_observatorio_recordatorios.sql")); // se puede repetir
  const socio = socios.find((s) => s.email)!;
  const uid = await crearUsuario(db, socio.email!);
  const admin = await crearUsuario(db, "admin@aatopbc.com");
  const { rows } = await db.query<{ id: string }>("select id from public.empresas where nombre = $1", [socio.nombre]);
  const empresa = rows[0].id;
  await comoUsuario(db, admin, "select public.obs_habilitar($1, true)", [empresa]);

  const anotar = (tipo: string, prueba = false) =>
    comoServidor(
      db,
      `insert into public.recordatorios_observatorio (empresa_id, usuario, semana, tipo, prueba)
       values ($1, 'ana@a.mx', '2026-12-14', $2, $3)`,
      [empresa, tipo, prueba],
    );
  await anotar("lunes", true);
  await anotar("lunes");
  await anotar("miercoles");
  await assert.rejects(anotar("lunes"), /duplicate key/);

  const leer = "select * from public.recordatorios_observatorio";
  assert.equal((await comoUsuario(db, admin, leer)).length, 3);
  assert.equal((await comoUsuario(db, uid, leer)).length, 0);
  await assert.rejects(comoVisitante(db, leer), /permission denied/);
  await assert.rejects(comoUsuario(db, admin, "delete from public.recordatorios_observatorio"), /permission denied/);

  const pausar = "select public.obs_recordatorios($1, false)";
  await assert.rejects(comoUsuario(db, uid, pausar, [empresa]), /Solo la AATOPBC/);
  await comoUsuario(db, admin, pausar, [empresa]);
  const r = await db.query<{ recordatorios: boolean }>("select recordatorios from public.obs_empresas");
  assert.deepEqual(r.rows, [{ recordatorios: false }]);
});
