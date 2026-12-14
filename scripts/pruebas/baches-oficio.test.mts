// Pruebas del oficio mensual de baches: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  armarOficio,
  leerMes,
  mesAnterior,
  nombreDelMes,
  rangoDelMes,
  type BacheOficio,
} from "../../src/modulos/baches/oficio.ts";
import { comoUsuario, comoVisitante, crearBase, crearUsuario } from "./base.mts";

let n = 0;
const bache = (b: Partial<BacheOficio>): BacheOficio => ({
  id: `b${n++}`,
  lat: 32.5,
  lng: -117,
  confirmaciones: 1,
  estado: "activo",
  primer_reporte_en: "2026-12-10T18:00:00Z",
  ultimo_reporte_en: "2026-12-10T18:00:00Z",
  ...b,
});

test("el mes va de medianoche a medianoche en Tijuana (invierno y verano)", () => {
  const dic = rangoDelMes("2026-12");
  assert.equal(new Date(dic.desde).toISOString(), "2026-12-01T08:00:00.000Z");
  assert.equal(new Date(dic.hasta).toISOString(), "2027-01-01T08:00:00.000Z");
  const jul = rangoDelMes("2027-07");
  assert.equal(new Date(jul.desde).toISOString(), "2027-07-01T07:00:00.000Z");
  assert.equal(nombreDelMes("2026-12"), "diciembre de 2026");
});

test("mes anterior y meses válidos", () => {
  assert.equal(mesAnterior(Date.parse("2027-01-05T12:00:00Z")), "2026-12");
  // 1 de enero a las 5 a. m. UTC todavía es 31 de diciembre en Tijuana.
  assert.equal(mesAnterior(Date.parse("2027-01-01T05:00:00Z")), "2026-11");
  assert.equal(leerMes("2026-12"), "2026-12");
  assert.equal(leerMes("2026-13"), null);
  assert.equal(leerMes("x"), null);
  assert.equal(leerMes(undefined), null);
});

test("corte: pendientes, nuevos y reparados del mes; los eliminados no salen", () => {
  const viejo = bache({ primer_reporte_en: "2026-11-01T18:00:00Z", confirmaciones: 5, municipio: "Tijuana", clave: "MEX 1" });
  const nuevo = bache({ municipio: "Tijuana", clave: "MEX 1" });
  const otroMunicipio = bache({ municipio: "Ensenada", via: "Calle Aguascalientes" });
  const deEnero = bache({ primer_reporte_en: "2027-01-02T18:00:00Z" });
  const eliminado = bache({ estado: "eliminado" });
  const reparadoEnDic = bache({ estado: "reparado", primer_reporte_en: "2026-11-20T18:00:00Z", reparado_en: "2026-12-20T18:00:00Z" });
  // Reparado en enero: al cierre de diciembre seguía pendiente.
  const reparadoDespues = bache({ estado: "reparado", reparado_en: "2027-01-03T18:00:00Z" });
  const sinLugar = bache({});

  const o = armarOficio([viejo, nuevo, otroMunicipio, deEnero, eliminado, reparadoEnDic, reparadoDespues, sinLugar], "2026-12");
  assert.equal(o.folio, "AATOPBC/BACHES/2026-12");
  assert.deepEqual(o.resumen, { pendientes: 5, nuevos: 4, graves: 1, masAntiguo: 60, reparados: 1 });
  assert.deepEqual(
    o.pendientes.map((g) => [g.municipio, g.carretera, g.filas.length]),
    [
      ["Ensenada", "Calle Aguascalientes", 1],
      ["Tijuana", "Federal 1", 2],
      ["Sin municipio identificado", "Vía sin nombre", 2],
    ],
  );
  // Dentro del grupo, el más antiguo primero.
  assert.equal(o.pendientes[1].filas[0].id, viejo.id);
  assert.equal(o.reparados[0].dias, 30);
  assert.ok(!o.nuevos.some((f) => f.id === deEnero.id || f.id === eliminado.id));
});

test("el oficio guardado solo lo leen y cambian administradores", async () => {
  const db = await crearBase();
  const admin = await crearUsuario(db, "admin@aatopbc.com");
  const otra = (await db.query<{ email: string }>("select email from public.accesos where not es_admin limit 1")).rows[0];
  const empresa = await crearUsuario(db, otra.email);

  const leer = (uid: string) => comoUsuario<{ dependencia: string; texto: string }>(db, uid, "select * from public.baches_oficio");
  assert.match((await leer(admin))[0].dependencia, /Secretaría de Turismo/);
  assert.match((await leer(admin))[0].texto, /Anfitriones y Tour Operadores/);
  assert.equal((await leer(empresa)).length, 0);
  await assert.rejects(comoVisitante(db, "select * from public.baches_oficio"));

  await assert.rejects(
    comoUsuario(db, empresa, "select public.baches_admin_guardar_oficio('x', 'y', 'z', 'w')"),
  );
  await comoUsuario(db, admin, "select public.baches_admin_guardar_oficio(' Sectur ', 'Nombre', 'Titular', 'Texto')");
  assert.equal((await leer(admin))[0].dependencia, "Sectur");
  await db.close();
});
