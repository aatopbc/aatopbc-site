import "server-only";

import nodemailer from "nodemailer";

/**
 * Aviso a info@aatopbc.com cada vez que una empresa guarda cambios.
 * Usa la misma cuenta de Google que envía los enlaces de acceso
 * (SMTP_USUARIO + SMTP_CONTRASENA, contraseña de aplicación).
 * Si faltan las variables, no se envía nada y el guardado sigue normal.
 */

export interface Cambio {
  campo: string;
  antes: string;
  despues: string;
}

const DESTINO = process.env.AVISOS_PARA ?? "info@aatopbc.com";

function transporte() {
  const usuario = process.env.SMTP_USUARIO;
  const contrasena = process.env.SMTP_CONTRASENA;
  if (!usuario || !contrasena) return null;
  return {
    usuario,
    envio: nodemailer.createTransport({
      host: process.env.SMTP_SERVIDOR ?? "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: usuario, pass: contrasena },
    }),
  };
}

export const escapar = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Correo a la AATOPBC (AVISOS_PARA o info@aatopbc.com) con la cuenta del
 * panel. Sin las variables SMTP no envía nada; un fallo solo queda en el log.
 * Lo usa también el Mapa de Baches (solicitudes de operadores).
 */
export async function enviarAviso(correo: { remitente: string; asunto: string; texto: string; html: string }) {
  const t = transporte();
  if (!t) {
    console.info(`[aviso] sin enviar (faltan SMTP_USUARIO/SMTP_CONTRASENA): ${correo.asunto}`);
    return;
  }
  try {
    await t.envio.sendMail({
      from: `"${correo.remitente}" <${t.usuario}>`,
      to: DESTINO,
      subject: correo.asunto,
      text: correo.texto,
      html: correo.html,
    });
    console.info(`[aviso] enviado: ${correo.asunto}`);
  } catch (error) {
    console.error("[aviso] no se pudo enviar:", error);
  }
}

export async function avisarCambios(opciones: {
  empresa: string;
  seccion: string;
  quien: string;
  cambios: Cambio[];
  enlace: string;
}) {
  const { empresa, seccion, quien, cambios, enlace } = opciones;
  if (cambios.length === 0) return;

  const t = transporte();
  if (!t) {
    console.info(`[panel] aviso sin enviar (faltan SMTP_USUARIO/SMTP_CONTRASENA): ${empresa} · ${seccion}`);
    return;
  }

  const filas = cambios
    .map(
      (c) => `<tr>
        <td style="padding:6px 8px;border-bottom:1px solid #eee;vertical-align:top"><strong>${escapar(c.campo)}</strong></td>
        <td style="padding:6px 8px;border-bottom:1px solid #eee;vertical-align:top;color:#6b7280">${escapar(c.antes) || "—"}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #eee;vertical-align:top">${escapar(c.despues) || "—"}</td>
      </tr>`,
    )
    .join("");

  const texto = cambios.map((c) => `• ${c.campo}: "${c.antes}" → "${c.despues}"`).join("\n");

  try {
    await t.envio.sendMail({
      from: `"Panel de socios AATOPBC" <${t.usuario}>`,
      to: DESTINO,
      subject: `[Panel] ${empresa} actualizó ${seccion}`,
      text: `${empresa} (${quien}) actualizó ${seccion}.\n\n${texto}\n\nVer en el sitio: ${enlace}\n\nEl historial completo, con el valor anterior de cada campo, está en Supabase → Table Editor → historial.`,
      html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;color:#1f2937">
        <h2 style="color:#1B3A5C;margin-bottom:4px">${escapar(empresa)} actualizó ${escapar(seccion)}</h2>
        <p style="margin-top:0;color:#6b7280">Por ${escapar(quien)}</p>
        <table style="border-collapse:collapse;width:100%;font-size:14px">
          <tr><th align="left" style="padding:6px 8px">Campo</th><th align="left" style="padding:6px 8px">Antes</th><th align="left" style="padding:6px 8px">Ahora</th></tr>
          ${filas}
        </table>
        <p><a href="${escapar(enlace)}">Ver en el sitio</a></p>
        <p style="font-size:13px;color:#6b7280">El historial completo, con el valor anterior de cada campo, está en Supabase → Table Editor → historial.</p>
      </div>`,
    });
  } catch (error) {
    // El cambio ya se guardó: un fallo del aviso no debe deshacerlo.
    console.error("[panel] no se pudo enviar el aviso:", error);
  }
}
