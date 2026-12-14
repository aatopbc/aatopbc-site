// "Ya no está (reparado)": el operador con sesión vota que un bache ya se
// reparó. Con VOTOS_REPARADO operadores distintos sale del mapa. La base se
// niega mientras la opción esté apagada (baches_votar_reparado).

import { z } from "zod";

import { codigoDeError, MENSAJES_ERROR } from "@/modulos/baches/datos";
import { clienteServidor, faltaConfiguracion, json, leerJson, peticionValida } from "@/modulos/baches/servidor";
import { operadorActual } from "@/modulos/baches/sesion";

const esquema = z.object({ bache_id: z.uuid() });

export async function POST(request: Request) {
  if (!peticionValida(request)) return json({ error: "Petición no válida." }, 400);
  const db = clienteServidor();
  if (!db) return faltaConfiguracion();

  const operador = await operadorActual();
  if (!operador) {
    return json({ error: "Tu sesión terminó. Vuelve a entrar con tu PIN.", codigo: "sin_sesion" }, 401);
  }

  const datos = esquema.safeParse(await leerJson(request));
  if (!datos.success) return json({ error: "Bache no válido." }, 400);

  const { data, error } = await db.rpc("baches_votar_reparado", {
    p_operador_id: operador.id,
    p_bache_id: datos.data.bache_id,
  });
  if (error) {
    const codigo = codigoDeError(error.message);
    if (codigo === "operador_inactivo") {
      return json({ error: MENSAJES_ERROR.operador_inactivo, codigo: "sin_sesion" }, 401);
    }
    if (codigo && MENSAJES_ERROR[codigo]) return json({ error: MENSAJES_ERROR[codigo], codigo }, 422);
    console.error("baches/reparado:", error.message);
    return json({ error: "No se pudo guardar. Intenta de nuevo." }, 500);
  }

  const { resultado, votos } = data as { resultado: "voto" | "reparado" | "ya_votado"; votos: number };
  return json({ resultado, votos });
}
