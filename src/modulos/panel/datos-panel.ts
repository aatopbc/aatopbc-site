import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import type { FilaContacto, FilaEmpresa } from "@/compartido/supabase/mapeo";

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
