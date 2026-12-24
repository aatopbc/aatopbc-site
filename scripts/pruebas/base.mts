// Ayudas compartidas por las pruebas: un Postgres en memoria (PGlite) con lo
// mínimo de Supabase, las migraciones y la carga inicial.

import { readFileSync } from "node:fs";

import { PGlite } from "@electric-sql/pglite";

import { SEMILLA } from "./semilla.mts";

export const leerMigracion = (archivo: string) =>
  readFileSync(new URL(`../../supabase/migrations/${archivo}`, import.meta.url), "utf8");

// Lo mínimo de Supabase que el esquema necesita (en Supabase ya existe).
const simulacionSupabase = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, last_sign_in_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to service_role;
  grant execute on function auth.uid() to anon, authenticated;
  -- En Supabase sale del token; aquí, del rol con el que corre la consulta.
  create function auth.role() returns text language sql stable as $$ select current_user::text $$;
  grant execute on function auth.role() to anon, authenticated, service_role;

  -- Storage: solo las tablas y la función que usan las reglas de acceso.
  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid
  );
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema storage to anon, authenticated, service_role;
  grant select, insert, update, delete on storage.objects to authenticated;
`;

// Supabase da TODOS los permisos a anon y authenticated en cada tabla o
// función nueva del esquema public. Las migraciones deben quitarlos.
// (Desde la Bolsa se simula; las fases anteriores ya revocaban por su cuenta.)
const privilegiosSupabase = `
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

/** Migraciones que se prueban con PGlite, en orden. */
export const MIGRACIONES = [
  "20261207000000_esquema_inicial.sql",
  "semilla",
  "20261208000000_accesos.sql",
  "20261209000000_edicion.sql",
  "privilegios-supabase",
  "20261210000000_bolsa_tramos.sql",
  "20261210000100_bolsa_permisos.sql",
  "20261211000000_administracion.sql",
  "20261212000000_bolsa_ventana.sql",
  "20261213000000_observatorio.sql",
  "20261214000000_baches.sql",
  "20261215000000_baches_reparados.sql",
  "20261216000000_baches_lugar.sql",
  "20261216000100_baches_oficio.sql",
  "20261218000000_cobranza.sql",
  "20261219000000_colaboradores.sql",
  "20261220000000_observatorio_semana_en_curso.sql",
  "20261224000000_flotilla.sql",
  "20261225000000_flotilla_publica.sql",
  "20261226000000_observatorio_recordatorios.sql",
];

export async function crearBase(hasta = MIGRACIONES.length) {
  const db = new PGlite();
  await db.exec(simulacionSupabase);
  for (const m of MIGRACIONES.slice(0, hasta)) {
    await db.exec(
      m === "semilla" ? SEMILLA : m === "privilegios-supabase" ? privilegiosSupabase : leerMigracion(m),
    );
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

/** Corre consultas como el servidor del sitio (llave secreta, rol service_role). */
export async function comoServidor<T>(db: PGlite, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec("set role service_role;");
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role;");
  }
}

/** Corre consultas como un visitante sin sesión (rol anon). */
export async function comoVisitante<T>(db: PGlite, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec("set role anon;");
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role;");
  }
}
