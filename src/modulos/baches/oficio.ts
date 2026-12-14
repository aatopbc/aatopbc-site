// Oficio mensual de baches para la Secretaría de Turismo: el corte de un mes
// (hora de Tijuana), agrupado por municipio y carretera. Sin diseño: la
// página está en src/app/panel/baches/oficio/page.tsx.

import { textoCarretera } from "./lugar.ts";

export const ZONA = "America/Tijuana";
/** Desde cuántos reportes un bache cuenta como grave en el resumen. */
export const REPORTES_GRAVE = 4;

/** Lo que el oficio necesita de cada bache (BacheAdmin cumple con esto). */
export interface BacheOficio {
  id: string;
  lat: number;
  lng: number;
  confirmaciones: number;
  estado: "activo" | "eliminado" | "reparado";
  primer_reporte_en: string;
  ultimo_reporte_en: string;
  reparado_en?: string | null;
  via?: string | null;
  clave?: string | null;
  municipio?: string | null;
}

export interface FilaOficio extends BacheOficio {
  /** Días entre el primer reporte y el corte (o la reparación). */
  dias: number;
  carretera: string;
}

export interface GrupoOficio {
  municipio: string;
  carretera: string;
  filas: FilaOficio[];
}

export interface Oficio {
  mes: string; // "2026-12"
  /** Último instante del mes (hora de Tijuana), en ISO. */
  corte: string;
  folio: string;
  nuevos: FilaOficio[];
  pendientes: GrupoOficio[];
  reparados: FilaOficio[];
  resumen: { pendientes: number; nuevos: number; graves: number; masAntiguo: number; reparados: number };
}

const DIA = 86_400_000;
const SIN_MUNICIPIO = "Sin municipio identificado";
const SIN_CARRETERA = "Vía sin nombre";

/** Diferencia en minutos entre la hora de Tijuana y UTC en ese instante (-480 o -420). */
function desfaseTijuana(instante: number): number {
  const parte = new Intl.DateTimeFormat("en-US", { timeZone: ZONA, timeZoneName: "longOffset" })
    .formatToParts(new Date(instante))
    .find((p) => p.type === "timeZoneName")?.value; // "GMT-08:00"
  const m = parte?.match(/GMT([+-])(\d{2}):(\d{2})/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : -480;
}

/** Medianoche del día 1 de ese mes en Tijuana, como instante UTC. */
function inicioDeMes(anio: number, mes: number): number {
  const aproximado = Date.UTC(anio, mes - 1, 1, 8); // medianoche con -08:00
  return Date.UTC(anio, mes - 1, 1) - desfaseTijuana(aproximado) * 60_000;
}

/** "2026-12" si es válido; null si no. */
export function leerMes(texto: string | undefined): string | null {
  const m = texto?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  return m && Number(m[1]) >= 2026 && Number(m[1]) <= 2100 ? texto! : null;
}

/** El mes que acaba de cerrar (el oficio se hace a principios del siguiente). */
export function mesAnterior(ahora = Date.now()): string {
  const [a, m] = new Intl.DateTimeFormat("sv-SE", { timeZone: ZONA, year: "numeric", month: "2-digit" })
    .format(new Date(ahora))
    .split("-")
    .map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

/** Inicio y fin del mes en hora de Tijuana: [desde, hasta) en milisegundos. */
export function rangoDelMes(mes: string): { desde: number; hasta: number } {
  const [a, m] = mes.split("-").map(Number);
  return { desde: inicioDeMes(a, m), hasta: m === 12 ? inicioDeMes(a + 1, 1) : inicioDeMes(a, m + 1) };
}

/** "diciembre de 2026". */
export function nombreDelMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(a, m - 1, 15)),
  );
}

export const folioDelMes = (mes: string) => `AATOPBC/BACHES/${mes}`;

const porDias = (a: FilaOficio, b: FilaOficio) => b.dias - a.dias || b.confirmaciones - a.confirmaciones;

/**
 * Arma el corte del mes:
 * - pendientes: reportados antes del cierre y sin reparar a esa fecha
 *   (activos, o reparados después del cierre), por municipio y carretera;
 * - nuevos: su primer reporte fue en el mes;
 * - reparados: se marcaron reparados en el mes.
 * Los eliminados (falsos o duplicados) no salen nunca.
 */
export function armarOficio(baches: BacheOficio[], mes: string): Oficio {
  const { desde, hasta } = rangoDelMes(mes);
  const fila = (b: BacheOficio, hastaCuando: number): FilaOficio => ({
    ...b,
    dias: Math.max(0, Math.floor((hastaCuando - new Date(b.primer_reporte_en).getTime()) / DIA)),
    carretera: textoCarretera({ via: b.via ?? null, clave: b.clave ?? null }) || SIN_CARRETERA,
  });

  const validos = baches.filter((b) => b.estado !== "eliminado");
  const pendientes = validos
    .filter((b) => {
      const primero = new Date(b.primer_reporte_en).getTime();
      const reparado = b.reparado_en ? new Date(b.reparado_en).getTime() : null;
      return primero < hasta && (b.estado === "activo" || (reparado !== null && reparado >= hasta));
    })
    .map((b) => fila(b, hasta));
  const nuevos = pendientes
    .filter((b) => new Date(b.primer_reporte_en).getTime() >= desde)
    .sort((a, b) => b.confirmaciones - a.confirmaciones);
  const reparados = validos
    .filter((b) => {
      const r = b.reparado_en ? new Date(b.reparado_en).getTime() : null;
      return b.estado === "reparado" && r !== null && r >= desde && r < hasta;
    })
    .map((b) => fila(b, new Date(b.reparado_en!).getTime()))
    .sort(porDias);

  const grupos = new Map<string, GrupoOficio>();
  for (const f of pendientes) {
    const municipio = f.municipio || SIN_MUNICIPIO;
    const llave = `${municipio}\u0000${f.carretera}`;
    if (!grupos.has(llave)) grupos.set(llave, { municipio, carretera: f.carretera, filas: [] });
    grupos.get(llave)!.filas.push(f);
  }
  const ordenados = [...grupos.values()]
    .map((g) => ({ ...g, filas: g.filas.sort(porDias) }))
    .sort(
      (a, b) =>
        Number(a.municipio === SIN_MUNICIPIO) - Number(b.municipio === SIN_MUNICIPIO) ||
        a.municipio.localeCompare(b.municipio, "es") ||
        b.filas.length - a.filas.length ||
        a.carretera.localeCompare(b.carretera, "es"),
    );

  return {
    mes,
    corte: new Date(hasta - 1).toISOString(),
    folio: folioDelMes(mes),
    nuevos,
    pendientes: ordenados,
    reparados,
    resumen: {
      pendientes: pendientes.length,
      nuevos: nuevos.length,
      graves: pendientes.filter((b) => b.confirmaciones >= REPORTES_GRAVE).length,
      masAntiguo: pendientes.reduce((max, b) => Math.max(max, b.dias), 0),
      reparados: reparados.length,
    },
  };
}
