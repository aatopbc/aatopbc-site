"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import { hoyEnTijuana } from "@/modulos/bolsa-tramos/formato";
import { obtenerSesion } from "@/modulos/panel/sesion";

import type { Resultado } from "./acciones";
import { erroresPorCampo, esquemaComprobante } from "./validacion";

const SIN_PERMISO: Resultado = { ok: false, mensaje: "Solo la Tesorería puede hacer esto. Vuelve a entrar al panel." };
const esId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

async function puedeCobrar() {
  return (await obtenerSesion())?.esTesoreria === true;
}

function refrescar(empresaId?: string) {
  revalidatePath("/panel/tesoreria");
  revalidatePath("/panel/tesoreria/comprobantes");
  if (empresaId) revalidatePath(`/panel/tesoreria/empresa/${empresaId}`);
  revalidatePath("/panel/estado-cuenta");
}

/** La base responde con mensajes en español (P0001) que sí se pueden mostrar. */
function mensajeDe(error: { code?: string; message: string }, porDefecto: string) {
  return error.code === "P0001" ? error.message : porDefecto;
}

// ─── Comprobantes ───────────────────────────────────────────────────────────

export async function validarPago(datos: FormData) {
  const pago = datos.get("pago");
  const empresa = datos.get("empresa");
  if (!(await puedeCobrar()) || !esId(pago)) return;
  const db = await clienteConSesion();
  const { error } = await db.rpc("cobranza_validar_pago", { p_pago: pago });
  if (error) console.error("[tesoreria] validarPago:", error);
  refrescar(esId(empresa) ? empresa : undefined);
}

export async function rechazarPago(datos: FormData) {
  const pago = datos.get("pago");
  const empresa = datos.get("empresa");
  const motivo = String(datos.get("motivo") ?? "").trim().slice(0, 300);
  if (!(await puedeCobrar()) || !esId(pago) || !motivo) return;
  const db = await clienteConSesion();
  const { error } = await db.rpc("cobranza_rechazar_pago", { p_pago: pago, p_motivo: motivo });
  if (error) console.error("[tesoreria] rechazarPago:", error);
  refrescar(esId(empresa) ? empresa : undefined);
}

// ─── Pago manual ────────────────────────────────────────────────────────────

export async function registrarPagoManual(_previo: Resultado | null, datos: FormData): Promise<Resultado> {
  if (!(await puedeCobrar())) return SIN_PERMISO;
  const empresa = datos.get("empresa");
  if (!esId(empresa)) return { ok: false, mensaje: "Elige la empresa.", errores: { empresa: "Elige la empresa." } };

  const revisado = esquemaComprobante.safeParse(Object.fromEntries(datos));
  if (!revisado.success) {
    return { ok: false, mensaje: "Revisa los campos marcados.", errores: erroresPorCampo(revisado.error) };
  }
  if (revisado.data.fecha_pago > hoyEnTijuana()) {
    return { ok: false, mensaje: "La fecha del pago no puede ser futura.", errores: { fecha_pago: "No puede ser futura." } };
  }

  const db = await clienteConSesion();
  const { error } = await db.rpc("cobranza_pago_manual", {
    p_empresa: empresa,
    p_monto: revisado.data.monto,
    p_fecha: revisado.data.fecha_pago,
    p_metodo: revisado.data.metodo,
    p_referencia: revisado.data.referencia,
  });
  if (error) {
    console.error("[tesoreria] registrarPagoManual:", error);
    return { ok: false, mensaje: mensajeDe(error, "No se pudo registrar el pago. Inténtalo de nuevo.") };
  }
  refrescar(empresa);
  return { ok: true, mensaje: "Listo: el pago quedó registrado y aplicado a sus cuotas." };
}

// ─── Cargo manual (adeudos anteriores, correcciones) ───────────────────────

const esquemaCargo = z.object({
  concepto: z.enum(["mensualidad", "inscripcion"], { error: "Elige el concepto." }),
  periodo: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/, "Elige el mes o la fecha."),
  monto: z.coerce.number({ error: "Escribe el monto." }).positive("Escribe el monto.").max(1_000_000, "Revisa el monto."),
  nota: z.string().trim().max(200).optional().transform((v) => v || null),
});

export async function registrarCargoManual(_previo: Resultado | null, datos: FormData): Promise<Resultado> {
  if (!(await puedeCobrar())) return SIN_PERMISO;
  const empresa = datos.get("empresa");
  if (!esId(empresa)) return { ok: false, mensaje: "Elige la empresa." };

  const revisado = esquemaCargo.safeParse(Object.fromEntries(datos));
  if (!revisado.success) {
    return { ok: false, mensaje: "Revisa los campos marcados.", errores: erroresPorCampo(revisado.error) };
  }
  // <input type="month"> manda "AAAA-MM".
  const periodo = revisado.data.periodo.length === 7 ? `${revisado.data.periodo}-01` : revisado.data.periodo;

  const db = await clienteConSesion();
  const { error } = await db.rpc("cobranza_cargo_manual", {
    p_empresa: empresa,
    p_concepto: revisado.data.concepto,
    p_periodo: periodo,
    p_monto: revisado.data.monto,
    p_nota: revisado.data.nota,
  });
  if (error) {
    console.error("[tesoreria] registrarCargoManual:", error);
    return { ok: false, mensaje: mensajeDe(error, "No se pudo registrar el cargo. Inténtalo de nuevo.") };
  }
  refrescar(empresa);
  return { ok: true, mensaje: "Listo: el cargo quedó registrado." };
}

export async function cancelarCargo(datos: FormData) {
  const cargo = datos.get("cargo");
  const empresa = datos.get("empresa");
  const nota = String(datos.get("nota") ?? "").trim().slice(0, 200);
  if (!(await puedeCobrar()) || !esId(cargo) || !nota) return;
  const db = await clienteConSesion();
  const { error } = await db.rpc("cobranza_cancelar_cargo", { p_cargo: cargo, p_nota: nota });
  if (error) console.error("[tesoreria] cancelarCargo:", error);
  refrescar(esId(empresa) ? empresa : undefined);
}
