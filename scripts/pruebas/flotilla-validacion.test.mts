// Validación del censo de flotilla: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import { avisoCapacidad } from "../../src/modulos/flotilla/datos.ts";
import { erroresPorCampo, esquemaIguales, esquemaUnidad } from "../../src/modulos/flotilla/validacion.ts";

const buena = { tipo: "van_xl", otroTipo: "", capacidad: "18", placas: ["americanas", "federales"], cruza: "si" };

test("acepta una unidad completa", () => {
  assert.deepEqual(esquemaUnidad.parse(buena), { ...buena, capacidad: 18, cruza: true });
});

test("un formulario vacío marca cada campo", () => {
  const r = esquemaUnidad.safeParse({ tipo: "", otroTipo: "", capacidad: "", placas: [], cruza: "" });
  assert.deepEqual(Object.keys(erroresPorCampo(r.error!)).sort(), ["capacidad", "cruza", "placas", "tipo"]);
});

test("rechaza capacidades y placas no válidas", () => {
  for (const capacidad of ["0", "81", "4.5", "-3", "1e1", "abc"])
    assert.equal(esquemaUnidad.safeParse({ ...buena, capacidad }).success, false, capacidad);
  assert.equal(esquemaUnidad.safeParse({ ...buena, placas: ["diplomaticas"] }).success, false);
  assert.equal(esquemaUnidad.safeParse(null).success, false);
});

test("«Otro» pide cuál es; en los demás tipos se descarta", () => {
  assert.equal(esquemaUnidad.safeParse({ ...buena, tipo: "otro", otroTipo: " " }).success, false);
  assert.equal(esquemaUnidad.parse({ ...buena, tipo: "otro", otroTipo: " Doble piso " }).otroTipo, "Doble piso");
  assert.equal(esquemaUnidad.parse({ ...buena, otroTipo: "Doble piso" }).otroTipo, "");
});

test("de 1 a 50 unidades iguales", () => {
  assert.equal(esquemaIguales.parse("50"), 50);
  for (const n of ["", "0", "51", "2.5"]) assert.equal(esquemaIguales.safeParse(n).success, false, n);
});

test("avisa si la capacidad no es la usual, sin bloquear", () => {
  assert.match(avisoCapacidad("van_xl", 9)!, /12 a 20/);
  assert.equal(avisoCapacidad("van_xl", 18), null);
  assert.equal(avisoCapacidad("otro", 80), null);
  assert.equal(avisoCapacidad("", 9), null);
  assert.equal(esquemaUnidad.safeParse({ ...buena, capacidad: "9" }).success, true);
});
