"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import { hoyEnTijuana } from "@/modulos/bolsa-tramos/formato";
import { obtenerSesion } from "@/modulos/panel/sesion";

import { COMPROBANTE_MAX, TIPOS_COMPROBANTE } from "./datos";
import { erroresPorCampo, esquemaComprobante, esquemaFiscal } from "./validacion";

export interface Resultado {
  ok: boolean;
  mensaje: string;
  errores?: Record<string, string>;
}

const SIN_SESION: Resultado = { ok: false, mensaje: "Tu sesión terminó. Vuelve a entrar al panel." };
const FALLO: Resultado = { ok: false, mensaje: "No se pudo guardar. Inténtalo de nuevo en un momento." };

/**
 * La empresa del correo titular: no la que un administrador está editando, ni
 * la de un colaborador (la cobranza es solo del titular; la base también lo revisa).
 */
async function empresaPropia() {
  const sesion = await obtenerSesion();
  return sesion?.empresa && !sesion.comoAdmin && !sesion.esColaborador ? sesion.empresa : null;
}

// ─── Comprobante de pago ────────────────────────────────────────────────────

export async function subirComprobante(_previo: Resultado | null, datos: FormData): Promise<Resultado> {
  const empresa = await empresaPropia();
  if (!empresa) return SIN_SESION;

  const revisado = esquemaComprobante.safeParse(Object.fromEntries(datos));
  if (!revisado.success) {
    return { ok: false, mensaje: "Revisa los campos marcados.", errores: erroresPorCampo(revisado.error) };
  }
  if (revisado.data.fecha_pago > hoyEnTijuana()) {
    return { ok: false, mensaje: "La fecha del pago no puede ser futura.", errores: { fecha_pago: "No puede ser futura." } };
  }

  const archivo = datos.get("comprobante");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { ok: false, mensaje: "Adjunta tu comprobante.", errores: { comprobante: "Adjunta el PDF o la foto." } };
  }
  const extension = TIPOS_COMPROBANTE[archivo.type];
  if (!extension) {
    return { ok: false, mensaje: "El comprobante debe ser PDF, JPG, PNG o WebP.", errores: { comprobante: "Solo PDF, JPG, PNG o WebP." } };
  }
  if (archivo.size > COMPROBANTE_MAX) {
    return { ok: false, mensaje: "El comprobante pesa más de 4 MB.", errores: { comprobante: "Máximo 4 MB." } };
  }

  const db = await clienteConSesion();
  const ruta = `${empresa.id}/${revisado.data.fecha_pago}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
  const subida = await db.storage.from("comprobantes").upload(ruta, archivo, { contentType: archivo.type });
  if (subida.error) {
    console.error("[cobranza] subirComprobante (archivo):", subida.error);
    return FALLO;
  }

  const { error } = await db.from("pagos").insert({ empresa_id: empresa.id, ...revisado.data, comprobante_path: ruta });
  if (error) {
    console.error("[cobranza] subirComprobante (pago):", error);
    return FALLO;
  }

  revalidatePath("/panel/estado-cuenta");
  return { ok: true, mensaje: "Listo: tu comprobante quedó en revisión. Te avisaremos cuando la Tesorería lo valide." };
}

// ─── Datos fiscales ─────────────────────────────────────────────────────────

export async function guardarDatosFiscales(_previo: Resultado | null, datos: FormData): Promise<Resultado> {
  const sesion = await obtenerSesion();
  // Aquí sí puede guardar un administrador que edita la empresa (la base lo permite a la tesorería).
  const empresa = sesion?.esColaborador ? null : sesion?.empresa;
  if (!empresa) return SIN_SESION;

  const revisado = esquemaFiscal.safeParse(Object.fromEntries(datos));
  if (!revisado.success) {
    return { ok: false, mensaje: "Revisa los campos marcados.", errores: erroresPorCampo(revisado.error) };
  }

  const db = await clienteConSesion();
  const { error } = await db.from("datos_fiscales").upsert({ empresa_id: empresa.id, ...revisado.data });
  if (error) {
    console.error("[cobranza] guardarDatosFiscales:", error);
    return FALLO;
  }

  revalidatePath("/panel/datos-fiscales");
  return { ok: true, mensaje: "Listo: tus datos fiscales quedaron guardados." };
}

// ─── Leí y acepto ───────────────────────────────────────────────────────────

export async function aceptarDocumento(datos: FormData) {
  const empresa = await empresaPropia();
  const documento = datos.get("documento");
  if (!empresa || typeof documento !== "string" || !/^[0-9a-f-]{36}$/i.test(documento)) return;
  if (datos.get("acepto") !== "si") return;

  const h = await headers();
  const ip =
    h.get("x-nf-client-connection-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;

  const db = await clienteConSesion();
  const { error } = await db.from("aceptaciones").insert({ documento_id: documento, empresa_id: empresa.id, ip });
  // 23505: ya estaba aceptado.
  if (error && error.code !== "23505") console.error("[cobranza] aceptarDocumento:", error);

  revalidatePath("/panel/documentos");
  revalidatePath("/panel");
}
