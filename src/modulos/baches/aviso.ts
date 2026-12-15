import "server-only";

import { enviarAviso, escapar } from "@/modulos/panel/aviso";

// Aviso por correo a la AATOPBC cuando un operador pide acceso al Mapa de
// Baches, para aprobarlo y mandarle su PIN sin tener que revisar el panel.
// Usa la misma cuenta que los avisos del panel (SMTP_USUARIO/SMTP_CONTRASENA).

const telefono = (w: string) => `${w.slice(0, 3)} ${w.slice(3, 6)} ${w.slice(6)}`;

export async function avisarSolicitud(solicitud: {
  nombre: string;
  empresa: string;
  whatsapp: string;
  /** https://aatopbc.com (o la vista previa donde se usó). */
  sitio: string;
}) {
  const { nombre, empresa, whatsapp, sitio } = solicitud;
  const enlace = `${sitio}/panel/baches?pestana=solicitudes`;
  await enviarAviso({
    remitente: "Mapa de baches AATOPBC",
    asunto: `Mapa de baches: nueva solicitud de ${nombre} (${empresa})`,
    texto: `${nombre} pidió acceso al Mapa de Baches.\n\nNombre: ${nombre}\nEmpresa: ${empresa}\nWhatsApp: ${telefono(whatsapp)}\n\nApruébalo y mándale su PIN: ${enlace}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;color:#1f2937">
      <h2 style="color:#1B3A5C;margin-bottom:4px">Nueva solicitud en el Mapa de Baches</h2>
      <p style="margin-top:0;color:#6b7280">Un operador pidió acceso para reportar baches.</p>
      <table style="border-collapse:collapse;font-size:14px">
        <tr><td style="padding:4px 12px 4px 0;color:#6b7280">Nombre</td><td style="padding:4px 0"><strong>${escapar(nombre)}</strong></td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#6b7280">Empresa</td><td style="padding:4px 0">${escapar(empresa)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#6b7280">WhatsApp</td><td style="padding:4px 0">${telefono(whatsapp)}</td></tr>
      </table>
      <p style="margin-top:20px"><a href="${escapar(enlace)}" style="display:inline-block;background:#1B3A5C;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Revisar en el panel</a></p>
      <p style="font-size:13px;color:#6b7280">Al aprobarlo, el panel te muestra su PIN con un botón para mandárselo por WhatsApp.</p>
    </div>`,
  });
}
