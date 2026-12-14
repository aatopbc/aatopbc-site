// Baches activos para el mapa público. Sale de la vista `baches_publicos`
// con la llave pública: la base solo deja ver posición, confirmaciones y
// fechas, nunca quién reportó. También dice si la opción de "reparados"
// está encendida (baches_ajustes).

import { clienteSupabase } from "@/compartido/supabase/cliente";
import type { BachePublico } from "@/modulos/baches/datos";
import { faltaConfiguracion, json } from "@/modulos/baches/servidor";

export async function GET() {
  const db = clienteSupabase();
  if (!db) return faltaConfiguracion();

  const [baches, ajustes] = await Promise.all([
    // "*": si la migración de reparados aún no corre, la vista no tiene votos_reparado.
    db.from("baches_publicos").select("*").order("ultimo_reporte_en", { ascending: false }).limit(5000),
    db.rpc("baches_reparados_activo"),
  ]);
  if (baches.error) {
    console.error("baches:", baches.error.message);
    return json({ error: "No se pudieron leer los baches." }, 500);
  }
  return json({
    baches: (baches.data ?? []) as BachePublico[],
    // Sin la migración de reparados, la función no existe: queda apagado.
    reparadosActivo: ajustes.data === true,
  });
}
