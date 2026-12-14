"use server";

// Acciones de /panel/baches. Cada una revisa que la sesión del panel sea de
// un administrador, y la base lo vuelve a revisar (baches_admin_*()).

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import { obtenerSesion } from "@/modulos/panel/sesion";

import { codigoDeError } from "./datos";
import { generarPin, hashPin } from "./pin";

const esId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

export type ResultadoPin =
  | { ok: true; pin: string; nombre: string; whatsapp: string; enlaceMapa: string }
  | { ok: false; error: string };

async function soloAdmin(): Promise<boolean> {
  const sesion = await obtenerSesion();
  return Boolean(sesion?.esAdmin);
}

const RUTA = "/panel/baches";

const MENSAJES: Record<string, string> = {
  no_pendiente: "Esa solicitud ya no está pendiente. Recarga la página.",
  no_activo: "Ese operador ya no está activo. Recarga la página.",
  reparados_inactivo: "La opción de reparados está apagada.",
};

function mensajeDe(error: { message: string }): string {
  const codigo = codigoDeError(error.message);
  if (codigo && MENSAJES[codigo]) return MENSAJES[codigo];
  console.error("baches/admin:", error.message);
  return "No se pudo guardar. Intenta de nuevo.";
}

/** https://aatopbc.com/baches, o el de la vista previa donde se esté usando. */
async function enlaceMapa(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "aatopbc.com";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}/baches`;
}

/**
 * Aprueba una solicitud (o da un PIN nuevo a un operador activo). El PIN se
 * genera aquí, a la base solo llega su hash, y se devuelve una sola vez.
 */
async function darPin(id: unknown, funcion: "baches_admin_aprobar" | "baches_admin_nuevo_pin"): Promise<ResultadoPin> {
  if (!(await soloAdmin())) return { ok: false, error: "Solo la AATOPBC puede hacer esto." };
  if (!esId(id)) return { ok: false, error: "Operador no válido." };

  const db = await clienteConSesion();
  const pin = generarPin();
  const { error } = await db.rpc(funcion, { p_id: id, p_pin_hash: await hashPin(pin) });
  if (error) return { ok: false, error: mensajeDe(error) };

  const { data } = await db.from("bache_operadores").select("nombre, whatsapp").eq("id", id).maybeSingle();
  // Sin revalidatePath: la lista se refresca cuando el admin cierra el aviso
  // del PIN (si se refrescara ya, la fila desaparecería con el PIN en pantalla).
  return {
    ok: true,
    pin,
    nombre: data?.nombre ?? "",
    whatsapp: data?.whatsapp ?? "",
    enlaceMapa: await enlaceMapa(),
  };
}

export async function aprobarOperador(id: string): Promise<ResultadoPin> {
  return darPin(id, "baches_admin_aprobar");
}

export async function nuevoPinOperador(id: string): Promise<ResultadoPin> {
  return darPin(id, "baches_admin_nuevo_pin");
}

/** Para formularios simples (rechazar, dar de baja, eliminar). */
async function accionSimple(
  datos: FormData,
  funcion: "baches_admin_rechazar" | "baches_admin_dar_de_baja" | "baches_admin_eliminar" | "baches_admin_reparado",
) {
  if (!(await soloAdmin())) return;
  const id = datos.get("id");
  if (!esId(id)) return;
  const db = await clienteConSesion();
  const { error } = await db.rpc(funcion, { p_id: id });
  if (error) mensajeDe(error);
  revalidatePath(RUTA);
}

export async function rechazarOperador(datos: FormData) {
  await accionSimple(datos, "baches_admin_rechazar");
}

export async function darDeBajaOperador(datos: FormData) {
  await accionSimple(datos, "baches_admin_dar_de_baja");
}

export async function eliminarBache(datos: FormData) {
  await accionSimple(datos, "baches_admin_eliminar");
}

/** Baches reparados (solo con la opción encendida). */
export async function marcarReparado(datos: FormData) {
  await accionSimple(datos, "baches_admin_reparado");
}

/** Enciende o apaga la opción de baches reparados para todo el mapa. */
export async function cambiarReparados(datos: FormData) {
  if (!(await soloAdmin())) return;
  const activo = datos.get("activo") === "si";
  const db = await clienteConSesion();
  const { error } = await db.rpc("baches_admin_activar_reparados", { p_activo: activo });
  if (error) mensajeDe(error);
  revalidatePath(RUTA);
}
