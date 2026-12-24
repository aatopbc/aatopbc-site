import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import { hoyEnTijuana } from "@/modulos/bolsa-tramos/formato";

import { sumarSemanasDelMes, type FilaSemana, type Suma } from "./calculos";
import {
  LISTA_TIPOS,
  type EmpresaObservatorio,
  type LineaMes,
  type LineaSemana,
  type TipoServicio,
} from "./datos";
import {
  mesACerrar,
  mesAFecha,
  mesDeSemana,
  mesesCerrables,
  mesTexto,
  mesValido,
  semanaACapturar,
  semanaEnCurso,
  semanasRecientes,
  semanaTexto,
  semanaValida,
  sumarDias,
  sumarMeses,
} from "./fechas";
import type { AvisoEnviado, FilaRecordatorio } from "./panel-recordatorios";
import { modoRecordatorios } from "./recordatorios";
import type { ModoRecordatorios } from "./recordatorios-reglas";

/** Semanas que se muestran como accesos rápidos. */
const SEMANAS_VISIBLES = 8;

interface FilaSemanaDb {
  empresa_id: string;
  semana: string;
  tipo: TipoServicio;
  servicios: number | null;
  personas: number | null;
}

interface FilaMesDb extends Omit<FilaSemanaDb, "semana"> {
  mes: string;
  estado: LineaMes["estado"];
  fuente: LineaMes["fuente"];
}

const ordenTipo = (a: { tipo: TipoServicio }, b: { tipo: TipoServicio }) =>
  LISTA_TIPOS.indexOf(a.tipo) - LISTA_TIPOS.indexOf(b.tipo);

const aLineaSemana = (f: FilaSemanaDb): LineaSemana => ({ tipo: f.tipo, servicios: f.servicios, personas: f.personas });
const aLineaMes = (f: FilaMesDb): LineaMes => ({ ...aLineaSemana({ ...f, semana: "" }), estado: f.estado, fuente: f.fuente });
const aFilaSemana = (f: FilaSemanaDb): FilaSemana => ({ ...aLineaSemana(f), semana: f.semana });

const ordenarTipos = (tipos: string[] | null | undefined) =>
  LISTA_TIPOS.filter((t) => (tipos ?? []).includes(t));

function revisar(...respuestas: { error: { message: string } | null }[]) {
  for (const r of respuestas) if (r.error) throw new Error(r.error.message);
}

/** Semana pedida en la dirección, o la que toca capturar. */
export function elegirSemana(param: string | undefined, hoy: string) {
  return param && semanaValida(param, hoy) ? param : semanaACapturar(hoy);
}

/** Mes pedido en la dirección, o el que toca cerrar. */
export function elegirMes(param: string | undefined, hoy: string) {
  return param && mesValido(param, hoy) ? param : mesACerrar(hoy);
}

// ─── Vista de la empresa ───────────────────────────────────────────────────

export interface MesReporte {
  mes: string;
  texto: string;
  /** Hay cierre mensual confirmado. Si no, las cifras son la suma de semanas. */
  cerrado: boolean;
  porTipo: Partial<Record<TipoServicio, { servicios: number | null; personas: number | null }>>;
}

export interface DatosCaptura {
  hoy: string;
  tipos: TipoServicio[];
  semana: string;
  /** La semana elegida todavía no termina. */
  enCurso: boolean;
  /** Accesos rápidos: la semana en curso y las anteriores. */
  semanas: { lunes: string; texto: string; capturada: boolean; enCurso: boolean }[];
  lineasSemana: LineaSemana[] | null;
  mes: string;
  meses: { mes: string; texto: string; cerrado: boolean }[];
  cierre: LineaMes[] | null;
  /** Suma de las semanas capturadas del mes, por tipo. */
  sugerido: Partial<Record<TipoServicio, Suma>>;
  reporte: MesReporte[];
}

/**
 * Todo lo que ve una empresa en /panel/observatorio, leído con la sesión
 * del usuario: las reglas de la base deciden qué puede ver.
 */
