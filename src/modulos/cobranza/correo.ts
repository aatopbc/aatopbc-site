import "server-only";

import nodemailer from "nodemailer";

import { escapar } from "@/modulos/panel/aviso";

/**
 * Correos de la Tesorería. Usan la misma cuenta de Google que el resto del
 * panel (SMTP_USUARIO + SMTP_CONTRASENA) y salen a nombre del alias
 * tesoreria@aatopbc.com (TESORERIA_REMITENTE para cambiarlo). Las respuestas
 * llegan a ese alias. Sin las variables SMTP no se envía nada y el cron lo reporta.
 *
 * Para que Gmail respete el alias como remitente, debe estar en Gmail →
 * Configuración → Cuentas → «Enviar correo como».
 */

const REMITENTE = process.env.TESORERIA_REMITENTE ?? "tesoreria@aatopbc.com";

export function correoListo(): boolean {
  return !!process.env.SMTP_USUARIO && !!process.env.SMTP_CONTRASENA;
}

let transporte: ReturnType<typeof nodemailer.createTransport> | null = null;
function obtenerTransporte() {
  if (!correoListo()) return null;
  transporte ??= nodemailer.createTransport({
    host: process.env.SMTP_SERVIDOR ?? "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: process.env.SMTP_USUARIO, pass: process.env.SMTP_CONTRASENA },
  });
  return transporte;
}

export function sitio(): string {
  return (process.env.SITIO_URL ?? process.env.URL ?? "https://aatopbc.com").replace(/\/$/, "");
}

export interface Correo {
  para: string[];
  asunto: string;
  /** Párrafos en texto plano; se escapan para el HTML. */
  parrafos: string[];
  boton?: { texto: string; href: string };
  /** Nota gris al final. Por defecto, la de los socios. */
  pie?: string;
}

const PIE_SOCIO =
  "Asociación de Anfitriones y Tour Operadores de Baja California. Si ya pagaste, ignora este mensaje o sube tu comprobante en el panel.";

/** Envía un correo. Devuelve true si salió. */
export async function enviarCorreoTesoreria(correo: Correo): Promise<boolean> {
  const t = obtenerTransporte();
  if (!t || !correo.para.length) return false;

  const texto = [
    ...correo.parrafos,
    ...(correo.boton ? [`${correo.boton.texto}: ${correo.boton.href}`] : []),
    "Tesorería AATOPBC",
  ].join("\n\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td>
<p style="margin:0 0 18px;font-size:13px;color:#6b7280">Tesorería · AATOPBC</p>
${correo.parrafos.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.5">${escapar(p)}</p>`).join("\n")}
${
  correo.boton
    ? `<p style="margin:22px 0 6px"><a href="${escapar(correo.boton.href)}" style="display:inline-block;background:#1e3a5f;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 20px;border-radius:8px">${escapar(correo.boton.texto)}</a></p>`
    : ""
}
<p style="margin:22px 0 0;font-size:12px;color:#6b7280">${escapar(correo.pie ?? PIE_SOCIO)}</p>
</td></tr></table></td></tr></table></body></html>`;

  try {
    await t.sendMail({
      from: `"Tesorería AATOPBC" <${REMITENTE}>`,
      replyTo: REMITENTE,
      to: correo.para.join(", "),
      subject: correo.asunto,
      text: texto,
      html,
    });
    return true;
  } catch (error) {
    console.error("[cobranza] correo no enviado:", correo.asunto, error);
    return false;
  }
}
