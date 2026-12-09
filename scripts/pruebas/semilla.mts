// Los socios, fichas y productos de la carga inicial (supabase/seed.sql),
// con la misma forma que reciben las páginas. Las pruebas los usan como
// ejemplo de datos reales desde que los archivos .ts dejaron de tenerlos.

import { readFileSync } from "node:fs";

import { PGlite } from "@electric-sql/pglite";

import {
  filasADatos,
  type FilaContacto,
  type FilaEmpresa,
  type FilaProducto,
} from "../../src/compartido/supabase/mapeo.ts";

export const SEMILLA = readFileSync(new URL("../../supabase/seed.sql", import.meta.url), "utf8");

const db = new PGlite();
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
`);
await db.exec(readFileSync(new URL("../../supabase/migrations/20261207000000_esquema_inicial.sql", import.meta.url), "utf8"));
await db.exec(SEMILLA);

const empresas = (await db.query<FilaEmpresa>("select * from public.empresas")).rows;
const contactos = (await db.query<FilaContacto>("select * from public.contactos")).rows;
const filasProductos = (await db.query<FilaProducto>("select * from public.productos")).rows;
await db.close();

const datos = filasADatos(empresas, contactos, filasProductos);

export const socios = datos.socios;
export const perfilesSocios = datos.perfiles;
export const productos = datos.productos;
