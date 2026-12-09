import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { clienteConSesion } from "@/compartido/supabase/servidor";

export interface EmpresaDelPanel {
  id: string;
  nombre: string;
  slug: string;
}

export interface Sesion {
  userId: string;
  email: string;
  esAdmin: boolean;
  /** Su empresa está habilitada en la Bolsa de Tramos Vacíos. */
  enBolsa: boolean;
  /** La empresa ligada al correo; null para un administrador sin empresa. */
  empresa: EmpresaDelPanel | null;
}

/**
 * Quién está usando el panel. Comprueba la sesión con Supabase (no solo la
 * cookie). Se llama en cada página y en cada acción del panel.
 */
export const obtenerSesion = cache(async (): Promise<Sesion | null> => {
  const db = await clienteConSesion();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;

  const [vinculo, admin, bolsa] = await Promise.all([
    db
      .from("usuarios_empresa")
      .select("empresas ( id, nombre, slug )")
      .eq("user_id", user.id)
      .maybeSingle(),
    db.rpc("soy_admin"),
    // Si la migración de la Bolsa aún no corre en Supabase, da error y queda en false.
    db.rpc("en_la_bolsa"),
  ]);

  const empresa = (vinculo.data?.empresas ?? null) as EmpresaDelPanel | null;
  return {
    userId: user.id,
    email: user.email ?? "",
    esAdmin: admin.data === true,
    enBolsa: bolsa.data === true,
    empresa,
  };
});

/** Igual que obtenerSesion, pero manda a /panel/entrar si no hay sesión. */
export async function requerirSesion(): Promise<Sesion> {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/panel/entrar");
  return sesion;
}
