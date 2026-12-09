// Pruebas de la validación y las sumas del Observatorio: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  fraseDifusion,
  granTotal,
  porcentajeRegistro,
  semaforo,
  sumarSemanasDelMes,
} from "../../src/modulos/observatorio/calculos.ts";
import { erroresPorCampo, esquemaCierre, esquemaSemana } from "../../src/modulos/observatorio/validacion.ts";

test("la semana acepta números con comas y 'sin dato'", () => {
  const r = esquemaSemana(["transporte", "tours"]).parse([
    { tipo: "transporte", servicios: "2", personas: "1,200", sinDato: false },
    { tipo: "tours", servicios: "", personas: "", sinDato: true },
  ]);
  assert.deepEqual(r, [
    { tipo: "transporte", servicios: 2, personas: 1200 },
    { tipo: "tours", servicios: null, personas: null },
  ]);
});

test("la semana marca errores por tipo y campo", () => {
  const entrada = [
    { tipo: "transporte", servicios: "3", personas: "2" },
    { tipo: "tours", servicios: "", personas: "5" },
  ];
  const r = esquemaSemana(["transporte", "tours"]).safeParse(entrada);
  assert.equal(r.success, false);
  const errores = erroresPorCampo(r.error!, entrada);
  assert.match(errores["transporte.personas"], /al menos 1 persona/);
  assert.match(errores["tours.servicios"], /Escribe los servicios/);
});

test("decimales, negativos y tipos que no son de la empresa se rechazan", () => {
  const s = esquemaSemana(["tours"]);
  assert.equal(s.safeParse([{ tipo: "tours", servicios: "1.5", personas: "3" }]).success, false);
  assert.equal(s.safeParse([{ tipo: "tours", servicios: "-1", personas: "3" }]).success, false);
  assert.equal(s.safeParse([{ tipo: "agencia", servicios: "1", personas: "3" }]).success, false);
  assert.equal(s.safeParse([]).success, false);
});

test("el cierre pide fuente salvo con 'sin dato', y limpia las cifras de 'sin dato'", () => {
  const c = esquemaCierre(["tours"]);
  const sinFuente = [{ tipo: "tours", servicios: "4", personas: "40", estado: "registro", fuente: "" }];
  const r = c.safeParse(sinFuente);
  assert.equal(r.success, false);
  assert.match(erroresPorCampo(r.error!, sinFuente)["tours.fuente"], /De dónde/);

  assert.deepEqual(c.parse([{ tipo: "tours", servicios: "4", personas: "40", estado: "sin_dato", fuente: "agenda" }]), [
    { tipo: "tours", servicios: null, personas: null, estado: "sin_dato", fuente: "" },
  ]);
});

test("suma de semanas por mes (según su jueves)", () => {
  const suma = sumarSemanasDelMes(
    [
      { semana: "2026-11-23", tipo: "tours", servicios: 2, personas: 30 }, // noviembre
      { semana: "2026-11-30", tipo: "tours", servicios: 1, personas: 10 }, // diciembre (jueves 3)
      { semana: "2026-12-07", tipo: "tours", servicios: null, personas: null },
      { semana: "2026-12-07", tipo: "transporte", servicios: 3, personas: 45 },
    ],
    "2026-12",
  );
  assert.deepEqual(suma.tours, { servicios: 1, personas: 10, conDato: 1, sinDato: 1 });
  assert.deepEqual(granTotal(suma), { servicios: 4, personas: 55, conDato: 2, sinDato: 1 });
});

test("porcentaje de registro, semáforo y frase de difusión", () => {
  assert.equal(
    porcentajeRegistro([
      { tipo: "tours", servicios: 1, personas: 85, estado: "registro", fuente: "agenda" },
      { tipo: "transporte", servicios: 1, personas: 15, estado: "estimado", fuente: "otro" },
      { tipo: "agencia", servicios: null, personas: null, estado: "sin_dato", fuente: "" },
    ]),
    85,
  );
  assert.equal(porcentajeRegistro([]), null);
  assert.equal(semaforo(12, 17), "verde");
  assert.equal(semaforo(9, 17), "ambar");
  assert.equal(semaforo(3, 17), "rojo");
  assert.equal(
    fraseDifusion("2026-10", 14, 310, 4800, 85),
    "En octubre, 14 empresas de la AATOPBC reportaron 310 servicios y 4,800 atenciones en Baja California. El 85% de la cifra proviene de registros.",
  );
});

test("la frase de difusión concuerda con una sola empresa", () => {
  assert.equal(
    fraseDifusion("2026-11", 1, 4, 40, null),
    "En noviembre, 1 empresa de la AATOPBC reportó 4 servicios y 40 atenciones en Baja California.",
  );
});
