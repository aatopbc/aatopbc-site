// Lo que se acepta al guardar una unidad. Se revisa en el servidor antes de
// escribir; la base vuelve a revisar los datos y los permisos.

import { z } from "zod";

import { CAPACIDAD_MAXIMA, LISTA_PLACAS, LISTA_TIPOS, MAXIMO_IGUALES } from "./datos.ts";

/** Número entero escrito en un campo de texto. */
const entero = (vacio: string, max: number, mensajeMax: string) =>
  z
    .string()
    .trim()
    .min(1, vacio)
    .regex(/^\d+$/, "Escribe un número entero.")
    .transform(Number)
    .pipe(z.number().min(1, "Mínimo 1.").max(max, mensajeMax));

export const esquemaUnidad = z
  .object({
    tipo: z.enum(LISTA_TIPOS, { error: "Elige el tipo de unidad." }),
    otroTipo: z.string().trim().max(40, "Máximo 40 caracteres.").default(""),
    capacidad: entero("Escribe la capacidad.", CAPACIDAD_MAXIMA, `Máximo ${CAPACIDAD_MAXIMA} pasajeros.`),
    placas: z
      .array(z.enum(LISTA_PLACAS), { error: "Marca qué placas tiene." })
      .min(1, "Marca al menos un tipo de placas."),
    cruza: z.enum(["si", "no"], { error: "Indica si cruza a Estados Unidos." }).transform((c) => c === "si"),
  })
  .refine((u) => u.tipo !== "otro" || u.otroTipo.length >= 2, {
    path: ["otroTipo"],
    message: "Escribe qué unidad es.",
  })
  // Lo escrito en "¿Cuál?" no cuenta si después se eligió otro tipo.
  .transform((u) => ({ ...u, otroTipo: u.tipo === "otro" ? u.otroTipo : "" }));

export const esquemaIguales = entero("Escribe cuántas son.", MAXIMO_IGUALES, `Máximo ${MAXIMO_IGUALES} a la vez.`);

export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const i of error.issues) errores[String(i.path[0] ?? "general")] ??= i.message;
  return errores;
}
