// Punto único de lectura de socios, fichas y productos para las páginas.
// Todo vive en Supabase (NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_KEY)
// y se edita desde el Panel de Socios.
//
// Si Supabase falla, se lanza el error a propósito: durante el build, Netlify
// conserva la versión publicada anterior; en una actualización, Next sigue
// mostrando la página que ya tenía.

import { cache } from "react";
import { unstable_cache } from "next/cache";

import { clienteSupabase } from "./supabase/cliente";
import {
  filasADatos,
  type DatosSitio,
  type FilaContacto,
  type FilaEmpresa,
  type FilaProducto,
} from "./supabase/mapeo";

export type { DatosSitio };

/** Etiqueta de caché: el panel la invalida con revalidateTag al guardar. */
export const ETIQUETA_DATOS = "datos-socios";

async function leerDeSupabase(): Promise<DatosSitio> {
  const db = clienteSupabase();
  if (!db) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_KEY: copia .env.example a .env.local y llénalo (ver supabase/LEEME.md).",
    );
  }

  const [empresas, contactos, prods] = await Promise.all([
    db.from("empresas").select("*").order("orden"),
    db.from("contactos").select("*").order("orden"),
    db.from("productos").select("*").order("orden"),
  ]);
  const error = empresas.error ?? contactos.error ?? prods.error;
  if (error) throw new Error(`No se pudieron leer los datos de Supabase: ${error.message}`);
  if (!empresas.data?.length) {
    // Base vacía: no publicar un sitio sin socios.
    throw new Error("Supabase no tiene empresas. Revisa la base antes de publicar.");
  }

  return filasADatos(
    empresas.data as FilaEmpresa[],
    contactos.data as FilaContacto[],
    prods.data as FilaProducto[],
  );
}

const leerConCache = unstable_cache(leerDeSupabase, ["datos-socios-v1"], {
  tags: [ETIQUETA_DATOS],
  // Red de seguridad: aunque nadie guarde desde el panel, se refresca cada hora.
  revalidate: 3600,
});

/** Socios, fichas y productos. Se lee una sola vez por render. */
export const obtenerDatos = cache(async (): Promise<DatosSitio> => leerConCache());

/** nombre de empresa → slug de su ficha (para enlazar a /socios/<slug>). */
export function slugsPorNombre(datos: DatosSitio): Record<string, string> {
  return Object.fromEntries(datos.perfiles.map((p) => [p.nombre, p.slug]));
}
