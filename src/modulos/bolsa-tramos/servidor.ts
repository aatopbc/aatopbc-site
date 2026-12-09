import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import type { Sesion } from "@/modulos/panel/sesion";

import type { EmpresaBolsa, Tramo, Zona } from "./datos";
import { hoyEnTijuana, normalizarWhatsapp } from "./formato";

export interface FilaTramo {
  id: string;
  empresa_id: string;
  tipo: Tramo["tipo"];
  origen: string;
  destino: string;
  fecha: string;
  hora: string | null;
  hora_hasta: string | null;
  unidad: Tramo["unidad"];
  capacidad: number;
  precio: number | null;
  negociable: boolean;
  whatsapp: string;
  notas: string;
  estatus: Tramo["estatus"];
  creado_en: string;
  empresas: { nombre: string } | null;
}

export const COLUMNAS_TRAMO = "*, empresas ( nombre )";

export function filaATramo(f: FilaTramo): Tramo {
  return {
    id: f.id,
    empresaId: f.empresa_id,
    empresa: f.empresas?.nombre ?? "Empresa socia",
    tipo: f.tipo,
    origen: f.origen,
    destino: f.destino,
    fecha: f.fecha,
    hora: f.hora ? f.hora.slice(0, 5) : null,
    horaHasta: f.hora_hasta ? f.hora_hasta.slice(0, 5) : null,
    unidad: f.unidad,
    capacidad: f.capacidad,
    precio: f.precio,
    negociable: f.negociable,
    whatsapp: f.whatsapp,
    notas: f.notas,
    estatus: f.estatus,
    creadoEn: f.creado_en,
  };
}

export interface DatosBolsa {
  hoy: string;
  tramos: Tramo[];
  zonas: Zona[];
  /** WhatsApp del directorio para precargar el formulario. */
  whatsappEmpresa: string;
  /** Solo para la AATOPBC. */
  empresas: EmpresaBolsa[];
}

/**
 * Todo lo que muestra /panel/tramos, leído con la sesión del usuario: las
 * reglas de la base deciden qué puede ver cada quien.
 */
export async function cargarBolsa(sesion: Sesion, verVencidos: boolean): Promise<DatosBolsa> {
  const db = await clienteConSesion();
  const hoy = hoyEnTijuana();

  let consulta = db.from("tramos").select(COLUMNAS_TRAMO).order("fecha").order("hora", { nullsFirst: false });
  if (!verVencidos) consulta = consulta.gte("fecha", hoy);

  const [tramos, zonas, empresa, empresas, participantes] = await Promise.all([
    consulta,
    db.from("zonas").select("region, nombre").order("orden"),
    sesion.empresa
      ? db.from("empresas").select("whatsapp").eq("id", sesion.empresa.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    sesion.esAdmin
      ? db.from("empresas").select("id, nombre").eq("activo", true).order("nombre")
      : Promise.resolve({ data: [], error: null }),
    sesion.esAdmin
      ? db.from("bolsa_participantes").select("empresa_id")
      : Promise.resolve({ data: [], error: null }),
  ]);

  for (const r of [tramos, zonas, empresa, empresas, participantes]) {
    if (r.error) throw new Error(r.error.message);
  }

  const habilitadas = new Set((participantes.data ?? []).map((p: { empresa_id: string }) => p.empresa_id));

  return {
    hoy,
    tramos: ((tramos.data ?? []) as FilaTramo[]).map(filaATramo),
    zonas: (zonas.data ?? []) as Zona[],
    whatsappEmpresa: normalizarWhatsapp((empresa.data as { whatsapp: string } | null)?.whatsapp) ?? "",
    empresas: ((empresas.data ?? []) as { id: string; nombre: string }[]).map((e) => ({
      ...e,
      habilitada: habilitadas.has(e.id),
    })),
  };
}
