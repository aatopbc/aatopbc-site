// Punto único de lectura de socios, fichas y productos para las páginas.
//
// - Con NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_KEY → lee de Supabase.
// - Sin ellas → usa los archivos .ts (src/modulos/socios, catalogo).
//
// Si Supabase está configurado pero falla, se lanza el error a propósito:
// durante el build, Netlify conserva la versión publicada anterior; en una
// actualización, Next sigue mostrando la página que ya tenía. Nunca se
// regresa en silencio a los archivos, que podrían estar desactualizados.

import { cache } from "react";
import { unstable_cache } from "next/cache";

import { productos } from "@/modulos/catalogo/datos";
import { socios } from "@/modulos/socios/datos";
import { perfilesSocios } from "@/modulos/socios/perfiles";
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

const datosEstaticos: DatosSitio = { socios, perfiles: perfilesSocios, productos };

async function leerDeSupabase(): Promise<DatosSitio> {
  const db = clienteSupabase();
  if (!db) return datosEstaticos;

  const [empresas, contactos, prods] = await Promise.all([
    db.from("empresas").select("*").order("orden"),
    db.from("contactos").select("*").order("orden"),
    db.from("productos").select("*").order("orden"),
  ]);
  const error = empresas.error ?? contactos.error ?? prods.error;
  if (error) throw new Error(`No se pudieron leer los datos de Supabase: ${error.message}`);
  if (!empresas.data?.length) {
    // Base recién creada sin la carga inicial: no publicar un sitio sin socios.
    throw new Error("Supabase no tiene empresas. Corre supabase/seed.sql antes de activar las variables.");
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
export const obtenerDatos = cache(async (): Promise<DatosSitio> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_KEY) {
    return datosEstaticos;
  }
  return leerConCache();
});

/** nombre de empresa → slug de su ficha (para enlazar a /socios/<slug>). */
export function slugsPorNombre(datos: DatosSitio): Record<string, string> {
  return Object.fromEntries(datos.perfiles.map((p) => [p.nombre, p.slug]));
}
