// Totales públicos de la flotilla (20261225000000_flotilla_publica.sql): npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import { comoVisitante, crearBase } from "./base.mts";

test("un visitante ve solo las sumas, y solo desde 5 empresas visibles", async () => {
  const db = await crearBase();
  const { rows } = await db.query<{ id: string }>("select id from public.empresas where activo order by orden limit 5");
  const agregar = (id: string, tipo: string, capacidad: number, cruza: boolean) =>
    db.query(
      "insert into public.flotilla (empresa_id, tipo, capacidad, placas_federales, cruza) values ($1, $2, $3, true, $4)",
      [id, tipo, capacidad, cruza],
    );
  const totales = async () =>
    (await comoVisitante<{ t: unknown }>(db, "select public.flotilla_publica() as t"))[0].t;

  assert.equal(await totales(), null, "sin unidades");
  for (const e of rows.slice(0, 4)) await agregar(e.id, "van_xl", 18, true);
  await agregar(rows[0].id, "sedan", 4, false);
  assert.equal(await totales(), null, "con 4 empresas");

  await agregar(rows[4].id, "bus_largo", 48, false);
  const esperado = { unidades: 6, asientos: 124, cruzan: 4, tipos: { van_xl: 4, sedan: 1, bus_largo: 1 } };
  assert.deepEqual(await totales(), esperado);

  // Las quitadas no cuentan.
  await db.query("update public.flotilla set activo = false where tipo = 'sedan'");
  assert.deepEqual(await totales(), { unidades: 5, asientos: 120, cruzan: 4, tipos: { van_xl: 4, bus_largo: 1 } });

  // Una empresa oculta tampoco: quedan 4 y se deja de publicar.
  await db.query("update public.empresas set activo = false where id = $1", [rows[4].id]);
  assert.equal(await totales(), null, "con una empresa oculta");

  await assert.rejects(comoVisitante(db, "select * from public.flotilla"), /permission denied/);
  await db.close();
});
