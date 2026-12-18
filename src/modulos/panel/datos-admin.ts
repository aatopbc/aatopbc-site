import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";

// Lecturas de /panel/admin. Las funciones de la base revisan que quien
// pregunta sea administrador (soy_admin); aquí no se confía en la página.

export interface EmpresaAdmin {
  id: string;
  nombre: string;
  slug: string;
  ciudad: string;
  activo: boolean;
  orden: number;
  actualizado_en: string;
  /** Correo titular con el que entra al panel (null si no tiene). */
  acceso: string | null;
  ultimoIngreso: string | null;
  /** Hasta 3 correos extra: todo el panel menos la cobranza. */
  colaboradores: { email: string; ultimoIngreso: string | null }[];
  productos: number;
}

export interface AccesoAdmin {
  email: string;
  empresa_id: string | null;
  es_admin: boolean;
  colaborador: boolean;
  ultimo_ingreso: string | null;
}

export interface CambioHistorial {
  id: number;
  creado_en: string;
  empresa_id: string | null;
  empresa: string | null;
  tabla: "empresas" | "contactos" | "productos";
  registro: string | null;
  accion: "crear" | "editar" | "eliminar";
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown> | null;
  quien: string | null;
}

export async function cargarAccesos(): Promise<AccesoAdmin[]> {
  const db = await clienteConSesion();
  const { data, error } = await db.rpc("accesos_admin");
  if (error) throw new Error(error.message);
  return (data ?? []) as AccesoAdmin[];
}

/** Todas las empresas (también las ocultas), con su acceso y cuántos productos tienen. */
export async function cargarEmpresasAdmin(): Promise<EmpresaAdmin[]> {
  const db = await clienteConSesion();
  const [empresas, productos, accesos] = await Promise.all([
    db.from("empresas").select("id, nombre, slug, ciudad, activo, orden, actualizado_en").order("orden"),
    db.from("productos").select("empresa_id").eq("activo", true),
    cargarAccesos(),
  ]);
  if (empresas.error) throw new Error(empresas.error.message);
  if (productos.error) throw new Error(productos.error.message);

  const cuenta = new Map<string, number>();
  for (const p of productos.data ?? []) cuenta.set(p.empresa_id, (cuenta.get(p.empresa_id) ?? 0) + 1);
  const accesoDe = new Map(accesos.filter((a) => a.empresa_id && !a.colaborador).map((a) => [a.empresa_id!, a]));
  const colaboradoresDe = new Map<string, EmpresaAdmin["colaboradores"]>();
  for (const a of accesos) {
    if (!a.empresa_id || !a.colaborador) continue;
    const lista = colaboradoresDe.get(a.empresa_id) ?? [];
    lista.push({ email: a.email, ultimoIngreso: a.ultimo_ingreso });
    colaboradoresDe.set(a.empresa_id, lista);
  }

  return (empresas.data ?? []).map((e) => ({
    ...(e as Omit<EmpresaAdmin, "acceso" | "ultimoIngreso" | "colaboradores" | "productos">),
    acceso: accesoDe.get(e.id)?.email ?? null,
    ultimoIngreso: accesoDe.get(e.id)?.ultimo_ingreso ?? null,
    colaboradores: colaboradoresDe.get(e.id) ?? [],
    productos: cuenta.get(e.id) ?? 0,
  }));
}

export async function cargarEmpresaAdmin(id: string): Promise<EmpresaAdmin | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await cargarEmpresasAdmin()).find((e) => e.id === id) ?? null;
}

/** Últimos cambios, de todas las empresas o de una. */
export async function cargarHistorial(empresaId?: string, limite = 100): Promise<CambioHistorial[]> {
  const db = await clienteConSesion();
  const { data, error } = await db.rpc("historial_admin", {
    p_empresa: empresaId ?? null,
    p_limite: limite,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as CambioHistorial[];
}
