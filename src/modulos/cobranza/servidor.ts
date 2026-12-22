import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";

import type { Ajustes, Cargo, CuentaBancaria, DatosFiscales, Documento, EstadoCuenta, Pago } from "./datos";

const num = (v: unknown) => Number(v ?? 0);

export interface DatosEstadoCuenta {
  ajustes: Ajustes | null;
  estado: EstadoCuenta | null;
  cargos: Cargo[];
  pagos: Pago[];
  /** null si aún no se captura en Supabase. */
  cuenta: CuentaBancaria | null;
}

/** Estado de cuenta de una empresa. La base solo devuelve lo que la sesión puede ver. */
export async function cargarEstadoCuenta(empresaId: string): Promise<DatosEstadoCuenta> {
  const db = await clienteConSesion();
  const [ajustes, estado, cargos, pagos, cuenta] = await Promise.all([
    db.from("cobranza_ajustes").select("cuota_mensual, inscripcion, dia_vencimiento, dias_mora, inicio").maybeSingle(),
    db.from("v_estado_cuenta").select("*").eq("empresa_id", empresaId).maybeSingle(),
    db
      .from("v_cargos_saldo")
      .select("id, concepto, periodo, monto, pagado, pendiente, vence_el, nota")
      .eq("empresa_id", empresaId)
      .order("vence_el", { ascending: false }),
    db
      .from("pagos")
      .select("id, monto, fecha_pago, metodo, referencia, comprobante_path, estatus, motivo_rechazo, creado_en")
      .eq("empresa_id", empresaId)
      .order("fecha_pago", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(100),
    db.from("cobranza_cuenta").select("banco, titular, cuenta, clabe, rfc").maybeSingle(),
  ]);
  for (const r of [ajustes, estado, cargos, pagos, cuenta]) if (r.error) console.error("[cobranza] estado de cuenta:", r.error);

  const e = estado.data;
  return {
    ajustes: ajustes.data
      ? {
          ...ajustes.data,
          cuota_mensual: num(ajustes.data.cuota_mensual),
          inscripcion: num(ajustes.data.inscripcion),
        }
      : null,
    estado: e
      ? {
          ...(e as EstadoCuenta),
          saldo: num(e.saldo),
          vencido: num(e.vencido),
          saldo_a_favor: num(e.saldo_a_favor),
          dias_atraso: num(e.dias_atraso),
        }
      : null,
    cargos: (cargos.data ?? []).map((c) => ({
      ...(c as Cargo),
      monto: num(c.monto),
      pagado: num(c.pagado),
      pendiente: num(c.pendiente),
    })),
    pagos: await conEnlaces((pagos.data ?? []).map((p) => ({ ...(p as Pago), monto: num(p.monto) }))),
    cuenta: (cuenta.data as CuentaBancaria | null) ?? null,
  };
}

/** Enlace temporal a cada comprobante. */
async function conEnlaces(pagos: Pago[]): Promise<Pago[]> {
  const rutas = pagos.map((p) => p.comprobante_path).filter((r): r is string => !!r);
  if (!rutas.length) return pagos;
  const db = await clienteConSesion();
  const { data, error } = await db.storage.from("comprobantes").createSignedUrls(rutas, 3600);
  if (error) console.error("[cobranza] enlaces de comprobantes:", error);
  const url = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return pagos.map((p) => ({ ...p, url: (p.comprobante_path && url.get(p.comprobante_path)) || null }));
}

/** Enlace temporal (1 hora) a un archivo privado de Storage. */
export async function enlaceFirmado(bucket: string, ruta: string): Promise<string | null> {
  const db = await clienteConSesion();
  const { data, error } = await db.storage.from(bucket).createSignedUrl(ruta, 3600);
  if (error) return null;
  return data.signedUrl;
}

export async function cargarDatosFiscales(empresaId: string): Promise<DatosFiscales | null> {
  const db = await clienteConSesion();
  const { data, error } = await db
    .from("datos_fiscales")
    .select("rfc, razon_social, regimen, cp, uso_cfdi, email_facturas")
    .eq("empresa_id", empresaId)
    .maybeSingle();
  if (error) console.error("[cobranza] datos fiscales:", error);
  return (data as DatosFiscales | null) ?? null;
}

/** Documentos vigentes, con su enlace y si la empresa ya los aceptó. */
export async function cargarDocumentos(empresaId: string): Promise<Documento[]> {
  const db = await clienteConSesion();
  const [docs, aceptados] = await Promise.all([
    db
      .from("documentos")
      .select("id, slug, titulo, version, archivo_path, requiere_aceptacion")
      .eq("activo", true)
      .order("orden"),
    db.from("aceptaciones").select("documento_id, aceptado_el").eq("empresa_id", empresaId),
  ]);
  if (docs.error) console.error("[cobranza] documentos:", docs.error);
  if (aceptados.error) console.error("[cobranza] aceptaciones:", aceptados.error);

  const fechaDe = new Map((aceptados.data ?? []).map((a) => [a.documento_id as string, a.aceptado_el as string]));
  return Promise.all(
    (docs.data ?? []).map(async (d) => ({
      ...(d as Omit<Documento, "url" | "aceptado_el">),
      url: await enlaceFirmado("documentos", d.archivo_path),
      aceptado_el: fechaDe.get(d.id) ?? null,
    })),
  );
}
