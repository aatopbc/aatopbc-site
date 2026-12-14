import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";

// Lecturas de /panel/baches con la sesión del panel. La base solo entrega
// operadores, reportes y baches eliminados a un administrador (soy_admin()),
// y nunca el hash del PIN.

export interface OperadorAdmin {
  id: string;
  nombre: string;
  empresa: string;
  whatsapp: string;
  estado: "pendiente" | "activo" | "baja" | "rechazado";
  creado_en: string;
  aprobado_en: string | null;
}

export interface BacheAdmin {
  id: string;
  lat: number;
  lng: number;
  confirmaciones: number;
  estado: "activo" | "eliminado" | "reparado";
  primer_reporte_en: string;
  ultimo_reporte_en: string;
  eliminado_en: string | null;
  /** Solo con la migración 20261216000000_baches_lugar (oficio). */
  via?: string | null;
  clave?: string | null;
  localidad?: string | null;
  municipio?: string | null;
  lugar_en?: string | null;
  /** Solo con la migración de reparados (20261215000000). */
  reparado_en?: string | null;
  votos_reparado?: number;
}

export interface DatosAdminBaches {
  solicitudes: OperadorAdmin[];
  operadores: OperadorAdmin[];
  /** Bajas y rechazados, solo para contarlos. */
  inactivos: { baja: number; rechazado: number };
  baches: BacheAdmin[];
  eliminados: number;
  reparados: number;
  /**
   * Baches (activos o reparados) sin carretera ni municipio todavía; null si
   * la migración del lugar aún no corre en Supabase.
   */
  sinLugar: number | null;
  /**
   * Opción de baches reparados: null si su migración aún no corre en
   * Supabase; si no, si está encendida.
   */
  reparadosActivo: boolean | null;
  /** Reportes por operador (id → total), para la pestaña Operadores. */
  reportesPorOperador: Record<string, number>;
}

/** null si la migración del Mapa de Baches aún no corre en Supabase. */
export async function cargarAdminBaches(): Promise<DatosAdminBaches | null> {
  const db = await clienteConSesion();
  // Sin la migración de reparados la función no existe.
  const ajuste = await db.rpc("baches_reparados_activo");
  const reparadosActivo = ajuste.error ? null : ajuste.data === true;

  const [ops, baches, reportes] = await Promise.all([
    db
      .from("bache_operadores")
      .select("id, nombre, empresa, whatsapp, estado, creado_en, aprobado_en")
      .order("creado_en", { ascending: true }),
    db
      .from("baches")
      // "*": trae las columnas de las migraciones que ya corrieron (reparados, lugar).
      .select("*")
      .order("ultimo_reporte_en", { ascending: false })
      .limit(5000),
    db.from("bache_reportes").select("operador_id").limit(100000),
  ]);
  const error = ops.error ?? baches.error ?? reportes.error;
  if (error) {
    if (/bache|schema cache/i.test(error.message)) return null;
    throw new Error(`No se pudieron leer los datos del Mapa de Baches: ${error.message}`);
  }

  const operadores = (ops.data ?? []) as OperadorAdmin[];
  const todos = (baches.data ?? []) as unknown as BacheAdmin[];
  const reportesPorOperador: Record<string, number> = {};
  for (const r of reportes.data ?? []) {
    reportesPorOperador[r.operador_id] = (reportesPorOperador[r.operador_id] ?? 0) + 1;
  }

  return {
    solicitudes: operadores.filter((o) => o.estado === "pendiente"),
    operadores: operadores
      .filter((o) => o.estado === "activo")
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    inactivos: {
      baja: operadores.filter((o) => o.estado === "baja").length,
      rechazado: operadores.filter((o) => o.estado === "rechazado").length,
    },
    baches: todos.filter((b) => b.estado === "activo"),
    eliminados: todos.filter((b) => b.estado === "eliminado").length,
    reparados: todos.filter((b) => b.estado === "reparado").length,
    reparadosActivo,
    sinLugar:
      todos.length && !("lugar_en" in todos[0])
        ? null
        : todos.filter((b) => b.estado !== "eliminado" && !b.lugar_en).length,
    reportesPorOperador,
  };
}

/** Todos los baches (también eliminados y reparados) para el CSV. */
export async function cargarBachesCsv(): Promise<BacheAdmin[]> {
  const db = await clienteConSesion();
  const { data, error } = await db
    .from("baches")
    // "*": con o sin la migración de reparados (reparado_en, votos_reparado).
    .select("*")
    .order("primer_reporte_en", { ascending: true });
  if (error) throw new Error(`No se pudieron leer los baches: ${error.message}`);
  return (data ?? []) as BacheAdmin[];
}

export interface OficioGuardado {
  dependencia: string;
  titular: string;
  cargo: string;
  texto: string;
}

/** Destinatario y texto del oficio; null si su migración aún no corre. */
export async function cargarOficioGuardado(): Promise<OficioGuardado | null> {
  const db = await clienteConSesion();
  const { data, error } = await db.from("baches_oficio").select("dependencia, titular, cargo, texto").maybeSingle();
  if (error) {
    if (/baches_oficio|schema cache/i.test(error.message)) return null;
    throw new Error(`No se pudo leer el oficio: ${error.message}`);
  }
  return data as OficioGuardado | null;
}
