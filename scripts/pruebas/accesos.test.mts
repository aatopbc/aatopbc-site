// Pruebas de la fase 2 (acceso por correo): npm run test:datos

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { PGlite } from "@electric-sql/pglite";

import { socios } from "../../src/modulos/socios/datos.ts";
import { generarSemilla } from "../generar-semilla.mts";

const leer = (archivo: string) =>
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

async function base() {
  const db = new PGlite();
  await db.exec(simulacionSupabase);
  await db.exec(leer("20261207000000_esquema_inicial.sql"));
  await db.exec(generarSemilla());
  await db.exec(leer("20261208000000_accesos.sql"));
  return db;
}

async function crearUsuario(db: PGlite, email: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    "insert into auth.users (email) values ($1) returning id",
    [email],
  );
  return rows[0].id;
}

/** Corre una consulta como un usuario con sesión (rol authenticated). */
async function comoUsuario<T>(db: PGlite, uid: string, sql: string): Promise<T[]> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
  }
}

const conCorreo = socios.filter((s) => s.email);

test("la lista inicial tiene un correo por empresa más el administrador", async () => {
  const db = await base();
  const { rows } = await db.query<{ empresas: number; admins: number }>(
    "select count(empresa_id)::int as empresas, count(*) filter (where es_admin)::int as admins from public.accesos",
  );
  assert.equal(rows[0].empresas, conCorreo.length);
  assert.equal(rows[0].admins, 1);
  await db.close();
});

test("un correo fuera de la lista no puede crear cuenta", async () => {
  const db = await base();
  await assert.rejects(crearUsuario(db, "intruso@ejemplo.com"), /sin acceso/);
  await db.close();
});

test("el correo de una empresa se liga a su empresa", async () => {
  const db = await base();
  const socio = conCorreo[0];
  const uid = await crearUsuario(db, socio.email!.toUpperCase());
  const filas = await comoUsuario<{ nombre: string }>(
    db, uid,
    "select e.nombre from public.empresas e where e.id = public.mi_empresa()",
  );
  assert.deepEqual(filas, [{ nombre: socio.nombre }]);
  const admin = await comoUsuario<{ soy_admin: boolean }>(db, uid, "select public.soy_admin()");
  assert.equal(admin[0].soy_admin, false);
  await db.close();
});

test("el administrador queda como administrador", async () => {
  const db = await base();
  const uid = await crearUsuario(db, "admin@aatopbc.com");
  const filas = await comoUsuario<{ soy_admin: boolean }>(db, uid, "select public.soy_admin()");
  assert.equal(filas[0].soy_admin, true);
  await db.close();
});

test("cada usuario solo ve su propio vínculo y nadie ve la lista de accesos", async () => {
  const db = await base();
  const a = await crearUsuario(db, conCorreo[0].email!);
  await crearUsuario(db, conCorreo[1].email!);
  const vinculos = await comoUsuario<{ user_id: string }>(db, a, "select user_id from public.usuarios_empresa");
  assert.deepEqual(vinculos.map((v) => v.user_id), [a]);
  await assert.rejects(comoUsuario(db, a, "select * from public.accesos"));
  await db.exec("set role anon");
  await assert.rejects(db.query("select * from public.accesos"));
  await assert.rejects(db.query("select public.mi_empresa()"));
  await db.exec("reset role");
  await db.close();
});

test("un usuario no puede ligarse a otra empresa por su cuenta", async () => {
  const db = await base();
  const uid = await crearUsuario(db, conCorreo[0].email!);
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  await assert.rejects(db.exec("update public.usuarios_empresa set empresa_id = gen_random_uuid()"));
  await assert.rejects(db.exec(`insert into public.administradores (user_id) values ('${uid}')`));
  await assert.rejects(db.query(`select public.ligar_usuario('${uid}', 'admin@aatopbc.com')`));
  await db.exec("reset role");
  await db.close();
});

test("si se agrega el correo de alguien que ya tiene cuenta, se liga al momento", async () => {
  const db = await base();
  const socio = conCorreo[0];
  const uid = await crearUsuario(db, socio.email!);
  await db.query("insert into public.accesos (email, es_admin) values ('nuevo@aatopbc.com', true)");
  // Cambiar el correo de la empresa a una cuenta existente reemplaza el vínculo.
  const otro = await crearUsuario(db, "nuevo@aatopbc.com");
  await db.query("delete from public.accesos where email = $1", [socio.email!.toLowerCase()]);
  await db.query(
    "update public.accesos set empresa_id = (select id from public.empresas where nombre = $1) where email = 'nuevo@aatopbc.com'",
    [socio.nombre],
  );
  const { rows } = await db.query<{ user_id: string }>(
    "select user_id from public.usuarios_empresa where empresa_id = (select id from public.empresas where nombre = $1)",
    [socio.nombre],
  );
  assert.deepEqual(rows.map((r) => r.user_id), [otro]);
  assert.notEqual(otro, uid);
  await db.close();
});
