// Recordatorios del Observatorio Turístico. Lo llama la función programada
// netlify/functions/observatorio-recordatorios.mjs (lunes y miércoles).
//
// Protegida con CRON_SECRET: Authorization: Bearer <CRON_SECRET>.
// Solo sigue si en Tijuana son las 8 am de lunes o miércoles, y según
// OBSERVATORIO_RECORDATORIOS (activo, prueba; sin ella no manda nada).
// Para ver a quién le tocaría, a cualquier hora: ?simular=1&tipo=lunes|miercoles

import { timingSafeEqual } from "node:crypto";

import { correrRecordatorios, esTipoRecordatorio, modoRecordatorios, tipoDelMomento } from "@/modulos/observatorio";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function autorizado(peticion: Request): boolean {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return false;
  const recibido = peticion.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(recibido);
  const b = Buffer.from(secreto);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(peticion: Request) {
  if (!autorizado(peticion)) return Response.json({ error: "No autorizado" }, { status: 401 });

  const params = new URL(peticion.url).searchParams;
  if (params.get("simular") === "1") {
    const tipo = params.get("tipo");
    if (!esTipoRecordatorio(tipo)) {
      return Response.json({ error: "Falta ?tipo=lunes o ?tipo=miercoles" }, { status: 400 });
    }
    const resumen = await correrRecordatorios({ tipo, prueba: false, simular: true });
    return Response.json(resumen, { status: resumen.errores.length ? 500 : 200 });
  }

  const modo = modoRecordatorios();
  if (modo === "apagado") return Response.json({ omitido: "Recordatorios apagados" });
  const tipo = tipoDelMomento(new Date());
  if (!tipo) return Response.json({ omitido: "No son las 8 am de lunes o miércoles en Tijuana" });

  const resumen = await correrRecordatorios({ tipo, prueba: modo === "prueba" });
  console.info("[cron] observatorio:", JSON.stringify(resumen));
  return Response.json(resumen, { status: resumen.errores.length ? 500 : 200 });
}
