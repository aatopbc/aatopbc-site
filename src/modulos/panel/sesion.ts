import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { clienteConSesion } from "@/compartido/supabase/servidor";

/** Cookie con la empresa que la AATOPBC está editando (solo cuenta para administradores). */
export const COOKIE_EMPRESA = "panel_empresa";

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
  /**
   * La empresa del panel captura en el Observatorio Turístico. Para un
   * administrador que edita una empresa: si esa empresa está habilitada.
   */
  enObservatorio: boolean;
  /**
   * La empresa ligada al correo. Para un administrador: la que eligió editar
   * en /panel/admin, o null si no eligió ninguna.
   */
  empresa: EmpresaDelPanel | null;
  /** Un administrador está editando una empresa desde /panel/admin. */
  comoAdmin: boolean;
  /** Rol en el Consejo (tabla accesos): tesoreria, presidencia o secretaria. */
  rolConsejo: "tesoreria" | "presidencia" | "secretaria" | null;
  /** Lleva la cobranza: tesorería o administrador. */
  esTesoreria: boolean;
  /** Cualquier rol del Consejo o administrador: consulta reportes y lista de voto. */
  esConsejo: boolean;
  /**
   * Entra como colaborador de su empresa: todo el panel menos la cobranza
   * (estado de cuenta, datos fiscales y aceptar documentos).
   */
  esColaborador: boolean;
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

  const [vinculo, admin, bolsa, observatorio, rol, colaborador] = await Promise.all([
    db
      .from("usuarios_empresa")
      .select("empresas ( id, nombre, slug )")
      .eq("user_id", user.id)
      .maybeSingle(),
    db.rpc("soy_admin"),
    // Si la migración de la Bolsa aún no corre en Supabase, da error y queda en false.
    db.rpc("en_la_bolsa"),
    // Igual con el Observatorio.
    db.rpc("en_observatorio"),
    // Rol del Consejo (supabase/migrations/20261218000000_cobranza.sql).
    db.rpc("mi_rol_consejo"),
    // Colaborador de una empresa (supabase/migrations/20261219000000_colaboradores.sql).
    db.rpc("soy_colaborador"),
  ]);

  const esAdmin = admin.data === true;
  const rolConsejo = (typeof rol.data === "string" ? rol.data : null) as Sesion["rolConsejo"];
  let empresa = (vinculo.data?.empresas ?? null) as EmpresaDelPanel | null;
  let comoAdmin = false;
  let enObservatorio = observatorio.data === true;

  // La cookie solo vale para administradores; la base además rechaza
  // cualquier cambio de quien no lo sea.
  if (esAdmin) {
    const elegida = (await cookies()).get(COOKIE_EMPRESA)?.value;
    if (elegida && /^[0-9a-f-]{36}$/i.test(elegida)) {
      const { data } = await db.from("empresas").select("id, nombre, slug").eq("id", elegida).maybeSingle();
      if (data) {
        empresa = data as EmpresaDelPanel;
        comoAdmin = true;
        // El administrador captura en el Observatorio por la empresa elegida.
        const { data: obs } = await db
          .from("obs_empresas")
          .select("habilitada")
          .eq("empresa_id", elegida)
          .maybeSingle();
        enObservatorio = obs?.habilitada === true;
      }
    }
  }

  return {
    userId: user.id,
    email: user.email ?? "",
    esAdmin,
    // La Bolsa es de la empresa del correo, no de la que se está administrando.
    enBolsa: bolsa.data === true && !comoAdmin,
    enObservatorio,
    empresa,
    comoAdmin,
    rolConsejo,
    esTesoreria: esAdmin || rolConsejo === "tesoreria",
    esConsejo: esAdmin || rolConsejo !== null,
    esColaborador: colaborador.data === true && !comoAdmin,
  };
});

/** Igual que obtenerSesion, pero manda a /panel/entrar si no hay sesión. */
export async function requerirSesion(): Promise<Sesion> {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/panel/entrar");
  return sesion;
}

/** Tesorería o administradores: a cualquier otro lo manda al inicio del panel. */
export async function requerirTesoreria(): Promise<Sesion> {
  const sesion = await requerirSesion();
  if (!sesion.esTesoreria) redirect("/panel");
  return sesion;
}

/** Consejo (tesorería, presidencia, secretaría) o administradores. */
export async function requerirConsejo(): Promise<Sesion> {
  const sesion = await requerirSesion();
  if (!sesion.esConsejo) redirect("/panel");
  return sesion;
}

/** Titular de la empresa (no colaborador): al colaborador lo manda al inicio del panel. */
export async function requerirTitular(): Promise<Sesion> {
  const sesion = await requerirSesion();
  if (sesion.esColaborador) redirect("/panel");
  return sesion;
}

/** Solo administradores: a cualquier otro lo manda al inicio del panel. */
export async function requerirAdmin(): Promise<Sesion> {
  const sesion = await requerirSesion();
  if (!sesion.esAdmin) redirect("/panel");
  return sesion;
}
