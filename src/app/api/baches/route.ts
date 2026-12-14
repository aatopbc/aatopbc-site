// Baches activos para el mapa público. Sale de la vista `baches_publicos`
// con la llave pública: la base solo deja ver posición, confirmaciones y
// fechas, nunca quién reportó.

import { clienteSupabase } from "@/compartido/supabase/cliente";
import type { BachePublico } from "@/modulos/baches/datos";
import { faltaConfiguracion, json } from "@/modulos/baches/servidor";

export async function GET() {
  const db = clienteSupabase();
  if (!db) return faltaConfiguracion();

  const { data, error } = await db
    .from("baches_publicos")
    .select("id, lat, lng, confirmaciones, primer_reporte_en, ultimo_reporte_en")
    .order("ultimo_reporte_en", { ascending: false })
    .limit(5000);
  if (error) {
    console.error("baches:", error.message);
    return json({ error: "No se pudieron leer los baches." }, 500);
  }
  return json({ baches: (data ?? []) as BachePublico[] });
}
