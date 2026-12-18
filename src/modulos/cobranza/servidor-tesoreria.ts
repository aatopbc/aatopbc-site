import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";

import type { EstadoCuenta, Pago } from "./datos";
import { cargarDatosFiscales, cargarEstadoCuenta, type DatosEstadoCuenta } from "./servidor";

const num = (v: unknown) => Number(v ?? 0);

export interface FilaTablero extends EstadoCuenta {
  slug: string;
  en_revision: number;
  con_datos_fiscales: boolean;
}

/** Todas las empresas con su estado de cuenta (la base solo lo da a consejo y administradores). */
export async function cargarTablero(): Promise<FilaTablero[]> {
  const db = await clienteConSesion();
  const [estados, revision, fiscales] = await Promise.all([
    db.from("v_estado_cuenta").select("*").order("nombre"),
    db.from("pagos").select("empresa_id").eq("estatus", "en_revision"),
    db.from("datos_fiscales").select("empresa_id"),
  ]);
  for (const r of [estados, revision, fiscales]) if (r.error) console.error("[tesoreria] tablero:", r.error);

  const pendientes = new Map<string, number>();
  for (const p of revision.data ?? []) pendientes.set(p.empresa_id, (pendientes.get(p.empresa_id) ?? 0) + 1);
  const conFiscales = new Set((fiscales.data ?? []).map((f) => f.empresa_id as string));

  return (estados.data ?? []).map((e) => ({
    ...(e as FilaTablero),
    saldo: num(e.saldo),
    vencido: num(e.vencido),
    saldo_a_favor: num(e.saldo_a_favor),
    dias_atraso: num(e.dias_atraso),
    en_revision: pendientes.get(e.empresa_id) ?? 0,
    con_datos_fiscales: conFiscales.has(e.empresa_id),
  }));
}

export interface ComprobantePendiente extends Pago {
  empresa_id: string;
  empresa: string;
}

/** Comprobantes que esperan revisión, del más antiguo al más nuevo. */
export async function cargarComprobantesPendientes(): Promise<ComprobantePendiente[]> {
  const db = await clienteConSesion();
  const { data, error } = await db
    .from("pagos")
    .select(
      "id, empresa_id, monto, fecha_pago, metodo, referencia, comprobante_path, estatus, motivo_rechazo, creado_en, empresas ( nombre )",
    )
    .eq("estatus", "en_revision")
    .order("creado_en");
  if (error) console.error("[tesoreria] comprobantes:", error);

  const filas = (data ?? []).map((p) => {
    const { empresas, ...resto } = p as typeof p & { empresas: { nombre: string } | null };
    return { ...(resto as unknown as Pago), empresa_id: p.empresa_id, empresa: empresas?.nombre ?? "—", monto: num(p.monto) };
  });

  const rutas = filas.map((p) => p.comprobante_path).filter((r): r is string => !!r);
  if (!rutas.length) return filas;
  const firmados = await db.storage.from("comprobantes").createSignedUrls(rutas, 3600);
  if (firmados.error) console.error("[tesoreria] enlaces:", firmados.error);
  const url = new Map((firmados.data ?? []).map((d) => [d.path, d.signedUrl]));
  return filas.map((p) => ({ ...p, url: (p.comprobante_path && url.get(p.comprobante_path)) || null }));
}

export interface CobranzaEmpresa {
  empresa: { id: string; nombre: string; slug: string; cobranza_activa: boolean };
  cuenta: DatosEstadoCuenta;
  fiscales: Awaited<ReturnType<typeof cargarDatosFiscales>>;
}

export async function cargarCobranzaEmpresa(id: string): Promise<CobranzaEmpresa | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await clienteConSesion();
  const { data: empresa, error } = await db
    .from("empresas")
    .select("id, nombre, slug, cobranza_activa")
    .eq("id", id)
    .maybeSingle();
  if (error) console.error("[tesoreria] empresa:", error);
  if (!empresa) return null;

  const [cuenta, fiscales] = await Promise.all([cargarEstadoCuenta(id), cargarDatosFiscales(id)]);
  return { empresa, cuenta, fiscales };
}

/** Lista corta de empresas para elegir en un formulario. */
export async function cargarEmpresasCobranza(): Promise<{ id: string; nombre: string }[]> {
  const db = await clienteConSesion();
  const { data, error } = await db.from("empresas").select("id, nombre").order("nombre");
  if (error) console.error("[tesoreria] empresas:", error);
  return data ?? [];
}
