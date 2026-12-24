import "server-only";

import nodemailer from "nodemailer";

import { clienteServidor } from "@/modulos/baches/servidor";
import { hoyEnTijuana } from "@/modulos/bolsa-tramos/formato";

import { semanaACapturar } from "./fechas";
import {
  CORREO_SECRETARIA,
  destinatarios,
  modoDe,
  redactar,
  type CorreoRecordatorio,
  type Destinatario,
  type ModoRecordatorios,
  type TipoRecordatorio,
} from "./recordatorios-reglas";

/** Correos que salen al mismo tiempo. */
const SIMULTANEOS = 3;

export const modoRecordatorios = (): ModoRecordatorios => modoDe(process.env.OBSERVATORIO_RECORDATORIOS);

export interface ResumenRecordatorios {
  tipo: TipoRecordatorio;
  semana: string;
  prueba: boolean;
  simulacion: boolean;
  enviados: { empresa: string; usuario: string }[];
  /** Ya se les había mandado este aviso. */
  repetidos: number;
  errores: string[];
}

/**
 * Manda el recordatorio de la semana anterior a quien le falta capturarla.
 * Cada envío se anota antes de salir: la restricción única evita duplicados
 * aunque el trabajo corra dos veces. Con `prueba`, todo llega solo a la
 * Secretaría. Con `simular`, solo dice a quién le tocaría.
 */
export async function correrRecordatorios(opciones: {
  tipo: TipoRecordatorio;
  prueba: boolean;
  simular?: boolean;
}): Promise<ResumenRecordatorios> {
  const { tipo, prueba, simular = false } = opciones;
  const semana = semanaACapturar(hoyEnTijuana());
  const resumen: ResumenRecordatorios = {
    tipo,
    semana,
    prueba,
    simulacion: simular,
    enviados: [],
    repetidos: 0,
    errores: [],
  };

  const db = clienteServidor();
  if (!db) {
    resumen.errores.push("Falta SUPABASE_SECRET_KEY en el servidor.");
    return resumen;
  }
  const usuarioSmtp = process.env.SMTP_USUARIO;
  const contrasenaSmtp = process.env.SMTP_CONTRASENA;
  if (!simular && (!usuarioSmtp || !contrasenaSmtp)) {
    resumen.errores.push("Faltan SMTP_USUARIO y SMTP_CONTRASENA en el servidor.");
    return resumen;
  }

  const [empresas, observatorio, accesos, contactos, semanas] = await Promise.all([
    db.from("empresas").select("id, nombre, contacto_principal"),
    db.from("obs_empresas").select("empresa_id, habilitada, recordatorios"),
    db.from("accesos").select("email, empresa_id, colaborador").not("empresa_id", "is", null),
    db.from("contactos").select("empresa_id, nombre, email").eq("tipo", "persona").eq("activo", true),
    db.from("obs_semanas").select("empresa_id").eq("semana", semana),
  ]);
  for (const [nombre, r] of Object.entries({ empresas, observatorio, accesos, contactos, semanas })) {
    if (r.error) resumen.errores.push(`Leer ${nombre}: ${r.error.message}`);
  }
  if (resumen.errores.length) return resumen;

  const lista = destinatarios({
    empresas: empresas.data ?? [],
    observatorio: observatorio.data ?? [],
    accesos: accesos.data ?? [],
    contactos: contactos.data ?? [],
    capturaron: (semanas.data ?? []).map((s) => s.empresa_id as string),
  });
  if (simular) {
    resumen.enviados = lista.map((d) => ({ empresa: d.empresa, usuario: d.usuario }));
    return resumen;
  }

  // Una prueba se puede repetir: se borra lo anotado por la anterior.
  if (prueba) {
    const { error } = await db
      .from("recordatorios_observatorio")
      .delete()
      .match({ semana, tipo, prueba: true });
    if (error) {
      resumen.errores.push(`Borrar la prueba anterior: ${error.message}`);
      return resumen;
    }
  }

  const transporte = nodemailer.createTransport({
    host: process.env.SMTP_SERVIDOR ?? "smtp.gmail.com",
    port: 465,
    secure: true,
    pool: true,
    maxConnections: SIMULTANEOS,
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
    auth: { user: usuarioSmtp, pass: contrasenaSmtp },
  });

  /** Manda el correo, con un reintento. Devuelve el error o null si salió. */
  async function mandar(correo: CorreoRecordatorio): Promise<string | null> {
    let fallo = "";
    for (let intento = 0; intento < 2; intento++) {
      try {
        await transporte.sendMail({
          from: `"Secretaría AATOPBC" <${CORREO_SECRETARIA}>`,
          replyTo: CORREO_SECRETARIA,
          to: correo.para,
          subject: correo.asunto,
          text: correo.texto,
          html: correo.html,
        });
        return null;
      } catch (error) {
        fallo = error instanceof Error ? error.message : String(error);
      }
    }
    return fallo.slice(0, 500);
  }

  async function atender(d: Destinatario) {
    const apartado = await db!
      .from("recordatorios_observatorio")
      .insert({ empresa_id: d.empresaId, usuario: d.usuario, semana, tipo, prueba })
      .select("id")
      .single();
    if (apartado.error) {
      if (apartado.error.code === "23505") resumen.repetidos++;
      else resumen.errores.push(`Anotar a ${d.usuario}: ${apartado.error.message}`);
      return;
    }
    const fallo = await mandar(redactar(tipo, semana, d, prueba));
    if (fallo) resumen.errores.push(`Enviar a ${d.usuario}: ${fallo}`);
    else resumen.enviados.push({ empresa: d.empresa, usuario: d.usuario });

    const { error } = await db!
      .from("recordatorios_observatorio")
      .update({ estado: fallo ? "error" : "enviado", error: fallo, fecha: new Date().toISOString() })
      .eq("id", apartado.data.id);
    if (error) resumen.errores.push(`Anotar el resultado de ${d.usuario}: ${error.message}`);
  }

  const cola = [...lista];
  try {
    await Promise.all(
      Array.from({ length: SIMULTANEOS }, async () => {
        for (let d = cola.shift(); d; d = cola.shift()) await atender(d);
      }),
    );
  } finally {
    transporte.close();
  }
  return resumen;
}
