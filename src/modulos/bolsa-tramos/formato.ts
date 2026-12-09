// Fechas, precios, WhatsApp y textos de la Bolsa. Funciones puras: se usan en
// el servidor, en el navegador y en las pruebas (rutas relativas con .ts).

import { TIPOS_TRAMO, type Tramo } from "./datos.ts";

const ZONA = "America/Tijuana";

/** Fecha de hoy (YYYY-MM-DD) con la hora de Tijuana, no UTC. */
export function hoyEnTijuana(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);
}

export const estaVencido = (fecha: string, hoy: string) => fecha < hoy;

/** "mié, 10 dic" */
export function formatoFecha(fecha: string): string {
  const [a, m, d] = fecha.split("-").map(Number);
  if (!a || !m || !d) return fecha;
  return new Date(Date.UTC(a, m - 1, d)).toLocaleDateString("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** Hora sin segundos. */
export const hhmm = (hora: string | null | undefined) => (hora ?? "").slice(0, 5);

export const dinero = (n: number) =>
  n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

export const precioTexto = (precio: number | null) => (precio == null ? "A convenir" : dinero(precio));

/**
 * Número para wa.me: solo dígitos y con lada de país.
 * - 10 dígitos → se antepone 52 (México).
 * - 52 1 + 10 dígitos (formato anterior de celulares) → 52 + 10 dígitos.
 * - 11 a 13 dígitos → ya trae lada de país (p. ej. 1 para EUA).
 * Devuelve null si no es un número válido.
 */
export function normalizarWhatsapp(texto: string | null | undefined): string | null {
  const d = String(texto ?? "").replace(/\D/g, "");
  if (d.length === 10) return `52${d}`;
  if (d.length === 13 && d.startsWith("521")) return `52${d.slice(3)}`;
  if (d.length >= 11 && d.length <= 13) return d;
  return null;
}

/**
 * Ventana de tiempo en que la unidad está disponible:
 * "14:00 a 18:00", "desde 14:00" o "" si no se indicó.
 */
export function ventanaTexto(desde: string | null | undefined, hasta: string | null | undefined): string {
  const d = hhmm(desde);
  const h = hhmm(hasta);
  if (d && h) return `${d} a ${h}`;
  if (d) return `desde ${d}`;
  return "";
}

type Datos = Pick<
  Tramo,
  | "tipo"
  | "origen"
  | "destino"
  | "fecha"
  | "hora"
  | "horaHasta"
  | "unidad"
  | "capacidad"
  | "precio"
  | "negociable"
  | "notas"
  | "empresa"
  | "whatsapp"
>;

// Se abre api.whatsapp.com/send directo y no wa.me: al redirigir, wa.me cambia
// los emojis de 4 bytes (🚐 📅 🤝…) por "�".
const WHATSAPP = "https://api.whatsapp.com/send";

export function enlaceOferta(t: Datos): string {
  const texto = `Hola, vi tu tramo vacío ${t.origen} → ${t.destino} del ${formatoFecha(t.fecha)} en la Bolsa de Tramos Vacíos AATOPBC. Me interesa para ___ pasajeros. Te ofrezco $___ MXN. ¿Tenemos un acuerdo? 🤝`;
  return `${WHATSAPP}?phone=${t.whatsapp}&text=${encodeURIComponent(texto)}`;
}

/** El aviso para el grupo de socios de WhatsApp. */
export function textoGrupo(t: Datos): string {
  const ventana = ventanaTexto(t.hora, t.horaHasta);
  return [
    "🚐 TRAMO VACÍO DISPONIBLE · Bolsa AATOPBC",
    TIPOS_TRAMO[t.tipo]?.corto ?? "Tramo vacío",
    `${t.origen} → ${t.destino}`,
    `📅 ${formatoFecha(t.fecha)}`,
    ventana ? `🕑 Disponible ${ventana}` : "",
    `${t.unidad} · ${t.capacidad} pax`,
    `💲 ${t.precio != null ? `${dinero(t.precio)} MXN` : "Precio a convenir"}${t.negociable ? " (negociable)" : ""}`,
    t.notas ? `📝 ${t.notas}` : "",
    `Publica: ${t.empresa}`,
    `Hacer oferta: https://wa.me/${t.whatsapp}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export const enlaceGrupo = (texto: string) => `${WHATSAPP}?text=${encodeURIComponent(texto)}`;
