// Ayudas compartidas por las pruebas: un Postgres en memoria (PGlite) con lo
// mínimo de Supabase, las migraciones y la carga inicial.

import { readFileSync } from "node:fs";

import { PGlite } from "@electric-sql/pglite";

import { generarSemilla } from "../generar-semilla.mts";

export const leerMigracion = (archivo: string) =>
  readFileSync(new URL(`../../supabase/migrations/${archivo}`, import.meta.url), "utf8");

// Lo mínimo de Supabase que el esquema necesita (en Supabase ya existe).
const simulacionSupabase = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

/** Migraciones que se prueban con PGlite (la de Storage necesita Supabase real). */
export const MIGRACIONES = [
  "20261207000000_esquema_inicial.sql",
  "semilla",
  "20261208000000_accesos.sql",
  "20261209000000_edicion.sql",
  "20261210000000_bolsa_tramos.sql",
];

export async function crearBase(hasta = MIGRACIONES.length) {
  const db = new PGlite();
  await db.exec(simulacionSupabase);
  for (const m of MIGRACIONES.slice(0, hasta)) {
    await db.exec(m === "semilla" ? generarSemilla() : leerMigracion(m));
  }
  return db;
}

export async function crearUsuario(db: PGlite, email: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    "insert into auth.users (email) values ($1) returning id",
    [email],
  );
  return rows[0].id;
}

/** Corre consultas como un usuario con sesión (rol authenticated). */
export async function comoUsuario<T>(
  db: PGlite,
  uid: string,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
  }
}
