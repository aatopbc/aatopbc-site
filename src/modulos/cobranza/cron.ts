import "server-only";

import { hoyEnTijuana } from "@/modulos/bolsa-tramos/formato";
import { clienteServidor } from "@/modulos/baches/servidor";

import { correoListo, enviarCorreoTesoreria, sitio } from "./correo";
import { planDelDia, type CargoCron, type EstadoCron, type ProcesoCron } from "./reglas-cron";

export interface ResumenCron {
  hoy: string;
  simulacion: boolean;
  correoConfigurado: boolean;
  cargosNuevos: number;
  procesosAbiertos: string[];
  procesosCerrados: number;
  enviados: { empresa: string; tipo: string; para: string[]; asunto: string }[];
  sinEnviar: { empresa: string; tipo: string; motivo: string }[];
  errores: string[];
}

/**
 * El trabajo diario de la cobranza (lo llama /api/cron/diario):
 * 1. Genera la cuota del mes (idempotente: corre todos los días por si un día falló).
 * 2. Abre o cierra procesos de mora.
 * 3. Manda los recordatorios del día y los anota en `recordatorios` para no repetirlos.
 * Con `simular`, solo dice qué haría.
 */
export async function correrCronCobranza({ hoy = hoyEnTijuana(), simular = false } = {}): Promise<ResumenCron> {
  const resumen: ResumenCron = {
    hoy,
    simulacion: simular,
    correoConfigurado: correoListo(),
    cargosNuevos: 0,
    procesosAbiertos: [],
    procesosCerrados: 0,
    enviados: [],
    sinEnviar: [],
    errores: [],
  };
  const db = clienteServidor();
  if (!db) {
    resumen.errores.push("Falta SUPABASE_SECRET_KEY en el servidor.");
    return resumen;
  }

  if (!simular) {
    const { data, error } = await db.rpc("cobranza_generar_mes", { p_mes: hoy });
    if (error) resumen.errores.push(`Generar cuotas: ${error.message}`);
    else resumen.cargosNuevos = Number(data ?? 0);
  }

  const [ajustes, estados, cargos, procesos, correos, enviados] = await Promise.all([
    db.from("cobranza_ajustes").select("dia_vencimiento, dias_mora, avisos_mora").maybeSingle(),
    db
      .from("v_estado_cuenta")
      .select("empresa_id, nombre, cobranza_activa, estatus, vencido, vencido_desde, dias_atraso"),
    db.from("v_cargos_saldo").select("id, empresa_id, concepto, periodo, pendiente, vence_el").gt("pendiente", 0),
    db.from("procesos_mora").select("id, empresa_id, fecha_limite").is("resultado", null),
    db.from("v_correos_cobranza").select("empresa_id, correos"),
    db.from("recordatorios").select("empresa_id, tipo, clave"),
  ]);
  for (const [nombre, r] of Object.entries({ ajustes, estados, cargos, procesos, correos, enviados })) {
    if (r.error) resumen.errores.push(`Leer ${nombre}: ${r.error.message}`);
  }
  if (resumen.errores.length || !ajustes.data) return resumen;

  const plan = planDelDia({
    hoy,
    sitio: sitio(),
    diaVencimiento: ajustes.data.dia_vencimiento,
    diasMora: ajustes.data.dias_mora,
    avisosMora: ajustes.data.avisos_mora ?? [],
    estados: (estados.data ?? []).map((s) => ({
      ...(s as EstadoCron),
      vencido: Number(s.vencido),
      dias_atraso: Number(s.dias_atraso),
    })),
    cargos: (cargos.data ?? []).map((c) => ({ ...(c as CargoCron), pendiente: Number(c.pendiente) })),
    procesos: (procesos.data ?? []) as ProcesoCron[],
    correos: new Map((correos.data ?? []).map((c) => [c.empresa_id as string, (c.correos as string[]) ?? []])),
    enviados: new Set((enviados.data ?? []).map((r) => `${r.empresa_id}|${r.tipo}|${r.clave}`)),
  });

  const nombreDe = new Map((estados.data ?? []).map((s) => [s.empresa_id as string, s.nombre as string]));
  resumen.procesosAbiertos = plan.abrir.map((id) => nombreDe.get(id) ?? id);
  resumen.procesosCerrados = plan.cerrar.length;

  if (simular) {
    resumen.enviados = plan.envios.map((v) => ({ empresa: v.empresa, tipo: v.tipo, para: v.correo.para, asunto: v.correo.asunto }));
    return resumen;
  }

  // Procesos de mora.
  if (plan.abrir.length) {
    const { error } = await db.from("procesos_mora").insert(plan.abrir.map((empresa_id) => ({ empresa_id })));
    if (error && error.code !== "23505") resumen.errores.push(`Abrir procesos de mora: ${error.message}`);
  }
  if (plan.cerrar.length) {
    const { error } = await db
      .from("procesos_mora")
      .update({ resultado: "liquidado", cerrado_el: new Date().toISOString(), notas: "Cerrado solo: se liquidó lo vencido." })
      .in("id", plan.cerrar);
    if (error) resumen.errores.push(`Cerrar procesos de mora: ${error.message}`);
  }

  // Correos: primero se aparta el envío (la llave única evita duplicados si el
  // cron corre dos veces) y, si el correo falla, se libera para mañana.
  for (const v of plan.envios) {
    if (!resumen.correoConfigurado) {
      resumen.sinEnviar.push({ empresa: v.empresa, tipo: v.tipo, motivo: "Faltan TESORERIA_SMTP_USUARIO y TESORERIA_SMTP_CONTRASENA" });
      continue;
    }
    const apartado = await db
      .from("recordatorios")
      .insert({ empresa_id: v.empresa_id, tipo: v.tipo, clave: v.clave, cargo_id: v.cargo_id })
      .select("id")
      .maybeSingle();
    if (apartado.error) {
      if (apartado.error.code !== "23505") resumen.errores.push(`Anotar ${v.tipo} de ${v.empresa}: ${apartado.error.message}`);
      continue;
    }
    if (await enviarCorreoTesoreria(v.correo)) {
      resumen.enviados.push({ empresa: v.empresa, tipo: v.tipo, para: v.correo.para, asunto: v.correo.asunto });
    } else {
      await db.from("recordatorios").delete().eq("id", apartado.data!.id);
      resumen.sinEnviar.push({ empresa: v.empresa, tipo: v.tipo, motivo: "Falló el envío (ver logs)" });
    }
  }

  return resumen;
}
