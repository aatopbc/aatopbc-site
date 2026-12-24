"use server";

import { revalidatePath } from "next/cache";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import { hoyEnTijuana } from "@/modulos/bolsa-tramos/formato";
import { obtenerSesion } from "@/modulos/panel/sesion";

import type { TipoServicio } from "./datos";
import { mesAFecha, mesValido, semanaTexto, semanaValida } from "./fechas";
import { correrRecordatorios } from "./recordatorios";
import { CORREO_SECRETARIA, esTipoRecordatorio } from "./recordatorios-reglas";
import { erroresPorCampo, esquemaCierre, esquemaSemana, esquemaTipos } from "./validacion";

export interface Resultado {
  ok: boolean;
  mensaje: string;
  errores?: Record<string, string>;
}

const RUTA = "/panel/observatorio";
const SIN_ACCESO: Resultado = {
  ok: false,
  mensaje: "Tu sesión terminó o tu empresa ya no está en el Observatorio. Vuelve a entrar al panel.",
};
const FALLO: Resultado = { ok: false, mensaje: "No se pudo guardar. Inténtalo de nuevo en un momento." };
const esId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);

/**
 * La empresa por la que se captura: la del correo, o la que un administrador
 * eligió en /panel/admin. La base vuelve a revisar el permiso.
 */
async function empresaQueCaptura() {
  const sesion = await obtenerSesion();
  return sesion?.empresa && sesion.enObservatorio ? sesion.empresa : null;
}

async function tiposDe(empresaId: string): Promise<TipoServicio[] | null> {
  const db = await clienteConSesion();
  const { data, error } = await db.from("obs_empresas").select("tipos").eq("empresa_id", empresaId).maybeSingle();
  if (error) console.error("[observatorio] tipos:", error);
  return (data?.tipos as TipoServicio[] | undefined) ?? null;
}

/** Tipos de servicio que ofrece la empresa. */
export async function guardarTipos(entrada: unknown): Promise<Resultado> {
  const empresa = await empresaQueCaptura();
  if (!empresa) return SIN_ACCESO;
  const revisado = esquemaTipos.safeParse(entrada);
  if (!revisado.success) return { ok: false, mensaje: revisado.error.issues[0]?.message ?? "Revisa los tipos." };

  const db = await clienteConSesion();
  const { error } = await db.rpc("obs_guardar_tipos", { p_empresa: empresa.id, p_tipos: revisado.data });
  if (error) {
    console.error("[observatorio] guardarTipos:", error);
    return FALLO;
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Listo: tus tipos de servicio quedaron guardados." };
}

/** Corte semanal. */
export async function guardarSemana(semana: unknown, lineas: unknown): Promise<Resultado> {
  const empresa = await empresaQueCaptura();
  if (!empresa) return SIN_ACCESO;
  if (typeof semana !== "string" || !semanaValida(semana, hoyEnTijuana()))
    return { ok: false, mensaje: "Solo se capturan semanas que ya terminaron." };

  const tipos = await tiposDe(empresa.id);
  if (!tipos?.length) return { ok: false, mensaje: "Primero marca tus tipos de servicio." };
  const revisado = esquemaSemana(tipos).safeParse(lineas);
  if (!revisado.success) {
    const errores = erroresPorCampo(revisado.error, lineas);
    return { ok: false, mensaje: errores._ ?? "Revisa las cifras marcadas.", errores };
  }

  const db = await clienteConSesion();
  const { error } = await db.rpc("obs_guardar_semana", {
    p_empresa: empresa.id,
    p_semana: semana,
    p_lineas: revisado.data,
  });
  if (error) {
    console.error("[observatorio] guardarSemana:", error);
    return FALLO;
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "¡Gracias! La semana quedó capturada." };
}

/** Cierre mensual. */
export async function guardarCierre(mes: unknown, lineas: unknown): Promise<Resultado> {
  const empresa = await empresaQueCaptura();
  if (!empresa) return SIN_ACCESO;
  if (typeof mes !== "string" || !mesValido(mes, hoyEnTijuana()))
    return { ok: false, mensaje: "Solo se cierran meses que ya terminaron, desde enero de 2026." };

  const tipos = await tiposDe(empresa.id);
  if (!tipos?.length) return { ok: false, mensaje: "Primero marca tus tipos de servicio." };
  const revisado = esquemaCierre(tipos).safeParse(lineas);
  if (!revisado.success) {
    const errores = erroresPorCampo(revisado.error, lineas);
    return { ok: false, mensaje: errores._ ?? "Revisa los campos marcados.", errores };
  }

  const db = await clienteConSesion();
  const { error } = await db.rpc("obs_guardar_cierre", {
    p_empresa: empresa.id,
    p_mes: mesAFecha(mes),
    p_lineas: revisado.data,
  });
  if (error) {
    console.error("[observatorio] guardarCierre:", error);
    return FALLO;
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "¡Gracias! El cierre del mes quedó confirmado." };
}

/** Pausar o reanudar los recordatorios de una empresa. Solo la AATOPBC. */
export async function cambiarRecordatorios(empresaId: unknown, activos: unknown): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion?.esAdmin) return { ok: false, mensaje: "Solo la AATOPBC puede cambiar los recordatorios." };
  if (!esId(empresaId) || typeof activos !== "boolean") return { ok: false, mensaje: "Datos no válidos." };

  const db = await clienteConSesion();
  const { error } = await db.rpc("obs_recordatorios", { p_empresa: empresaId, p_activos: activos });
  if (error) {
    console.error("[observatorio] cambiarRecordatorios:", error);
    return { ok: false, mensaje: "No se pudo guardar el cambio." };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Guardado." };
}

/** Manda los recordatorios de hoy como prueba, solo a la Secretaría. Solo la AATOPBC. */
export async function enviarPrueba(tipo: unknown): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion?.esAdmin) return { ok: false, mensaje: "Solo la AATOPBC puede enviar pruebas." };
  if (!esTipoRecordatorio(tipo)) return { ok: false, mensaje: "Datos no válidos." };

  const r = await correrRecordatorios({ tipo, prueba: true });
  revalidatePath(RUTA);
  if (r.errores.length) {
    console.error("[observatorio] enviarPrueba:", r.errores);
    return { ok: false, mensaje: `Salieron ${r.enviados.length} correos y hubo ${r.errores.length} errores. ${r.errores[0]}` };
  }
  const semana = semanaTexto(r.semana);
  if (!r.enviados.length) return { ok: true, mensaje: `No hay a quién recordarle la semana del ${semana}.` };
  return { ok: true, mensaje: `Correos de prueba enviados a ${CORREO_SECRETARIA}: ${r.enviados.length} (semana del ${semana}).` };
}

/** Habilitar o quitar a una empresa del Observatorio. Solo la AATOPBC. */
export async function cambiarHabilitada(empresaId: unknown, habilitada: unknown): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion?.esAdmin) return { ok: false, mensaje: "Solo la AATOPBC puede habilitar empresas." };
  if (!esId(empresaId) || typeof habilitada !== "boolean") return { ok: false, mensaje: "Datos no válidos." };

  const db = await clienteConSesion();
  const { error } = await db.rpc("obs_habilitar", { p_empresa: empresaId, p_habilitada: habilitada });
  if (error) {
    console.error("[observatorio] cambiarHabilitada:", error);
    return { ok: false, mensaje: "No se pudo guardar el cambio." };
  }
  revalidatePath(RUTA);
  return { ok: true, mensaje: "Guardado." };
}
