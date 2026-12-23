// Sumas del censo de flotilla: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import { agruparIguales, porPlacas, porTipo, sumar } from "../../src/modulos/flotilla/calculos.ts";
import type { Unidad } from "../../src/modulos/flotilla/datos.ts";

let n = 0;
const unidad = (cambios: Partial<Unidad> = {}): Unidad => ({
  id: String(++n),
  tipo: "van_xl",
  otroTipo: "",
  capacidad: 18,
  placas: ["americanas", "federales"],
  cruza: true,
  ...cambios,
});

const lista = [
  unidad(),
  unidad(),
  unidad({ capacidad: 9 }),
  unidad({ tipo: "sedan", capacidad: 4, placas: ["estatales"], cruza: false }),
];

test("suma unidades, asientos y cruces", () => {
  assert.deepEqual(sumar(lista), { unidades: 4, asientos: 49, cruzan: 3 });
  assert.deepEqual(sumar([]), { unidades: 0, asientos: 0, cruzan: 0 });
});

test("por tipo: solo los que hay, de chico a grande", () => {
  assert.deepEqual(porTipo(lista), [
    { tipo: "sedan", unidades: 1, asientos: 4, cruzan: 0 },
    { tipo: "van_xl", unidades: 3, asientos: 45, cruzan: 3 },
  ]);
});

test("una unidad con dos placas cuenta en las dos", () => {
  assert.deepEqual(porPlacas(lista), [
    { placa: "americanas", unidades: 3 },
    { placa: "estatales", unidades: 1 },
    { placa: "federales", unidades: 3 },
  ]);
});

test("junta solo las idénticas", () => {
  assert.deepEqual(agruparIguales(lista).map((g) => g.cuantas), [2, 1, 1]);
});
