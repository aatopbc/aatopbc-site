// Validación de lo que llega del formulario de registro y del login.

import { z } from "zod";

/**
 * Deja solo los 10 dígitos del número. Acepta espacios, guiones y la lada
 * del país (+52 o 521) que a veces se copia de WhatsApp.
 */
export function normalizarWhatsapp(texto: unknown): string {
  let d = String(texto ?? "").replace(/\D/g, "");
  if (d.length === 13 && d.startsWith("521")) d = d.slice(3);
  else if (d.length === 12 && d.startsWith("52")) d = d.slice(2);
  return d;
}

const whatsapp = z
  .unknown()
  .transform(normalizarWhatsapp)
  .pipe(z.string().regex(/^[0-9]{10}$/, "Escribe tu WhatsApp a 10 dígitos."));

const texto = (min: number, max: number, mensaje: string) =>
  z
    .string({ error: mensaje })
    .transform((s) => s.trim().replace(/\s+/g, " "))
    .pipe(z.string().min(min, mensaje).max(max, mensaje));

export const esquemaRegistro = z.object({
  nombre: texto(2, 80, "Escribe tu nombre (2 a 80 letras)."),
  empresa: texto(2, 120, "Escribe el nombre de tu empresa."),
  whatsapp,
});

export const esquemaLogin = z.object({
  whatsapp,
  pin: z.string({ error: "El PIN son 6 dígitos." }).regex(/^[0-9]{6}$/, "El PIN son 6 dígitos."),
});

/** Primer mensaje de error, para mostrarlo tal cual en el formulario. */
export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisa los datos.";
}
