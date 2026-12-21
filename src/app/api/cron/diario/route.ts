// Trabajo diario de la cobranza. Lo llama la función programada de Netlify
// (netlify/functions/cobranza-diario.mjs) a las 8:00 de Baja California.
//
// Protegida con CRON_SECRET: Authorization: Bearer <CRON_SECRET>.
// Pruebas: ?simular=1 (no escribe ni manda nada) y ?hoy=AAAA-MM-DD (solo con simular).

import { timingSafeEqual } from "node:crypto";

import { correrCronCobranza } from "@/modulos/cobranza";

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

async function correr(peticion: Request) {
  if (!autorizado(peticion)) return Response.json({ error: "No autorizado" }, { status: 401 });

  const url = new URL(peticion.url);
  const simular = url.searchParams.get("simular") === "1";
  const hoy = url.searchParams.get("hoy");
  if (hoy && (!simular || !/^\d{4}-\d{2}-\d{2}$/.test(hoy))) {
    return Response.json({ error: "?hoy solo se acepta con ?simular=1 y con formato AAAA-MM-DD" }, { status: 400 });
  }

  const resumen = await correrCronCobranza({ simular, ...(hoy ? { hoy } : {}) });
  console.info("[cron] cobranza:", JSON.stringify(resumen));
  return Response.json(resumen, { status: resumen.errores.length ? 500 : 200 });
}

export const GET = correr;
export const POST = correr;
