// Textos de fechas y enlaces del mapa.

import { DIAS_SIN_REPORTES } from "./datos";

/** "hoy", "ayer", "hace 5 días", "hace 3 meses". */
export function haceCuanto(fecha: string, ahora = Date.now()): string {
  const dias = Math.floor((ahora - new Date(fecha).getTime()) / 86_400_000);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 60) return `hace ${dias} días`;
  const meses = Math.round(dias / 30);
  return `hace ${meses} meses`;
}

/** Más de DIAS_SIN_REPORTES días sin que nadie lo reporte. */
export function sinReportesRecientes(ultimoReporte: string, ahora = Date.now()): boolean {
  return ahora - new Date(ultimoReporte).getTime() > DIAS_SIN_REPORTES * 86_400_000;
}

/** "Confirmado por 3 reportes" / "1 reporte". */
export function textoConfirmaciones(n: number): string {
  return n === 1 ? "1 reporte" : `Confirmado por ${n} reportes`;
}

/** Enlace wa.me con el PIN de bienvenida (número de México a 10 dígitos). */
export function enlaceWhatsappPin({
  nombre,
  whatsapp,
  pin,
  enlaceMapa,
  nuevo,
}: {
  nombre: string;
  whatsapp: string;
  pin: string;
  enlaceMapa: string;
  /** true = PIN regenerado; false = bienvenida. */
  nuevo: boolean;
}): string {
  const primerNombre = nombre.split(" ")[0] || nombre;
  const texto = nuevo
    ? `Hola ${primerNombre}, este es tu nuevo PIN del Mapa de Baches de la AATOPBC: ${pin}\n\n` +
      `Entra en ${enlaceMapa}, toca el menú → "Ya tengo PIN" y escribe tu WhatsApp y este PIN. El PIN anterior ya no sirve.`
    : `Hola ${primerNombre}, ¡bienvenido al Mapa de Baches de la AATOPBC!\n\n` +
      `Tu PIN es: ${pin}\n\n` +
      `1. Abre ${enlaceMapa}\n` +
      `2. Agrégala a tu pantalla de inicio (Android: menú ⋮ → "Agregar a la pantalla principal"; iPhone: Compartir → "Agregar a inicio") y ábrela desde ese ícono.\n` +
      `3. Toca el menú → "Ya tengo PIN" y escribe tu WhatsApp y este PIN (solo se pide una vez).\n` +
      `4. Cuando pases por un bache, toca "📍 Bache aquí".\n\n` +
      `No compartas tu PIN.`;
  return `https://wa.me/52${whatsapp}?text=${encodeURIComponent(texto)}`;
}

/** Abre el punto en Google Maps (app en el celular, web en la computadora). */
export function enlaceGoogleMaps(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}
