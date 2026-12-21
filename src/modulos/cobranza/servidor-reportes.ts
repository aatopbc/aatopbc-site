import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";

import { ESTATUS, METODOS, type Estatus, type Metodo } from "./datos";
import { concepto } from "./formato";

const num = (v: unknown) => Number(v ?? 0);

// ─── Pagos para el contador (CSV) ──────────────────────────────────────────

export async function filasPagosContador(desde: string, hasta: string): Promise<(string | number)[][]> {
  const db = await clienteConSesion();
  const [pagos, fiscales, facturas] = await Promise.all([
    db
      .from("pagos")
      .select(
        "id, empresa_id, monto, fecha_pago, metodo, referencia, validado_el, empresas ( nombre ), aplicaciones ( monto, cargos ( concepto, periodo ) )",
      )
      .eq("estatus", "validado")
      .gte("fecha_pago", desde)
      .lte("fecha_pago", hasta)
      .order("fecha_pago"),
    db.from("datos_fiscales").select("empresa_id, rfc, razon_social"),
    db.from("facturas").select("pago_id, uuid").eq("estatus", "vigente"),
  ]);
  for (const r of [pagos, fiscales, facturas]) if (r.error) console.error("[reportes] contador:", r.error);

  const fiscalDe = new Map((fiscales.data ?? []).map((f) => [f.empresa_id as string, f]));
  const uuidsDe = new Map<string, string[]>();
  for (const f of facturas.data ?? []) {
    if (!f.pago_id || !f.uuid) continue;
    uuidsDe.set(f.pago_id, [...(uuidsDe.get(f.pago_id) ?? []), f.uuid]);
  }

  type Fila = {
    id: string;
    empresa_id: string;
    monto: number;
    fecha_pago: string;
    metodo: Metodo;
    referencia: string | null;
    validado_el: string | null;
    empresas: { nombre: string } | null;
    aplicaciones: { monto: number; cargos: { concepto: "inscripcion" | "mensualidad"; periodo: string } | null }[];
  };

  return [
    ["fecha_pago", "empresa", "rfc", "razon_social", "monto", "metodo", "referencia", "cuotas_cubiertas", "sin_aplicar", "validado_el", "facturas_uuid"],
    ...((pagos.data ?? []) as unknown as Fila[]).map((p) => {
      const f = fiscalDe.get(p.empresa_id);
      const aplicado = p.aplicaciones.reduce((s, a) => s + num(a.monto), 0);
      return [
        p.fecha_pago,
        p.empresas?.nombre ?? "",
        f?.rfc ?? "",
        f?.razon_social ?? "",
        num(p.monto),
        METODOS[p.metodo] ?? p.metodo,
        p.referencia ?? "",
        p.aplicaciones
          .filter((a) => a.cargos)
          .map((a) => `${concepto(a.cargos!)} (${num(a.monto).toFixed(2)})`)
          .join("; "),
        Math.max(num(p.monto) - aplicado, 0),
        p.validado_el?.slice(0, 10) ?? "",
        (uuidsDe.get(p.id) ?? []).join("; "),
      ];
    }),
  ];
}

// ─── Estado de cuenta por empresa (CSV) ────────────────────────────────────

export async function filasEstadoCuenta(): Promise<(string | number)[][]> {
  const db = await clienteConSesion();
  const { data, error } = await db
    .from("v_estado_cuenta")
    .select("nombre, estatus, saldo, vencido, saldo_a_favor, vencido_desde, dias_atraso")
    .order("nombre");
  if (error) console.error("[reportes] estado de cuenta:", error);
  return [
    ["empresa", "estatus", "saldo_por_pagar", "vencido", "saldo_a_favor", "vencido_desde", "dias_atraso"],
    ...(data ?? []).map((e) => [
      e.nombre,
      ESTATUS[e.estatus as Estatus]?.titulo ?? e.estatus,
      num(e.saldo),
      num(e.vencido),
      num(e.saldo_a_favor),
      e.vencido_desde ?? "",
      num(e.dias_atraso),
    ]),
  ];
}

// ─── Reporte para la asamblea (agregado, sin montos por empresa) ───────────

export interface ReporteAsamblea {
  anio: number;
  cuotasGeneradas: number;
  cobradoDeEsasCuotas: number;
  porCobrar: number;
  ingresosDelAnio: number;
  empresas: number;
  porEstatus: Record<Estatus, number>;
  conVoto: number;
  meses: { mes: string; generado: number; cobrado: number }[];
}

export async function cargarReporteAsamblea(anio: number): Promise<ReporteAsamblea> {
  const db = await clienteConSesion();
  const desde = `${anio}-01-01`;
  const hasta = `${anio}-12-31`;
  const [cargos, pagos, estados] = await Promise.all([
    db.from("v_cargos_saldo").select("periodo, monto, pagado").gte("periodo", desde).lte("periodo", hasta),
    db.from("pagos").select("monto").eq("estatus", "validado").gte("fecha_pago", desde).lte("fecha_pago", hasta),
    db.from("v_estado_cuenta").select("estatus, cobranza_activa"),
  ]);
  for (const r of [cargos, pagos, estados]) if (r.error) console.error("[reportes] asamblea:", r.error);

  const porMes = new Map<string, { generado: number; cobrado: number }>();
  for (const c of cargos.data ?? []) {
    const mes = String(c.periodo).slice(0, 7);
    const m = porMes.get(mes) ?? { generado: 0, cobrado: 0 };
    m.generado += num(c.monto);
    m.cobrado += num(c.pagado);
    porMes.set(mes, m);
  }
  const generadas = [...porMes.values()].reduce((s, m) => s + m.generado, 0);
  const cobrado = [...porMes.values()].reduce((s, m) => s + m.cobrado, 0);

  const porEstatus = { al_corriente: 0, pendiente: 0, adeudo: 0, mora: 0, baja: 0 } as Record<Estatus, number>;
  let conVoto = 0;
  for (const e of estados.data ?? []) {
    porEstatus[e.estatus as Estatus] += 1;
    if (e.cobranza_activa && (e.estatus === "al_corriente" || e.estatus === "pendiente")) conVoto += 1;
  }

  return {
    anio,
    cuotasGeneradas: generadas,
    cobradoDeEsasCuotas: cobrado,
    porCobrar: generadas - cobrado,
    ingresosDelAnio: (pagos.data ?? []).reduce((s, p) => s + num(p.monto), 0),
    empresas: (estados.data ?? []).filter((e) => e.estatus !== "baja").length,
    porEstatus,
    conVoto,
    meses: [...porMes.entries()].sort().map(([mes, m]) => ({ mes, ...m })),
  };
}

// ─── Lista de voto ──────────────────────────────────────────────────────────

export interface FilaVoto {
  nombre: string;
  conVoto: boolean;
  estatus: Estatus;
}

/** Empresas socias (sin bajas) y si tienen derecho a voto. */
export async function cargarListaVoto(): Promise<FilaVoto[]> {
  const db = await clienteConSesion();
  const { data, error } = await db.from("v_estado_cuenta").select("nombre, estatus, cobranza_activa").order("nombre");
  if (error) console.error("[reportes] voto:", error);
  return (data ?? [])
    .filter((e) => e.estatus !== "baja")
    .map((e) => ({
      nombre: e.nombre,
      estatus: e.estatus as Estatus,
      conVoto: e.cobranza_activa && (e.estatus === "al_corriente" || e.estatus === "pendiente"),
    }));
}
