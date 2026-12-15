// "Bache aquí": registra un reporte del operador con sesión. La base agrupa
// con baches cercanos, cuenta confirmaciones y aplica los límites
// (baches_registrar_reporte). El estado del operador se revisa en cada envío:
// una baja corta el acceso en el siguiente reporte. Un bache nuevo pide su
// carretera y municipio a OpenStreetMap antes de responder (lugar.ts).

import { z } from "zod";

import { codigoDeError, MENSAJES_ERROR, PRECISION_MAX_M } from "@/modulos/baches/datos";
import { completarLugar } from "@/modulos/baches/lugar";
import {
  clienteServidor,
  esperarHasta,
  faltaConfiguracion,
  json,
  leerJson,
  peticionValida,
} from "@/modulos/baches/servidor";
import { operadorActual } from "@/modulos/baches/sesion";

const esquemaReporte = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  precision: z.number().min(0),
  id_cliente: z.uuid(),
  capturado_en: z.iso.datetime({ offset: true }).optional(),
});

export async function POST(request: Request) {
  if (!peticionValida(request)) return json({ error: "Petición no válida." }, 400);
  const db = clienteServidor();
  if (!db) return faltaConfiguracion();

  const operador = await operadorActual();
  if (!operador) {
    return json({ error: "Tu sesión terminó. Vuelve a entrar con tu PIN.", codigo: "sin_sesion" }, 401);
  }

  const datos = esquemaReporte.safeParse(await leerJson(request));
  if (!datos.success) return json({ error: "Reporte incompleto.", codigo: "invalido" }, 400);
  const r = datos.data;
  if (r.precision > PRECISION_MAX_M) {
    return json({ error: MENSAJES_ERROR.gps_debil, codigo: "gps_debil" }, 422);
  }

  const { data, error } = await db.rpc("baches_registrar_reporte", {
    p_operador_id: operador.id,
    p_lat: r.lat,
    p_lng: r.lng,
    p_precision_m: r.precision,
    p_id_cliente: r.id_cliente,
    p_capturado_en: r.capturado_en ?? null,
  });
  if (error) {
    const codigo = codigoDeError(error.message);
    if (codigo === "operador_inactivo") {
      return json({ error: MENSAJES_ERROR.operador_inactivo, codigo: "sin_sesion" }, 401);
    }
    if (codigo && MENSAJES_ERROR[codigo]) return json({ error: MENSAJES_ERROR[codigo], codigo }, 422);
    console.error("baches/reportes:", error.message);
    return json({ error: "No se pudo registrar. Intenta de nuevo." }, 500);
  }

  const { resultado, bache_id } = data as { resultado: string; bache_id: string };
  // Como mucho 4 s para no hacer esperar al operador. Si no alcanza o falla,
  // se completa desde /panel/baches → «Completar carretera y municipio».
  if (resultado === "nuevo") await esperarHasta(completarLugar(db, bache_id, r.lat, r.lng), 4000);
  return json({ resultado, bache_id });
}
