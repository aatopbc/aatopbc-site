import "server-only";

import { unstable_cache } from "next/cache";

import { clienteSupabase } from "@/compartido/supabase/cliente";

import type { TipoUnidad } from "./datos";

/** Etiqueta de caché: el panel la invalida al guardar o quitar unidades. */
export const ETIQUETA_FLOTILLA = "flotilla-publica";

/** Sumas de todas las empresas juntas. */
export interface TotalesFlotilla {
  unidades: number;
  asientos: number;
  cruzan: number;
  tipos: Partial<Record<TipoUnidad, number>>;
}

const leer = unstable_cache(
  async (): Promise<TotalesFlotilla | null> => {
    const db = clienteSupabase();
    if (!db) return null;
    const { data, error } = await db.rpc("flotilla_publica");
    if (error) throw new Error(error.message);
    return (data as TotalesFlotilla | null) ?? null;
  },
  ["flotilla-publica-v1"],
  { tags: [ETIQUETA_FLOTILLA], revalidate: 3600 },
);

/**
 * Totales para el sitio público, o null si todavía hay menos de 5 empresas con
 * unidades (lo decide la base). Es una sección adicional: si falla, la página
 * se publica sin ella.
 */
export async function obtenerTotalesFlotilla(): Promise<TotalesFlotilla | null> {
  try {
    return await leer();
  } catch (error) {
    console.error("[flotilla] totales públicos:", error);
    return null;
  }
}
