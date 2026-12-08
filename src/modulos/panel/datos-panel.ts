import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import type { FilaContacto, FilaEmpresa, FilaProducto } from "@/compartido/supabase/mapeo";

/** Productos activos de la empresa, en el orden en que se muestran. */
export async function cargarProductos(empresaId: string): Promise<FilaProducto[]> {
  const db = await clienteConSesion();
  const { data, error } = await db
    .from("productos")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("activo", true)
    .order("orden");
  if (error) throw new Error(error.message);
  return (data ?? []) as FilaProducto[];
}

/**
 * Un producto de la empresa. Se filtra por empresa a propósito: los productos
 * activos de todas las empresas son públicos, pero aquí solo se edita lo propio.
 */
export async function cargarProducto(empresaId: string, id: string): Promise<FilaProducto | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await clienteConSesion();
  const { data, error } = await db
    .from("productos")
    .select("*")
    .eq("id", id)
    .eq("empresa_id", empresaId)
    .eq("activo", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as FilaProducto | null) ?? null;
}

export interface EmpresaEditable {
  empresa: FilaEmpresa;
  equipo: FilaContacto[];
  canales: FilaContacto[];
}

/**
 * Lo que la empresa puede editar, leído con SU sesión: las reglas de la base
 * impiden leer contactos de otra empresa aunque se cambie el id.
 */
export async function cargarEmpresaEditable(empresaId: string): Promise<EmpresaEditable | null> {
  const db = await clienteConSesion();
  const [empresa, contactos] = await Promise.all([
    db.from("empresas").select("*").eq("id", empresaId).maybeSingle(),
    db.from("contactos").select("*").eq("empresa_id", empresaId).eq("activo", true).order("orden"),
  ]);
  if (empresa.error) throw new Error(empresa.error.message);
  if (contactos.error) throw new Error(contactos.error.message);
  if (!empresa.data) return null;

  const filas = (contactos.data ?? []) as FilaContacto[];
  return {
    empresa: empresa.data as FilaEmpresa,
    equipo: filas.filter((c) => c.tipo === "persona"),
    canales: filas.filter((c) => c.tipo === "canal"),
  };
}
