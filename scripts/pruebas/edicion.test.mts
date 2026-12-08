// Pruebas de la fase 3 (edición): npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import type { PGlite } from "@electric-sql/pglite";

import { socios } from "../../src/modulos/socios/datos.ts";
import { comoUsuario, crearBase, crearUsuario } from "./base.mts";

const [a, b] = socios.filter((s) => s.email);

async function preparar() {
  const db = await crearBase();
  const uidA = await crearUsuario(db, a.email!);
  const ids = await db.query<{ nombre: string; id: string }>("select nombre, id from public.empresas");
  const id = (nombre: string) => ids.rows.find((r) => r.nombre === nombre)!.id;
  return { db, uidA, idA: id(a.nombre), idB: id(b.nombre) };
}

const telefonoDe = async (db: PGlite, id: string) =>
  (await db.query<{ telefono: string }>("select telefono from public.empresas where id = $1", [id])).rows[0].telefono;

test("una empresa edita su propio contacto", async () => {
  const { db, uidA, idA } = await preparar();
  await comoUsuario(db, uidA, "update public.empresas set telefono = '52 (686) 000 0000' where id = $1", [idA]);
  assert.equal(await telefonoDe(db, idA), "52 (686) 000 0000");
  await db.close();
});

test("una empresa no puede editar a otra", async () => {
  const { db, uidA, idB } = await preparar();
  const antes = await telefonoDe(db, idB);
  await comoUsuario(db, uidA, "update public.empresas set telefono = 'X' where id = $1", [idB]);
  assert.equal(await telefonoDe(db, idB), antes, "la fila de otra empresa no cambia");
  await db.close();
});

test("una empresa no puede cambiar su nombre, slug, orden ni activo", async () => {
  const { db, uidA, idA } = await preparar();
  for (const columna of ["nombre = 'X'", "slug = 'x'", "orden = 99", "activo = false"]) {
    await assert.rejects(
      comoUsuario(db, uidA, `update public.empresas set ${columna} where id = $1`, [idA]),
      /permission denied/,
      columna,
    );
  }
  await db.close();
});

test("una empresa agrega y quita (desactiva) contactos, nunca borra", async () => {
  const { db, uidA, idA, idB } = await preparar();
  const [nuevo] = await comoUsuario<{ id: string }>(
    db, uidA,
    "insert into public.contactos (empresa_id, tipo, orden, nombre, puesto) values ($1, 'persona', 9, 'Ana', 'Ventas') returning id",
    [idA],
  );
  await comoUsuario(db, uidA, "update public.contactos set activo = false where id = $1", [nuevo.id]);
  const { rows } = await db.query<{ activo: boolean }>("select activo from public.contactos where id = $1", [nuevo.id]);
  assert.equal(rows[0].activo, false);

  await assert.rejects(comoUsuario(db, uidA, "delete from public.contactos where id = $1", [nuevo.id]));
  await assert.rejects(
    comoUsuario(db, uidA,
      "insert into public.contactos (empresa_id, tipo, nombre, puesto) values ($1, 'persona', 'X', 'Y')", [idB]),
    /row-level security/,
  );
  await assert.rejects(
    comoUsuario(db, uidA, "update public.contactos set empresa_id = $2 where id = $1", [nuevo.id, idB]),
  );
  await db.close();
});

test("el historial guarda quién cambió qué, con el valor anterior", async () => {
  const { db, uidA, idA } = await preparar();
  const antes = await telefonoDe(db, idA);
  await comoUsuario(db, uidA, "update public.empresas set telefono = 'nuevo' where id = $1", [idA]);
  // Guardar sin cambios no deja rastro.
  await comoUsuario(db, uidA, "update public.empresas set telefono = 'nuevo' where id = $1", [idA]);

  const { rows } = await db.query<{ user_id: string; accion: string; antes: { telefono: string }; despues: { telefono: string } }>(
    "select user_id, accion, antes, despues from public.historial where empresa_id = $1", [idA],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].user_id, uidA);
  assert.equal(rows[0].accion, "editar");
  assert.equal(rows[0].antes.telefono, antes);
  assert.equal(rows[0].despues.telefono, "nuevo");

  // La empresa no lee el historial; el administrador sí.
  assert.deepEqual(await comoUsuario(db, uidA, "select * from public.historial"), []);
  const admin = await crearUsuario(db, "admin@aatopbc.com");
  assert.equal((await comoUsuario(db, admin, "select * from public.historial")).length, 1);
  await db.close();
});

test("quitar un contacto queda en el historial como eliminar", async () => {
  const { db, uidA, idA } = await preparar();
  const [c] = await comoUsuario<{ id: string }>(
    db, uidA,
    "insert into public.contactos (empresa_id, tipo, etiqueta, valor) values ($1, 'canal', 'Oficina', '123') returning id",
    [idA],
  );
  await comoUsuario(db, uidA, "update public.contactos set activo = false where id = $1", [c.id]);
  const { rows } = await db.query<{ accion: string }>(
    "select accion from public.historial where registro = $1 order by id", [c.id],
  );
  assert.deepEqual(rows.map((r) => r.accion), ["crear", "eliminar"]);
  await db.close();
});

test("el administrador puede editar cualquier empresa", async () => {
  const { db, idB } = await preparar();
  const admin = await crearUsuario(db, "admin@aatopbc.com");
  await comoUsuario(db, admin, "update public.empresas set telefono = 'admin' where id = $1", [idB]);
  assert.equal(await telefonoDe(db, idB), "admin");
  await db.close();
});

test("el visitante anónimo sigue sin poder escribir", async () => {
  const { db, idA } = await preparar();
  await db.exec("set role anon");
  await assert.rejects(db.query("update public.empresas set telefono = 'x' where id = $1", [idA]));
  await db.exec("reset role");
  await db.close();
});
