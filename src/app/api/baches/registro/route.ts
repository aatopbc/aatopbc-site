// Formulario "Quiero reportar baches": guarda la solicitud como pendiente.

import { codigoDeError, MENSAJES_ERROR } from "@/modulos/baches/datos";
import { clienteServidor, faltaConfiguracion, json, leerJson, peticionValida } from "@/modulos/baches/servidor";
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
  return json({ ok: true });
}
