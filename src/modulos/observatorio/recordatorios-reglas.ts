// Recordatorios del Observatorio: a quién le toca, cuándo y con qué texto.
// Funciones puras: se usan en el servidor y en las pruebas (rutas relativas con .ts).

import { semanaTexto } from "./fechas.ts";

/** Remitente, reply-to y destino de las pruebas. Es un alias de la cuenta SMTP. */
export const CORREO_SECRETARIA = "secretaria@aatopbc.com";
/** Entrada normal al panel: un enlace mágico caducaría. */
export const ENLACE_PANEL = "https://aatopbc.com/panel";

export type TipoRecordatorio = "lunes" | "miercoles";
export type ModoRecordatorios = "apagado" | "prueba" | "activo";

export const esTipoRecordatorio = (t: unknown): t is TipoRecordatorio => t === "lunes" || t === "miercoles";

/** Valor de OBSERVATORIO_RECORDATORIOS. Cualquier otra cosa es apagado. */
export function modoDe(valor: string | undefined): ModoRecordatorios {
  const v = valor?.trim().toLowerCase();
  return v === "activo" || v === "prueba" ? v : "apagado";
}

/**
 * El recordatorio que toca en este momento, o null. Netlify llama a las 15:00
 * y a las 16:00 UTC; solo una de las dos son las 8 am en Tijuana.
 */
export function tipoDelMomento(ahora: Date): TipoRecordatorio | null {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Tijuana",
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(ahora);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value;
  if (Number(parte("hour")) !== 8) return null;
  const dia = parte("weekday");
  return dia === "Mon" ? "lunes" : dia === "Wed" ? "miercoles" : null;
}

export interface DatosDestinatarios {
  empresas: { id: string; nombre: string; contacto_principal: string | null }[];
  observatorio: { empresa_id: string; habilitada: boolean; recordatorios: boolean }[];
  accesos: { email: string; empresa_id: string | null; colaborador: boolean }[];
  contactos: { empresa_id: string; nombre: string | null; email: string | null }[];
  /** Empresas con alguna fila de la semana (también en 0 o "sin dato"). */
  capturaron: Iterable<string>;
}

export interface Destinatario {
  empresaId: string;
  empresa: string;
  usuario: string;
  /** null = no se sabe el nombre; se saluda al equipo de la empresa. */
  nombre: string | null;
}

/** Usuarios de las empresas habilitadas, sin pausa y sin captura de la semana. */
export function destinatarios(d: DatosDestinatarios): Destinatario[] {
  const capturaron = new Set(d.capturaron);
  const empresas = new Map(d.empresas.map((e) => [e.id, e]));
  const pendientes = new Set(
    d.observatorio
      .filter((o) => o.habilitada && o.recordatorios && !capturaron.has(o.empresa_id))
      .map((o) => o.empresa_id),
  );
  const lista: Destinatario[] = [];
  for (const a of d.accesos) {
    const empresa = a.empresa_id && pendientes.has(a.empresa_id) ? empresas.get(a.empresa_id) : undefined;
    if (!empresa) continue;
    const contacto = d.contactos.find(
      (c) => c.empresa_id === empresa.id && c.email?.trim().toLowerCase() === a.email && c.nombre?.trim(),
    );
    const nombre = contacto?.nombre?.trim() || (a.colaborador ? "" : empresa.contacto_principal?.trim()) || null;
    lista.push({ empresaId: empresa.id, empresa: empresa.nombre, usuario: a.email, nombre });
  }
  return lista.sort((a, b) => a.empresa.localeCompare(b.empresa, "es") || a.usuario.localeCompare(b.usuario));
}

const escapar = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface CorreoRecordatorio {
  para: string;
  asunto: string;
  texto: string;
  html: string;
}

const BOTON = "Registrar mi semana";
const FIRMA = ["Ing. Luis Carlos Aguirre Bravo", "Secretario, AATOPBC"];

/** El correo de una persona. En prueba va solo a la Secretaría y dice a quién le tocaba. */
export function redactar(
  tipo: TipoRecordatorio,
  semana: string,
  d: Destinatario,
  prueba: boolean,
): CorreoRecordatorio {
  const fechas = semanaTexto(semana);
  const { asunto, antes, despues } =
    tipo === "lunes"
      ? {
          asunto: `Tu reporte semanal del Observatorio (${fechas})`,
          antes: `Ya puedes registrar los servicios y las personas que atendió ${d.empresa} la semana pasada. Toma menos de un minuto.`,
          despues: [
            "Si no tuviste servicios, registra 0 para que tu semana quede completa.",
            "Gracias por participar en el piloto.",
          ],
        }
      : {
          asunto: `Falta tu reporte de la semana (${fechas})`,
          antes: `Aún no vemos el reporte de ${d.empresa} de la semana pasada. Todavía puedes registrarlo.`,
          despues: ["Si tuviste algún problema para entrar, responde a este correo y te ayudamos."],
        };
  const saludo = `Hola, ${d.nombre ?? `equipo de ${d.empresa}`}:`;
  const nota = prueba ? [`PRUEBA. En el envío real, este correo le llega a ${d.usuario}.`] : [];
  const p = (t: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.5">${escapar(t)}</p>`;

  return {
    para: prueba ? CORREO_SECRETARIA : d.usuario,
    asunto: prueba ? `[PRUEBA] ${asunto}` : asunto,
    texto: [...nota, saludo, antes, `${BOTON}: ${ENLACE_PANEL}`, ...despues, FIRMA.join("\n")].join("\n\n"),
    html: `<!doctype html><html lang="es"><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px"><tr><td style="padding:28px">
${[...nota, saludo, antes].map(p).join("\n")}
<p style="margin:22px 0"><a href="${ENLACE_PANEL}" style="display:inline-block;background:#1e3a5f;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 20px;border-radius:8px">${BOTON}</a></p>
${despues.map(p).join("\n")}
<p style="margin:22px 0 0;font-size:15px;line-height:1.5">${FIRMA.map(escapar).join("<br>")}</p>
</td></tr></table></td></tr></table></body></html>`,
  };
}
