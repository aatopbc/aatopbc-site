"use server";

import { revalidatePath } from "next/cache";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import { obtenerSesion } from "@/modulos/panel/sesion";

import type { EmpresaBolsa, Tramo } from "./datos";
import { hoyEnTijuana } from "./formato";
import { COLUMNAS_TRAMO, filaATramo, type FilaTramo } from "./servidor";
import { erroresPorCampo, esquemaEstatus, esquemaTramo, esquemaZonas } from "./validacion";

export interface Resultado {
  ok: boolean;
  mensaje: string;
  errores?: Record<string, string>;
  tramo?: Tramo;
}

const SIN_SESION: Resultado = { ok: false, mensaje: "Tu sesión terminó o ya no tienes acceso a la Bolsa. Vuelve a entrar al panel." };
const RUTA = "/panel/tramos";
const esId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);

/** Publicar un tramo. La empresa es la de la sesión, nunca la del formulario. */
export async function publicarTramo(entrada: unknown): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion?.empresa || !sesion.enBolsa) return SIN_SESION;

  const db = await clienteConSesion();
  const { data: zonas, error: errorZonas } = await db.from("zonas").select("nombre");
  if (errorZonas) {
    console.error("[bolsa] zonas:", errorZonas);
    return { ok: false, mensaje: "No se pudo publicar. Inténtalo de nuevo en un momento." };
  }

  const revisado = esquemaTramo(hoyEnTijuana(), (zonas ?? []).map((z) => z.nombre)).safeParse(entrada);
  if (!revisado.success) {
    return { ok: false, mensaje: "Revisa los campos marcados.", errores: erroresPorCampo(revisado.error) };
  }

  const { data, error } = await db.from("tramos").insert(revisado.data).select(COLUMNAS_TRAMO).single();
  if (error) {
    console.error("[bolsa] publicarTramo:", error);
    const mensaje = /ya pasó/.test(error.message)
      ? "La fecha ya pasó."
      : /catálogo/.test(error.message)
        ? "El origen o el destino ya no está en el catálogo. Recarga la página."
        : "No se pudo publicar. Inténtalo de nuevo en un momento.";
    return { ok: false, mensaje };
  }

  revalidatePath(RUTA);
  return { ok: true, mensaje: "Listo: tu tramo ya está publicado.", tramo: filaATramo(data as FilaTramo) };
}

/** Cambiar el estatus. Solo la empresa que publicó el tramo. */
export async function cambiarEstatus(id: unknown, estatus: unknown): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion?.empresa || !sesion.enBolsa) return SIN_SESION;
  const valor = esquemaEstatus.safeParse(estatus);
  if (!esId(id) || !valor.success) return { ok: false, mensaje: "Estatus no válido." };

  const db = await clienteConSesion();
  const { data, error } = await db
    .from("tramos")
    .update({ estatus: valor.data })
    .eq("id", id)
    .eq("empresa_id", sesion.empresa.id)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("[bolsa] cambiarEstatus:", error);
    return { ok: false, mensaje: "Solo la empresa que publicó el tramo puede cambiar su estatus." };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Estatus actualizado." };
}

/** Eliminar un tramo. La empresa que lo publicó o la AATOPBC. */
export async function eliminarTramo(id: unknown): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion || !(sesion.esAdmin || (sesion.empresa && sesion.enBolsa))) return SIN_SESION;
  if (!esId(id)) return { ok: false, mensaje: "Tramo no válido." };

  const db = await clienteConSesion();
  const { data, error } = await db.from("tramos").delete().eq("id", id).select("id");
  if (error || !data?.length) {
    if (error) console.error("[bolsa] eliminarTramo:", error);
    return { ok: false, mensaje: "No tienes permiso para eliminar este tramo." };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Tramo eliminado." };
}

/** Reemplazar el catálogo de zonas. Solo la AATOPBC. */
export async function guardarZonas(lista: unknown): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion?.esAdmin) return { ok: false, mensaje: "Solo la AATOPBC puede cambiar las zonas." };
  const revisado = esquemaZonas.safeParse(lista);
  if (!revisado.success) return { ok: false, mensaje: revisado.error.issues[0]?.message ?? "Revisa las zonas." };

  const db = await clienteConSesion();
  const { error } = await db.rpc("guardar_zonas", { p_lista: revisado.data });
  if (error) {
    console.error("[bolsa] guardarZonas:", error);
    return { ok: false, mensaje: "No se pudieron guardar las zonas." };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Zonas guardadas." };
}

/** Habilitar o quitar a una empresa del piloto. Solo la AATOPBC. */
export async function cambiarParticipante(
  empresaId: unknown,
  habilitada: unknown,
): Promise<Resultado & { empresa?: Pick<EmpresaBolsa, "id" | "habilitada"> }> {
  const sesion = await obtenerSesion();
  if (!sesion?.esAdmin) return { ok: false, mensaje: "Solo la AATOPBC puede habilitar empresas." };
  if (!esId(empresaId) || typeof habilitada !== "boolean") return { ok: false, mensaje: "Datos no válidos." };

  const db = await clienteConSesion();
  const { error } = habilitada
    ? await db.from("bolsa_participantes").upsert({ empresa_id: empresaId }, { ignoreDuplicates: true })
    : await db.from("bolsa_participantes").delete().eq("empresa_id", empresaId);
  if (error) {
    console.error("[bolsa] cambiarParticipante:", error);
    return { ok: false, mensaje: "No se pudo guardar el cambio." };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Guardado.", empresa: { id: empresaId, habilitada } };
}
