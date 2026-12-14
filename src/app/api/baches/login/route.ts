// Entrada de los operadores: WhatsApp + PIN. 5 PIN equivocados bloquean ese
// número 15 minutos (lo cuenta la base, no el navegador).

import { BLOQUEO_MINUTOS } from "@/modulos/baches/datos";
import { verificarPin } from "@/modulos/baches/pin";
import { clienteServidor, faltaConfiguracion, json, leerJson, peticionValida } from "@/modulos/baches/servidor";
import { iniciarSesion } from "@/modulos/baches/sesion";
import { esquemaLogin, primerError } from "@/modulos/baches/validacion";

const INCORRECTO = "WhatsApp o PIN incorrectos.";

const minutosHasta = (fecha: string) => Math.max(1, Math.ceil((new Date(fecha).getTime() - Date.now()) / 60_000));
const bloqueado = (fecha: string) =>
  json({ error: `Demasiados intentos. Espera ${minutosHasta(fecha)} min y vuelve a intentar.` }, 429);

export async function POST(request: Request) {
  if (!peticionValida(request)) return json({ error: "Petición no válida." }, 400);
  const db = clienteServidor();
  const secreto = process.env.BACHES_SESION_SECRETO;
  if (!db || !secreto || secreto.length < 32) return faltaConfiguracion();

  const datos = esquemaLogin.safeParse(await leerJson(request));
  if (!datos.success) return json({ error: primerError(datos.error) }, 400);
  const { whatsapp, pin } = datos.data;

  const { data: op, error } = await db
    .from("bache_operadores")
    .select("id, nombre, empresa, estado, pin_hash, sesion_version, bloqueado_hasta")
    .eq("whatsapp", whatsapp)
    .maybeSingle();
  if (error) {
    console.error("baches/login:", error.message);
    return json({ error: "No se pudo revisar tu acceso. Intenta de nuevo." }, 500);
  }

  if (op?.bloqueado_hasta && new Date(op.bloqueado_hasta) > new Date()) return bloqueado(op.bloqueado_hasta);

  // Se revisa el PIN aunque el número no exista: la respuesta tarda lo mismo.
  const correcto = await verificarPin(pin, op?.estado === "activo" ? op.pin_hash : null);

  if (!op) return json({ error: INCORRECTO }, 401);
  if (op.estado === "pendiente") {
    return json({ error: "Tu solicitud todavía no se aprueba. Te enviaremos tu PIN por WhatsApp." }, 403);
  }
  if (op.estado !== "activo") {
    return json({ error: "Este WhatsApp no tiene acceso. Escríbele a la AATOPBC." }, 403);
  }

  if (!correcto) {
    const { data: hasta } = await db.rpc("baches_intento_fallido", { p_id: op.id });
    if (typeof hasta === "string") return bloqueado(hasta);
    return json({ error: `${INCORRECTO} Después de 5 intentos se bloquea ${BLOQUEO_MINUTOS} min.` }, 401);
  }

  await db.rpc("baches_intento_exitoso", { p_id: op.id });
  await iniciarSesion(op.id, op.sesion_version);
  return json({ operador: { nombre: op.nombre, empresa: op.empresa } });
}
