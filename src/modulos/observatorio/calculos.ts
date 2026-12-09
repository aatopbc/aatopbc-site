// Sumas y semáforo del Observatorio. Funciones puras (rutas relativas con .ts).

import { LISTA_TIPOS, type LineaMes, type LineaSemana, type TipoServicio } from "./datos.ts";
import { mesDeSemana, mesTexto } from "./fechas.ts";

export interface FilaSemana extends LineaSemana {
  semana: string;
}

export interface Suma {
  servicios: number;
  personas: number;
  /** Semanas (o empresas) con cifra. */
  conDato: number;
  /** Semanas (o empresas) marcadas "sin dato". */
  sinDato: number;
}

const vacia = (): Suma => ({ servicios: 0, personas: 0, conDato: 0, sinDato: 0 });

function sumar(lineas: LineaSemana[]): Partial<Record<TipoServicio, Suma>> {
  const r: Partial<Record<TipoServicio, Suma>> = {};
  for (const l of lineas) {
    const s = (r[l.tipo] ??= vacia());
    if (l.servicios === null || l.personas === null) s.sinDato++;
    else {
      s.servicios += l.servicios;
      s.personas += l.personas;
      s.conDato++;
    }
  }
  return r;
}

/** Suma de las semanas que pertenecen a un mes (YYYY-MM), por tipo. */
export const sumarSemanasDelMes = (filas: FilaSemana[], mes: string) =>
  sumar(filas.filter((f) => mesDeSemana(f.semana) === mes));

/** Totales por tipo de varias empresas; conDato y sinDato cuentan empresas. */
export const totalesPorTipo = (lineas: LineaSemana[]) => sumar(lineas);

/** Total de todos los tipos. */
export function granTotal(porTipo: Partial<Record<TipoServicio, Suma>>): Suma {
  const t = vacia();
  for (const tipo of LISTA_TIPOS) {
    const s = porTipo[tipo];
    if (!s) continue;
    t.servicios += s.servicios;
    t.personas += s.personas;
    t.conDato += s.conDato;
    t.sinDato += s.sinDato;
  }
  return t;
}

/** Porcentaje (0–100) de personas del mes que vienen de registros. null si no hay cifras. */
export function porcentajeRegistro(lineas: LineaMes[]): number | null {
  let total = 0;
  let registro = 0;
  for (const l of lineas) {
    if (l.personas === null) continue;
    total += l.personas;
    if (l.estado === "registro") registro += l.personas;
  }
  return total ? Math.round((registro / total) * 100) : null;
}

export type Color = "verde" | "ambar" | "rojo";

/** Semáforo de participación: 70% o más verde; 50% o más ámbar. */
export function semaforo(reportaron: number, esperadas: number): Color {
  if (!esperadas) return "rojo";
  const p = reportaron / esperadas;
  return p >= 0.7 ? "verde" : p >= 0.5 ? "ambar" : "rojo";
}

export const numero = (n: number) => n.toLocaleString("es-MX");

/** Frase para difusión con los totales agregados del mes. */
export function fraseDifusion(mes: string, empresas: number, servicios: number, personas: number, registro: number | null) {
  const nombre = mesTexto(mes).split(" ")[0];
  const base = `En ${nombre}, ${empresas === 1 ? "1 empresa de la AATOPBC reportó" : `${empresas} empresas de la AATOPBC reportaron`} ${numero(servicios)} servicios y ${numero(personas)} atenciones en Baja California.`;
  return registro === null ? base : `${base} El ${registro}% de la cifra proviene de registros.`;
}
