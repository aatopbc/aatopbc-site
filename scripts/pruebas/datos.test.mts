// Pruebas de la base del sitio:
//   npm run test:datos
//
// Esquema + carga inicial (supabase/seed.sql) en un Postgres en memoria
// (PGlite), leyendo como visitante anónimo, tal como lo hace el sitio.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { PGlite } from "@electric-sql/pglite";

import {
  filasADatos,
  type DatosSitio,
  type FilaContacto,
  type FilaEmpresa,
  type FilaProducto,
} from "../../src/compartido/supabase/mapeo.ts";
import { perfilesSocios, productos, SEMILLA, socios } from "./semilla.mts";

const estaticos: DatosSitio = { socios, perfiles: perfilesSocios, productos };

/** El orden de perfiles.ts no se muestra en el sitio: se compara por slug. */
function normalizar(d: DatosSitio): DatosSitio {
  return { ...d, perfiles: [...d.perfiles].sort((a, b) => a.slug.localeCompare(b.slug)) };
}

const migracion = readFileSync(
  new URL("../../supabase/migrations/20261207000000_esquema_inicial.sql", import.meta.url),
  "utf8",
);

// Lo mínimo de Supabase que el esquema necesita (en Supabase ya existe).
const simulacionSupabase = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

async function baseConCarga() {
  const db = new PGlite();
  await db.exec(simulacionSupabase);
  await db.exec(migracion);
  await db.exec(SEMILLA);
  return db;
}

async function leerComoAnonimo(db: PGlite): Promise<DatosSitio> {
  await db.exec("set role anon");
  try {
    const e = await db.query<FilaEmpresa>("select * from public.empresas");
    const c = await db.query<FilaContacto>("select * from public.contactos");
    const p = await db.query<FilaProducto>("select * from public.productos");
    return filasADatos(e.rows, c.rows, p.rows);
  } finally {
    await db.exec("reset role");
  }
}

test("la carga inicial trae los 17 socios, cada uno con su ficha", () => {
  assert.equal(socios.length, 17);
  assert.ok(productos.length > 0);
  const nombres = new Set(socios.map((s) => s.nombre));
  assert.deepEqual(new Set(perfilesSocios.map((p) => p.nombre)), nombres);
  for (const p of productos) assert.ok(nombres.has(p.empresa), `producto sin empresa: ${p.nombre}`);
  assert.equal(new Set(perfilesSocios.map((p) => p.slug)).size, perfilesSocios.length, "slugs repetidos");
});

test("esquema + carga en Postgres: el visitante ve exactamente los datos actuales", async () => {
  const db = await baseConCarga();
  const leidos = await leerComoAnonimo(db);
  assert.equal(leidos.socios.length, socios.length);
  assert.equal(leidos.productos.length, productos.length);
  assert.deepEqual(normalizar(leidos), normalizar(estaticos));
  await db.close();
});

test("el visitante anónimo no puede escribir", async () => {
  const db = await baseConCarga();
  await db.exec("set role anon");
  await assert.rejects(db.exec("update public.empresas set nombre = 'X'"));
  await assert.rejects(db.exec("delete from public.productos"));
  await assert.rejects(
    db.exec("insert into public.empresas (slug, nombre) values ('x', 'X')"),
  );
  await assert.rejects(db.query("select * from public.historial"));
  await db.exec("reset role");
  await db.close();
});

test("lo desactivado no se publica", async () => {
  const db = await baseConCarga();
  const { rows } = await db.query<{ id: string; nombre: string }>(
    "select id, nombre from public.empresas order by orden limit 1",
  );
  const empresa = rows[0];
  await db.query("update public.empresas set activo = false where id = $1", [empresa.id]);
  const leidos = await leerComoAnonimo(db);
  assert.ok(!leidos.socios.some((s) => s.nombre === empresa.nombre));
  assert.ok(!leidos.productos.some((p) => p.empresa === empresa.nombre));
  assert.equal(leidos.socios.length, socios.length - 1);
  await db.close();
});

test("la base rechaza categorías inventadas", async () => {
  const db = await baseConCarga();
  await assert.rejects(
    db.exec("update public.productos set categorias = array['Inventada']"),
  );
  await db.close();
});

test("la carga inicial no se puede correr dos veces", async () => {
  const db = await baseConCarga();
  await assert.rejects(db.exec(SEMILLA), /ya tiene datos/);
  await db.close();
});
