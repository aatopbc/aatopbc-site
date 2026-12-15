// Formulario "Quiero reportar baches": guarda la solicitud como pendiente y
// avisa por correo a la AATOPBC (aviso.ts) antes de responder.

import { avisarSolicitud } from "@/modulos/baches/aviso";
import { codigoDeError, MENSAJES_ERROR } from "@/modulos/baches/datos";
import {
  clienteServidor,
  esperarHasta,
  faltaConfiguracion,
  json,
  leerJson,
  peticionValida,
} from "@/modulos/baches/servidor";
import { esquemaRegistro, primerError } from "@/modulos/baches/validacion";

export async function POST(request: Request) {
  if (!peticionValida(request)) return json({ error: "Petición no válida." }, 400);
  const db = clienteServidor();
  if (!db) return faltaConfiguracion();

  const cuerpo = await leerJson(request);
  // Campo oculto: una persona lo deja vacío; un robot lo llena.
  if (cuerpo.sitio) return json({ ok: true });

  const datos = esquemaRegistro.safeParse(cuerpo);
  if (!datos.success) return json({ error: primerError(datos.error) }, 400);

  const { error } = await db.rpc("baches_registrar_operador", {
    p_nombre: datos.data.nombre,
    p_empresa: datos.data.empresa,
    p_whatsapp: datos.data.whatsapp,
  });
  if (error) {
    const codigo = codigoDeError(error.message);
    if (codigo && MENSAJES_ERROR[codigo]) return json({ error: MENSAJES_ERROR[codigo], codigo }, 409);
    console.error("baches/registro:", error.message);
    return json({ error: "No se pudo guardar la solicitud. Intenta de nuevo." }, 500);
  }
  // Solo solicitudes guardadas: una repetida (ya_solicitado) cae arriba como error.
  const sitio = sitioDe(request);
  // Como mucho 8 s: la solicitud ya quedó guardada aunque el correo falle.
  await esperarHasta(avisarSolicitud({ ...datos.data, sitio }), 8000);
  return json({ ok: true });
}

/** https://aatopbc.com, o la vista previa / localhost donde se usó. */
function sitioDe(request: Request): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "aatopbc.com";
  const protocolo = request.headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}
