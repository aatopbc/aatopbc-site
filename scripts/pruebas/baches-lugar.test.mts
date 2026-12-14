// Pruebas de carretera y municipio de los baches (oficio): npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import { leerLugar, textoCarretera } from "../../src/modulos/baches/lugar.ts";
import { comoServidor, comoVisitante, crearBase } from "./base.mts";

// Respuestas reales de Nominatim (recortadas), diciembre 2026.
const MEXICALI = {
  category: "highway",
  type: "motorway",
  name: "Boulevard Lázaro Cárdenas",
  namedetails: { ref: "MEX 2", name: "Boulevard Lázaro Cárdenas" },
  address: {
    road: "Boulevard Lázaro Cárdenas",
    city: "Mexicali",
    county: "Municipio de Mexicali",
    state: "Baja California",
  },
};
const ENSENADA = {
  category: "highway",
  name: "Calle Aguascalientes",
  namedetails: { name: "Calle Aguascalientes" },
  address: { road: "Calle Aguascalientes", town: "Chapultepec", city: "Ensenada", county: "Municipio de Ensenada" },
};
const TIJUANA_SIN_CIUDAD = {
  category: "highway",
  name: "Calle Olivos Norte",
  namedetails: { name: "Calle Olivos Norte" },
  address: { road: "Calle Olivos Norte", suburb: "El Refugio", county: "Municipio de Tijuana" },
};

test("lee carretera, clave, localidad y municipio de Nominatim", () => {
  assert.deepEqual(leerLugar(MEXICALI), {
    via: "Boulevard Lázaro Cárdenas",
    clave: "MEX 2",
    localidad: "Mexicali",
    municipio: "Mexicali",
  });
  assert.deepEqual(leerLugar(ENSENADA), {
    via: "Calle Aguascalientes",
    clave: null,
    localidad: "Ensenada",
    municipio: "Ensenada",
  });
  assert.equal(leerLugar(TIJUANA_SIN_CIUDAD).localidad, "El Refugio");
  assert.equal(leerLugar(TIJUANA_SIN_CIUDAD).municipio, "Tijuana");
});

test("si lo más cercano no es una vía, usa la calle de la dirección y no inventa clave", () => {
  const l = leerLugar({ category: "amenity", name: "Tienda", namedetails: { ref: "123" }, address: { road: "Av. Reforma" } });
  assert.equal(l.via, "Av. Reforma");
  assert.equal(l.clave, null);
});

test("respuestas vacías o raras no rompen", () => {
  assert.deepEqual(leerLugar(null), { via: null, clave: null, localidad: null, municipio: null });
  assert.deepEqual(leerLugar({ error: "Unable to geocode" }), { via: null, clave: null, localidad: null, municipio: null });
  assert.equal(leerLugar({ category: "highway", name: "   " }).via, null);
});

test("texto de la carretera para el oficio", () => {
  assert.equal(textoCarretera({ clave: "MEX 2", via: "Boulevard Lázaro Cárdenas" }), "Federal 2 · Boulevard Lázaro Cárdenas");
  assert.equal(textoCarretera({ clave: "MEX 1D", via: null }), "Federal 1D");
  assert.equal(textoCarretera({ clave: null, via: "Calle Olivos Norte" }), "Calle Olivos Norte");
  assert.equal(textoCarretera({ clave: null, via: null }), "");
});

test("el servidor guarda el lugar; el visitante no lo ve", async () => {
  const db = await crearBase();
  const [{ id }] = (
    await db.query<{ id: string }>("insert into public.baches (lat, lng) values (32.6, -115.4) returning id")
  ).rows;
  await comoServidor(
    db,
    "update public.baches set via = 'Boulevard Lázaro Cárdenas', clave = 'MEX 2', municipio = 'Mexicali', lugar_en = now() where id = $1",
    [id],
  );
  const fila = (await db.query<{ municipio: string }>("select municipio from public.baches where id = $1", [id])).rows[0];
  assert.equal(fila.municipio, "Mexicali");
  await assert.rejects(comoVisitante(db, "select municipio from public.baches"));
  await assert.rejects(comoServidor(db, "update public.baches set via = repeat('x', 300) where id = $1", [id]));
  await db.close();
});