export async function cargarCaptura(
  empresaId: string,
  params: { semana?: string; mes?: string },
): Promise<DatosCaptura> {
  const db = await clienteConSesion();
  const hoy = hoyEnTijuana();
  const semana = elegirSemana(params.semana, hoy);
  const mes = elegirMes(params.mes, hoy);

  const [empresa, semanas, meses] = await Promise.all([
    db.from("obs_empresas").select("tipos").eq("empresa_id", empresaId).maybeSingle(),
    db.from("obs_semanas").select("*").eq("empresa_id", empresaId).order("semana"),
    db.from("obs_meses").select("*").eq("empresa_id", empresaId).order("mes"),
  ]);
  revisar(empresa, semanas, meses);

  const filasSemana = (semanas.data ?? []) as FilaSemanaDb[];
  const filasMes = (meses.data ?? []) as FilaMesDb[];
  const capturadas = new Set(filasSemana.map((f) => f.semana));
  const cerrados = new Set(filasMes.map((f) => f.mes.slice(0, 7)));
  const todasSemanas = filasSemana.map(aFilaSemana);

  const lineasSemana = filasSemana.filter((f) => f.semana === semana).map(aLineaSemana).sort(ordenTipo);
  const cierre = filasMes.filter((f) => f.mes === mesAFecha(mes)).map(aLineaMes).sort(ordenTipo);

  // Reporte: cada mes con cierre o con alguna semana, del más reciente al más antiguo.
  const mesesConDatos = [...new Set([...cerrados, ...filasSemana.map((f) => mesDeSemana(f.semana))])].sort().reverse();
  const reporte: MesReporte[] = mesesConDatos.map((m) => {
    if (cerrados.has(m)) {
      const porTipo: MesReporte["porTipo"] = {};
      for (const f of filasMes.filter((f) => f.mes === mesAFecha(m))) porTipo[f.tipo] = { servicios: f.servicios, personas: f.personas };
      return { mes: m, texto: mesTexto(m), cerrado: true, porTipo };
    }
    const suma = sumarSemanasDelMes(todasSemanas, m);
    const porTipo: MesReporte["porTipo"] = {};
    for (const t of LISTA_TIPOS) {
      const s = suma[t];
      if (s) porTipo[t] = s.conDato ? { servicios: s.servicios, personas: s.personas } : { servicios: null, personas: null };
    }
    return { mes: m, texto: mesTexto(m), cerrado: false, porTipo };
  });

  return {
    hoy,
    tipos: ordenarTipos((empresa.data as { tipos: string[] } | null)?.tipos),
    semana,
    enCurso: semana === semanaEnCurso(hoy),
    semanas: semanasRecientes(hoy, SEMANAS_VISIBLES + 1, true).map((lunes) => ({
      lunes,
      texto: semanaTexto(lunes),
      capturada: capturadas.has(lunes),
      enCurso: lunes === semanaEnCurso(hoy),
    })),
    lineasSemana: lineasSemana.length ? lineasSemana : null,
    mes,
    meses: mesesCerrables(hoy).map((m) => ({ mes: m, texto: mesTexto(m), cerrado: cerrados.has(m) })),
    cierre: cierre.length ? cierre : null,
    sugerido: sumarSemanasDelMes(todasSemanas, mes),
    reporte,
  };
}

// ─── Vista de la Secretaría ────────────────────────────────────────────────

export interface DatosSecretaria {
  hoy: string;
  /** Todas las empresas activas, para habilitarlas o quitarlas. */
  empresas: EmpresaObservatorio[];
  semana: string;
  /** Participación de las últimas semanas. */
  semanas: { lunes: string; texto: string; reportaron: number }[];
  /** Una fila por empresa habilitada con tipos; lineas null = no ha capturado. */
  filasSemana: { empresa: EmpresaObservatorio; lineas: LineaSemana[] | null }[];
  mes: string;
  meses: { mes: string; texto: string }[];
  filasMes: {
    empresa: EmpresaObservatorio;
    cierre: LineaMes[] | null;
    /** Suma de sus semanas del mes, para quien aún no cierra. */
    semanas: Partial<Record<TipoServicio, Suma>>;
  }[];
  /** Recordatorios de la semana elegida. null = falta su migración en Supabase. */
  recordatorios: { modo: ModoRecordatorios; filas: FilaRecordatorio[] } | null;
}

const fechaAviso = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Tijuana",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** Empresas habilitadas (aunque no marquen sus tipos): si reportaron y qué avisos se les mandaron. */
async function cargarRecordatorios(
  semana: string,
  habilitadas: EmpresaObservatorio[],
  reportaron: Set<string>,
): Promise<DatosSecretaria["recordatorios"]> {
  const db = await clienteConSesion();
  const [obs, avisos] = await Promise.all([
    db.from("obs_empresas").select("empresa_id, recordatorios"),
    db
      .from("recordatorios_observatorio")
      .select("id, empresa_id, usuario, tipo, estado, error, prueba, fecha")
      .eq("semana", semana)
      .order("id"),
  ]);
  if (obs.error || avisos.error) {
    console.error("[observatorio] recordatorios:", obs.error ?? avisos.error);
    return null;
  }
  const activos = new Map(obs.data.map((o) => [o.empresa_id as string, o.recordatorios as boolean]));
  const enviados = avisos.data as (AvisoEnviado & { empresa_id: string })[];
  return {
    modo: modoRecordatorios(),
    filas: habilitadas.map((e) => ({
      id: e.id,
      nombre: e.nombre,
      reporto: reportaron.has(e.id),
      activos: activos.get(e.id) ?? true,
      avisos: enviados
        .filter((a) => a.empresa_id === e.id)
        .map(({ id, usuario, tipo, estado, error, prueba, fecha }) => ({
          id,
          usuario,
          tipo,
          estado,
          error,
          prueba,
          fecha: fechaAviso.format(new Date(fecha)),
        })),
    })),
  };
}

