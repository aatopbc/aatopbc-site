// Pruebas de las fechas del Observatorio: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  lunesDe,
  mesDeSemana,
  mesesCerrables,
  mesTexto,
  mesValido,
  semanaACapturar,
  semanaEnCurso,
  semanasRecientes,
  semanaTexto,
  semanaValida,
} from "../../src/modulos/observatorio/fechas.ts";

test("el lunes de cualquier día de la semana", () => {
  assert.equal(lunesDe("2026-12-07"), "2026-12-07"); // lunes
  assert.equal(lunesDe("2026-12-09"), "2026-12-07"); // miércoles
  assert.equal(lunesDe("2026-12-13"), "2026-12-07"); // domingo
  assert.equal(lunesDe("2027-01-01"), "2026-12-28"); // cruza el año
});

test("el lunes se abre la semana anterior; la semana en curso también se captura, la futura no", () => {
  assert.equal(semanaACapturar("2026-12-14"), "2026-12-07");
  assert.equal(semanaACapturar("2026-12-13"), "2026-11-30");
  assert.equal(semanaEnCurso("2026-12-18"), "2026-12-14");
  assert.equal(semanaValida("2026-12-07", "2026-12-14"), true);
  assert.equal(semanaValida("2026-12-14", "2026-12-14"), true); // en curso
  assert.equal(semanaValida("2026-12-14", "2026-12-20"), true); // en curso, domingo
  assert.equal(semanaValida("2026-12-21", "2026-12-20"), false); // futura
  assert.equal(semanaValida("2026-12-08", "2026-12-20"), false); // no es lunes
  assert.equal(semanaValida("2025-12-22", "2026-12-20"), false); // antes del Observatorio
});

test("semanas recientes y su texto", () => {
  assert.deepEqual(semanasRecientes("2026-12-09", 3), ["2026-11-30", "2026-11-23", "2026-11-16"]);
  assert.deepEqual(semanasRecientes("2026-01-06", 5), ["2025-12-29"]);
  assert.deepEqual(semanasRecientes("2026-12-18", 3, true), ["2026-12-14", "2026-12-07", "2026-11-30"]);
  assert.equal(semanaTexto("2026-12-07"), "7 al 13 dic");
  assert.equal(semanaTexto("2026-12-28"), "28 dic al 3 ene");
});

test("una semana pertenece al mes de su jueves", () => {
  assert.equal(mesDeSemana("2026-11-30"), "2026-12"); // jueves 3 dic
  assert.equal(mesDeSemana("2026-12-28"), "2026-12"); // jueves 31 dic
  assert.equal(mesDeSemana("2025-12-29"), "2026-01"); // jueves 1 ene
});

test("meses que se pueden cerrar", () => {
  assert.equal(mesValido("2026-11", "2026-12-09"), true);
  assert.equal(mesValido("2026-12", "2026-12-09"), false);
  assert.equal(mesValido("2025-12", "2026-12-09"), false);
  assert.equal(mesValido("2026-13", "2027-12-09"), false);
  assert.equal(mesesCerrables("2026-12-09").length, 11);
  assert.deepEqual(mesesCerrables("2026-03-01"), ["2026-02", "2026-01"]);
  assert.equal(mesTexto("2026-11"), "noviembre 2026");
});
