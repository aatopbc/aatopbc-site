"use server";

import { revalidatePath, updateTag } from "next/cache";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import { obtenerSesion } from "@/modulos/panel/sesion";

import { ETIQUETA_FLOTILLA } from "./publico";
import { erroresPorCampo, esquemaIguales, esquemaUnidad } from "./validacion";

export interface Resultado {
  ok: boolean;
  mensaje: string;
  errores?: Record<string, string>;
}

const RUTA = "/panel/flotilla";
const SIN_ACCESO: Resultado = { ok: false, mensaje: "Tu sesión terminó. Vuelve a entrar al panel." };
const FALLO: Resultado = { ok: false, mensaje: "No se pudo guardar. Inténtalo de nuevo en un momento." };
const NO_EXISTE: Resultado = { ok: false, mensaje: "Esa unidad ya no está en tu flotilla. Recarga la página." };
const esId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);

/** El panel y los totales del inicio. */
function actualizar() {
  updateTag(ETIQUETA_FLOTILLA);
  revalidatePath(RUTA);
  revalidatePath("/");
}

/**
 * Agrega una o varias unidades iguales (id = null) o cambia una. La empresa
 * sale de la sesión: la del correo, o la que un administrador está editando.
 */
export async function guardarUnidad(id: unknown, entrada: unknown, iguales: unknown): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion?.empresa) return SIN_ACCESO;
  if (id !== null && !esId(id)) return NO_EXISTE;

  const unidad = esquemaUnidad.safeParse(entrada);
  const cuantas = esquemaIguales.safeParse(id === null ? iguales : "1");
  if (!unidad.success || !cuantas.success) {
    const errores = {
      ...(unidad.success ? {} : erroresPorCampo(unidad.error)),
      ...(cuantas.success ? {} : { iguales: cuantas.error.issues[0].message }),
    };
    return { ok: false, mensaje: "Revisa los campos marcados.", errores };
  }

  const u = unidad.data;
  const fila = {
    tipo: u.tipo,
    otro_tipo: u.otroTipo,
    capacidad: u.capacidad,
    placas_americanas: u.placas.includes("americanas"),
    placas_estatales: u.placas.includes("estatales"),
    placas_federales: u.placas.includes("federales"),
    cruza: u.cruza,
  };
  const empresaId = sesion.empresa.id;
  const db = await clienteConSesion();

  if (id === null) {
    const { error } = await db
      .from("flotilla")
      .insert(Array.from({ length: cuantas.data }, () => ({ ...fila, empresa_id: empresaId })));
    if (error) {
      console.error("[flotilla] agregar:", error);
      return FALLO;
    }
    actualizar();
    return {
      ok: true,
      mensaje: cuantas.data === 1 ? "Listo: la unidad quedó agregada." : `Listo: se agregaron ${cuantas.data} unidades.`,
    };
  }

  const { data, error } = await db
    .from("flotilla")
    .update(fila)
    .eq("id", id)
    .eq("empresa_id", empresaId)
    .eq("activo", true)
    .select("id");
  if (error) {
    console.error("[flotilla] editar:", error);
    return FALLO;
  }
  if (!data.length) return NO_EXISTE;
  actualizar();
  return { ok: true, mensaje: "Listo: la unidad quedó actualizada." };
}

/** Quita una unidad de la flotilla (activo = false; no se borra). */
export async function quitarUnidad(id: unknown): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion?.empresa) return SIN_ACCESO;
  if (!esId(id)) return NO_EXISTE;

  const db = await clienteConSesion();
  const { data, error } = await db
    .from("flotilla")
    .update({ activo: false })
    .eq("id", id)
    .eq("empresa_id", sesion.empresa.id)
    .eq("activo", true)
    .select("id");
  if (error) {
    console.error("[flotilla] quitar:", error);
    return { ok: false, mensaje: "No se pudo quitar la unidad. Inténtalo de nuevo." };
  }
  if (!data.length) return NO_EXISTE;
  actualizar();
  return { ok: true, mensaje: "Listo: la unidad se quitó de tu flotilla." };
}
