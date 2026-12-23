import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";

import { LISTA_PLACAS, LISTA_TIPOS, type TipoUnidad, type Unidad } from "./datos";

interface FilaUnidad {
  id: string;
  empresa_id: string;
  tipo: TipoUnidad;
  otro_tipo: string;
  capacidad: number;
  placas_americanas: boolean;
  placas_estatales: boolean;
  placas_federales: boolean;
  cruza: boolean;
}

const COLUMNAS =
  "id, empresa_id, tipo, otro_tipo, capacidad, placas_americanas, placas_estatales, placas_federales, cruza";

const aUnidad = (f: FilaUnidad): Unidad => ({
  id: f.id,
  tipo: f.tipo,
  otroTipo: f.otro_tipo,
  capacidad: f.capacidad,
  placas: LISTA_PLACAS.filter((p) => f[`placas_${p}`]),
  cruza: f.cruza,
});

const ordenTipo = (a: { tipo: TipoUnidad }, b: { tipo: TipoUnidad }) =>
  LISTA_TIPOS.indexOf(a.tipo) - LISTA_TIPOS.indexOf(b.tipo);

/** Supabase entrega hasta 1000 filas por consulta: se leen por partes. */
const POR_CONSULTA = 1000;

async function leerUnidades(empresaId?: string): Promise<FilaUnidad[]> {
  const db = await clienteConSesion();
  const filas: FilaUnidad[] = [];
  for (;;) {
    let consulta = db.from("flotilla").select(COLUMNAS).eq("activo", true);
    if (empresaId) consulta = consulta.eq("empresa_id", empresaId);
    const { data, error } = await consulta
      .order("capacidad")
      .order("creado_en")
      .order("id")
      .range(filas.length, filas.length + POR_CONSULTA - 1);
    if (error) throw new Error(`Flotilla: ${error.message}`);
    filas.push(...(data as FilaUnidad[]));
    if (data.length < POR_CONSULTA) return filas.sort(ordenTipo);
  }
}

/** Unidades de una empresa, de la más chica a la más grande. */
export async function cargarFlotilla(empresaId: string): Promise<Unidad[]> {
  return (await leerUnidades(empresaId)).map(aUnidad);
}

export interface FlotillaEmpresa {
  id: string;
  nombre: string;
  unidades: Unidad[];
}

/**
 * Censo completo: todas las empresas visibles en el sitio, con o sin unidades.
 * La base solo entrega las unidades de todas a un administrador.
 */
export async function cargarCenso(): Promise<FlotillaEmpresa[]> {
  const db = await clienteConSesion();
  const [empresas, filas] = await Promise.all([
    db.from("empresas").select("id, nombre").eq("activo", true),
    leerUnidades(),
  ]);
  if (empresas.error) throw new Error(`Flotilla: ${empresas.error.message}`);
  return (empresas.data as { id: string; nombre: string }[])
    .map((e) => ({ ...e, unidades: filas.filter((f) => f.empresa_id === e.id).map(aUnidad) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