export async function cargarSecretaria(params: { semana?: string; mes?: string }): Promise<DatosSecretaria> {
  const db = await clienteConSesion();
  const hoy = hoyEnTijuana();
  const semana = elegirSemana(params.semana, hoy);
  const mes = elegirMes(params.mes, hoy);
  const recientes = semanasRecientes(hoy, SEMANAS_VISIBLES);
  const lunesConsultados = [...new Set([...recientes, semana])];
  // Semanas cuyo jueves cae en el mes.
  const desde = sumarDias(mesAFecha(mes), -3);
  const hasta = sumarDias(mesAFecha(sumarMeses(mes, 1)), -4);

  const [empresas, obs, semanas, delMes, meses] = await Promise.all([
    db.from("empresas").select("id, nombre").eq("activo", true).order("nombre"),
    db.from("obs_empresas").select("empresa_id, habilitada, tipos"),
    db.from("obs_semanas").select("*").in("semana", lunesConsultados),
    db.from("obs_semanas").select("*").gte("semana", desde).lte("semana", hasta),
    db.from("obs_meses").select("*").eq("mes", mesAFecha(mes)),
  ]);
  revisar(empresas, obs, semanas, delMes, meses);

  const config = new Map(
    ((obs.data ?? []) as { empresa_id: string; habilitada: boolean; tipos: string[] }[]).map((o) => [o.empresa_id, o]),
  );
  // Una empresa oculta del directorio sigue en el Observatorio si está habilitada.
  const nombres = new Map(((empresas.data ?? []) as { id: string; nombre: string }[]).map((e) => [e.id, e.nombre]));
  const faltantes = [...config.keys()].filter((id) => !nombres.has(id));
  if (faltantes.length) {
    const r = await db.from("empresas").select("id, nombre").in("id", faltantes);
    revisar(r);
    for (const e of (r.data ?? []) as { id: string; nombre: string }[]) nombres.set(e.id, e.nombre);
  }

  const lista: EmpresaObservatorio[] = [...nombres]
    .map(([id, nombre]) => ({
      id,
      nombre,
      habilitada: config.get(id)?.habilitada === true,
      tipos: ordenarTipos(config.get(id)?.tipos),
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const participantes = lista.filter((e) => e.habilitada && e.tipos.length);
  const ids = new Set(participantes.map((e) => e.id));

  const filasSem = ((semanas.data ?? []) as FilaSemanaDb[]).filter((f) => ids.has(f.empresa_id));
  const filasDelMes = ((delMes.data ?? []) as FilaSemanaDb[]).filter((f) => ids.has(f.empresa_id));
  const filasMeses = ((meses.data ?? []) as FilaMesDb[]).filter((f) => ids.has(f.empresa_id));

  const recordatorios = await cargarRecordatorios(
    semana,
    lista.filter((e) => e.habilitada),
    new Set(((semanas.data ?? []) as FilaSemanaDb[]).filter((f) => f.semana === semana).map((f) => f.empresa_id)),
  );

  const reportaron = (lunes: string) => new Set(filasSem.filter((f) => f.semana === lunes).map((f) => f.empresa_id)).size;

  return {
    hoy,
    empresas: lista,
    semana,
    semanas: recientes.map((lunes) => ({ lunes, texto: semanaTexto(lunes), reportaron: reportaron(lunes) })),
    filasSemana: participantes.map((empresa) => {
      const lineas = filasSem.filter((f) => f.empresa_id === empresa.id && f.semana === semana).map(aLineaSemana).sort(ordenTipo);
      return { empresa, lineas: lineas.length ? lineas : null };
    }),
    mes,
    meses: mesesCerrables(hoy).map((m) => ({ mes: m, texto: mesTexto(m) })),
    filasMes: participantes.map((empresa) => {
      const cierre = filasMeses.filter((f) => f.empresa_id === empresa.id).map(aLineaMes).sort(ordenTipo);
      return {
        empresa,
        cierre: cierre.length ? cierre : null,
        semanas: sumarSemanasDelMes(filasDelMes.filter((f) => f.empresa_id === empresa.id).map(aFilaSemana), mes),
      };
    }),
    recordatorios,
  };
}

// ─── Exportación (CSV) ─────────────────────────────────────────────────────

export async function cargarBase(base: "mensual" | "semanal") {
  const db = await clienteConSesion();
  const [filas, empresas] = await Promise.all([
    base === "mensual"
      ? db.from("obs_meses").select("*").order("mes").order("empresa_id")
      : db.from("obs_semanas").select("*").order("semana").order("empresa_id"),
    db.from("empresas").select("id, nombre"),
  ]);
  revisar(filas, empresas);
  const nombres = new Map(((empresas.data ?? []) as { id: string; nombre: string }[]).map((e) => [e.id, e.nombre]));
  return {
    filas: (filas.data ?? []) as ((FilaSemanaDb | FilaMesDb) & { actualizado_en: string })[],
    nombre: (id: string) => nombres.get(id) ?? id,
  };
}
