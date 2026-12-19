// Semanas y meses del Observatorio. Funciones puras: se usan en el servidor,
// en el navegador y en las pruebas (rutas relativas con .ts).
//
// - Una semana va de lunes a domingo y se identifica por su lunes (YYYY-MM-DD).
// - Un mes se identifica como YYYY-MM.
// - Una semana pertenece al mes donde cae su jueves (donde están la mayoría
//   de sus días), igual que las semanas ISO.

/** Primera semana que se puede capturar (incluye el 1 de enero de 2026). */
export const PRIMERA_SEMANA = "2025-12-29";
/** Primer mes con cierre (para recuperar el cierre 2026). */
export const PRIMER_MES = "2026-01";

const aFecha = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
};
const aTexto = (d: Date) => d.toISOString().slice(0, 10);

export function sumarDias(fecha: string, dias: number): string {
  const d = aFecha(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return aTexto(d);
}

/** Lunes de la semana de una fecha. */
export function lunesDe(fecha: string): string {
  const dia = aFecha(fecha).getUTCDay(); // 0 = domingo
  return sumarDias(fecha, -((dia + 6) % 7));
}

export const esLunes = (f: string) => /^\d{4}-\d{2}-\d{2}$/.test(f) && aFecha(f).getUTCDay() === 1;

/** La semana que se captura hoy: la anterior a la actual. */
export const semanaACapturar = (hoy: string) => sumarDias(lunesDe(hoy), -7);

/** La semana en curso (todavía no termina). */
export const semanaEnCurso = (hoy: string) => lunesDe(hoy);

/** Semana dentro del Observatorio, terminada o en curso (nunca futura). */
export const semanaValida = (lunes: string, hoy: string) =>
  esLunes(lunes) && lunes >= PRIMERA_SEMANA && lunes <= semanaEnCurso(hoy);

/**
 * Las últimas n semanas, de la más reciente a la más antigua. Con `enCurso`
 * la primera es la semana actual; si no, solo semanas terminadas.
 */
export function semanasRecientes(hoy: string, n: number, enCurso = false): string[] {
  const lista: string[] = [];
  const primera = enCurso ? semanaEnCurso(hoy) : semanaACapturar(hoy);
  for (let s = primera; lista.length < n && s >= PRIMERA_SEMANA; s = sumarDias(s, -7)) lista.push(s);
  return lista;
}

/** "1 al 7 dic" o "29 dic al 4 ene". */
export function semanaTexto(lunes: string): string {
  const domingo = sumarDias(lunes, 6);
  const dia = (f: string) => aFecha(f).getUTCDate();
  const mes = (f: string) => aFecha(f).toLocaleDateString("es-MX", { month: "short", timeZone: "UTC" }).replace(".", "");
  return mes(lunes) === mes(domingo)
    ? `${dia(lunes)} al ${dia(domingo)} ${mes(domingo)}`
    : `${dia(lunes)} ${mes(lunes)} al ${dia(domingo)} ${mes(domingo)}`;
}

/** Mes (YYYY-MM) al que pertenece una semana: el de su jueves. */
export const mesDeSemana = (lunes: string) => sumarDias(lunes, 3).slice(0, 7);

export const mesActual = (hoy: string) => hoy.slice(0, 7);

export function sumarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return aTexto(d).slice(0, 7);
}

/** El mes que se cierra hoy: el anterior. */
export const mesACerrar = (hoy: string) => sumarMeses(mesActual(hoy), -1);

export const mesValido = (mes: string, hoy: string) =>
  /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) && mes >= PRIMER_MES && mes <= mesACerrar(hoy);

/** Meses que ya se pueden cerrar, del más reciente a enero de 2026. */
export function mesesCerrables(hoy: string): string[] {
  const lista: string[] = [];
  for (let m = mesACerrar(hoy); m >= PRIMER_MES; m = sumarMeses(m, -1)) lista.push(m);
  return lista;
}

/** "noviembre 2026" */
export function mesTexto(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, 1)).toLocaleDateString("es-MX", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).replace(" de ", " ");
}

/** Primer día del mes, como lo guarda la base. */
export const mesAFecha = (mes: string) => `${mes}-01`;
