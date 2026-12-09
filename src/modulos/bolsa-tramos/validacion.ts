// Lo que se acepta al publicar un tramo. Se revisa en el servidor antes de
// escribir; la base vuelve a revisar fecha, zonas, empresa y permisos.

import { z } from "zod";

import { ESTATUS, TIPOS_TRAMO, UNIDADES } from "./datos.ts";
import { normalizarWhatsapp } from "./formato.ts";

const texto = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`);

/** HH:MM opcional ("" → null); acepta segundos y los quita. */
const hora = () =>
  z
    .string()
    .trim()
    .default("")
    .transform((h) => h.slice(0, 5))
    .refine((h) => h === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(h), "Hora no válida.")
    .transform((h) => (h === "" ? null : h));

export function esquemaTramo(hoy: string, zonas: string[]) {
  const enCatalogo = (v: string) => zonas.some((z) => z.toLowerCase() === v.toLowerCase());
  return z
    .object({
      tipo: z.enum(Object.keys(TIPOS_TRAMO) as [keyof typeof TIPOS_TRAMO], { error: "Elige el tipo de tramo." }),
      origen: texto(80).min(1, "Elige de dónde sale.").refine(enCatalogo, "Elige una zona de la lista."),
      destino: texto(80).min(1, "Elige a dónde llega.").refine(enCatalogo, "Elige una zona de la lista."),
      fecha: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Elige la fecha.")
        .refine((f) => f >= hoy, "La fecha ya pasó."),
      hora: hora(),
      hora_hasta: hora(),
      unidad: z.enum(UNIDADES, { error: "Elige el tipo de unidad." }),
      capacidad: z.coerce
        .number({ error: "Escribe la capacidad." })
        .int("Sin decimales.")
        .min(1, "Mínimo 1 pasajero.")
        .max(60, "Máximo 60 pasajeros."),
      precio: z
        .union([z.literal(""), z.null(), z.coerce.number()])
        .transform((p) => (p === "" || p == null ? null : p))
        .refine((p) => p == null || (Number.isInteger(p) && p >= 0 && p <= 1_000_000), "Precio no válido."),
      negociable: z.boolean(),
      whatsapp: z
        .string()
        .transform((t, ctx) => {
          const n = normalizarWhatsapp(t);
          if (!n) {
            ctx.addIssue({
              code: "custom",
              message: "10 dígitos, o con lada de país (ej. 52 686 123 4567).",
            });
            return z.NEVER;
          }
          return n;
        }),
      notas: texto(300).default(""),
    })
    .refine((t) => t.origen.toLowerCase() !== t.destino.toLowerCase(), {
      path: ["destino"],
      message: "El origen y el destino no pueden ser iguales.",
    })
    .refine((t) => !t.hora_hasta || t.hora, {
      path: ["hora"],
      message: "Indica desde qué hora está disponible.",
    })
    .refine((t) => !t.hora_hasta || !t.hora || t.hora_hasta > t.hora, {
      path: ["hora_hasta"],
      message: "La hora final debe ser después de la inicial.",
    });
}

export type DatosTramo = z.output<ReturnType<typeof esquemaTramo>>;

export const esquemaEstatus = z.enum(ESTATUS);

export const esquemaZonas = z
  .array(
    z.object({
      region: z.string().trim().min(1).max(60),
      nombre: z.string().trim().min(1).max(80),
    }),
  )
  .min(2, "Deja al menos dos zonas.")
  .refine(
    (l) => new Set(l.map((z) => z.nombre.toLowerCase())).size === l.length,
    "Hay zonas repetidas.",
  );

export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const i of error.issues) {
    const campo = String(i.path[0] ?? "general");
    errores[campo] ??= i.message;
  }
  return errores;
}
