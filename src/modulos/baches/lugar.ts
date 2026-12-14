// Carretera y municipio de cada bache, para el oficio mensual. Se le pregunta
// a OpenStreetMap (Nominatim, gratis) una sola vez por bache con solo sus
// coordenadas, y se guarda en `baches` (migración 20261216000000_baches_lugar).
//
// Reglas de uso de Nominatim: máximo 1 consulta por segundo y un User-Agent
// que identifique al sitio. https://operations.osmfoundation.org/policies/nominatim/

import type { SupabaseClient } from "@supabase/supabase-js";

export interface LugarBache {
  /** Nombre de la calle o carretera ("Boulevard Lázaro Cárdenas"). */
  via: string | null;
  /** Clave de la carretera, si tiene ("MEX 2"). */
  clave: string | null;
  localidad: string | null;
  municipio: string | null;
}

/** Espera entre consultas para respetar el límite de Nominatim. */
export const ESPERA_ENTRE_CONSULTAS_MS = 1100;

const URL_NOMINATIM = "https://nominatim.openstreetmap.org/reverse";
const AGENTE = "AATOPBC-MapaDeBaches/1.0 (+https://aatopbc.com/baches)";

const texto = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/\s+/g, " ");
  return t ? t.slice(0, max) : null;
};

/** Lee la respuesta de Nominatim (format=jsonv2, namedetails, addressdetails). */
export function leerLugar(respuesta: unknown): LugarBache {
  const r = (respuesta ?? {}) as {
    category?: string;
    name?: unknown;
    namedetails?: { ref?: unknown; name?: unknown };
    address?: Record<string, unknown>;
  };
  const a = r.address ?? {};
  // Si lo más cercano no es una vía (un comercio, un parque), queda la calle de la dirección.
  const esVia = r.category === "highway";
  const via = texto(esVia ? (r.namedetails?.name ?? r.name) : undefined, 200) ?? texto(a.road, 200);
  const clave = esVia ? texto(r.namedetails?.ref, 40) : null;
  // En México el municipio llega como "county": "Municipio de Ensenada".
  const municipio = texto(
    typeof a.county === "string" ? a.county.replace(/^municipio( de)?\s+/i, "") : (a.municipality ?? a.city),
    120,
  );
  const localidad = texto(a.city ?? a.town ?? a.village ?? a.hamlet ?? a.suburb, 120);
  return { via, clave, localidad, municipio };
}

/** "Federal 2 · Boulevard Lázaro Cárdenas", "Calle Olivos Norte", "". */
export function textoCarretera(l: Pick<LugarBache, "via" | "clave">): string {
  const clave = l.clave?.replace(/^MEX\s*/i, "Federal ").replace(/^BC\s*/i, "Estatal ");
  return [clave, l.via].filter(Boolean).join(" · ");
}

/** null si no se pudo consultar (sin red, Nominatim ocupado): se reintenta después. */
export async function consultarLugar(lat: number, lng: number): Promise<LugarBache | null> {
  const url = new URL(URL_NOMINATIM);
  url.search = new URLSearchParams({
    format: "jsonv2",
    lat: String(lat),
    lon: String(lng),
    zoom: "17",
    layer: "address",
    namedetails: "1",
    addressdetails: "1",
    "accept-language": "es",
  }).toString();
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": AGENTE, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!r.ok) return null;
    return leerLugar(await r.json());
  } catch {
    return null;
  }
}

/**
 * Consulta y guarda el lugar de un bache. Aunque OpenStreetMap no sepa nada
 * (un camino sin nombre), se marca `lugar_en` para no preguntar otra vez.
 * Devuelve false si no se pudo consultar.
 */
export async function completarLugar(db: SupabaseClient, id: string, lat: number, lng: number): Promise<boolean> {
  const lugar = await consultarLugar(lat, lng);
  if (!lugar) return false;
  const { error } = await db
    .from("baches")
    .update({ ...lugar, lugar_en: new Date().toISOString() })
    .eq("id", id);
  if (error) {
    console.error("baches/lugar:", error.message);
    return false;
  }
  return true;
}
