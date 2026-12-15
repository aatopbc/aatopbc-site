import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente de Supabase con la llave secreta (rol service_role). Solo para las
 * rutas /api/baches: los operadores no son usuarios de Supabase, así que el
 * servidor lee y escribe por ellos. Nunca se importa desde un componente
 * cliente (`server-only` lo impide).
 */
export function clienteServidor(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !llave) return null;
  return createClient(url, llave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Espera una tarea secundaria (aviso por correo, carretera y municipio) sin
 * pasar de `ms`: si tarda más, se responde igual. No se usa after() porque
 * en Netlify el trabajo posterior a la respuesta puede quedar cortado.
 */
export async function esperarHasta(tarea: Promise<unknown>, ms: number): Promise<void> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    tarea.catch((error) => console.error("baches: tarea secundaria:", error)),
    new Promise((listo) => (reloj = setTimeout(listo, ms))),
  ]);
  clearTimeout(reloj);
}

/** Respuesta JSON sin caché (cada respuesta depende de la sesión o de la base). */
export function json(datos: unknown, status = 200): Response {
  return Response.json(datos, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Qué variables de entorno faltan en el servidor. Solo nombres, nunca
 * valores: sirve para saber qué revisar en Netlify.
 */
function variablesFaltantes(): string[] {
  const faltan: string[] = [];
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) faltan.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!process.env.NEXT_PUBLIC_SUPABASE_KEY) faltan.push("NEXT_PUBLIC_SUPABASE_KEY");
  if (!process.env.SUPABASE_SECRET_KEY) faltan.push("SUPABASE_SECRET_KEY");
  const secreto = process.env.BACHES_SESION_SECRETO;
  if (!secreto) faltan.push("BACHES_SESION_SECRETO");
  else if (secreto.length < 32) faltan.push("BACHES_SESION_SECRETO (mínimo 32 caracteres)");
  return faltan;
}

export const faltaConfiguracion = () => {
  const faltan = variablesFaltantes();
  return json(
    {
      error: `El mapa de baches no está configurado todavía. Faltan en el servidor: ${
        faltan.length ? faltan.join(", ") : "variables de entorno"
      }.`,
    },
    503,
  );
};

/**
 * Freno a envíos desde otros sitios: las rutas que escriben solo aceptan JSON
 * (otro sitio no puede mandarlo sin permiso del navegador) y, si el navegador
 * dice de dónde viene, que sea de este mismo sitio.
 */
export function peticionValida(request: Request): boolean {
  if (!request.headers.get("content-type")?.includes("application/json")) return false;
  const origen = request.headers.get("origin");
  if (!origen) return true;
  try {
    return new URL(origen).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/** Lee el cuerpo JSON sin tronar si viene mal. */
export async function leerJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const cuerpo = await request.json();
    return cuerpo && typeof cuerpo === "object" ? (cuerpo as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
