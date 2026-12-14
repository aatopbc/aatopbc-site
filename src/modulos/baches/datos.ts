// Reglas y textos del Mapa de Baches que comparten el servidor y el navegador.
// Las mismas reglas viven en la base (supabase/migrations/20261214000000_baches.sql):
// si cambias una aquí, cámbiala allá.

/** Cookie con la sesión del operador (httpOnly, firmada por el servidor). */
export const COOKIE_SESION = "baches_sesion";
/** El operador pone su PIN una vez y el celular queda con la sesión iniciada. */
export const SESION_DIAS = 180;

/** Precisión del GPS (metros): peor que esto no se envía. */
export const PRECISION_MAX_M = 50;
/** Un reporte a esta distancia de un bache activo se suma a ese bache. */
export const RADIO_AGRUPAR_M = 50;

/** PIN equivocados antes del bloqueo y duración del bloqueo. */
export const INTENTOS_MAX = 5;
export const BLOQUEO_MINUTOS = 15;

/**
 * Baches reparados (desarrollado, apagado hasta que la AATOPBC lo active en
 * /panel/baches). Con estos votos de operadores distintos sale del mapa.
 * El mismo número vive en baches_votar_reparado()
 * (supabase/migrations/20261215000000_baches_reparados.sql).
 */
export const VOTOS_REPARADO = 2;
/** Con la opción activa, un bache sin reportes en estos días se ve tenue. */
export const DIAS_SIN_REPORTES = 90;

/** Opción del formulario para quien no es de una empresa socia. */
export const EMPRESA_OTRA = "Otra";

/** Un bache como lo ve cualquiera (vista `baches_publicos`). */
export interface BachePublico {
  id: string;
  lat: number;
  lng: number;
  confirmaciones: number;
  primer_reporte_en: string;
  ultimo_reporte_en: string;
  /** Operadores que dicen que ya lo repararon (0 si la opción está apagada). */
  votos_reparado?: number;
}

/** Color del marcador según cuántos operadores lo han reportado. */
export function colorBache(confirmaciones: number): { relleno: string; texto: string } {
  if (confirmaciones >= 4) return { relleno: "#DC2626", texto: "4 o más reportes" };
  if (confirmaciones >= 2) return { relleno: "#F97316", texto: "2 a 3 reportes" };
  return { relleno: "#FACC15", texto: "1 reporte" };
}

/** Centro y zoom iniciales: el norte de Baja California. */
export const CENTRO_INICIAL: [number, number] = [31.6, -116.0];
export const ZOOM_INICIAL = 7;
/** Cada cuánto se vuelven a pedir los baches con el mapa abierto. */
export const RECARGA_SEGUNDOS = 15;

/** Lo que el navegador sabe del operador con sesión. Nunca su WhatsApp ni su PIN. */
export interface OperadorPublico {
  nombre: string;
  empresa: string;
}

/**
 * Códigos que lanzan las funciones de la base (`baches:<código>`) y el texto
 * que ve la persona.
 */
export const MENSAJES_ERROR: Record<string, string> = {
  ya_solicitado: "Ese WhatsApp ya tiene una solicitud. Te enviaremos tu PIN cuando se apruebe.",
  ya_activo: "Ese WhatsApp ya está dado de alta. Entra con tu PIN.",
  dado_de_baja: "Ese WhatsApp fue dado de baja. Escríbele a la AATOPBC si necesitas volver.",
  operador_inactivo: "Tu acceso ya no está activo. Escríbele a la AATOPBC.",
  fuera_de_zona: "Tu ubicación está fuera de Baja California.",
  gps_debil: "Señal GPS débil, espera unos segundos.",
  limite_diario: "Llegaste al máximo de 60 reportes en 24 horas.",
  reparados_inactivo: "Esta opción todavía no está activa.",
  bache_no_activo: "Ese bache ya no está en el mapa.",
};

/** Saca el código `baches:<código>` del mensaje de error de Supabase. */
export function codigoDeError(mensaje: string | undefined): string | null {
  const m = mensaje?.match(/baches:([a-z_]+)/);
  return m ? m[1] : null;
}
