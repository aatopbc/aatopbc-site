import { z } from "zod";

import { METODOS, REGIMENES, USOS_CFDI } from "./datos";

const texto = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`);

export const esquemaComprobante = z.object({
  monto: z.coerce
    .number({ error: "Escribe el monto que pagaste." })
    .positive("Escribe el monto que pagaste.")
    .max(1_000_000, "Revisa el monto.")
    .refine((n) => Math.round(n * 100) === n * 100, "Máximo dos decimales."),
  fecha_pago: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige la fecha del pago."),
  metodo: z.enum(Object.keys(METODOS) as [keyof typeof METODOS, ...(keyof typeof METODOS)[]], {
    error: "Elige cómo pagaste.",
  }),
  referencia: texto(80).optional().transform((v) => v || null),
});

export const esquemaFiscal = z.object({
  rfc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/, "El RFC tiene 12 caracteres (empresa) o 13 (persona física), sin guiones."),
  razon_social: texto(250).min(1, "Escribe la razón social.").transform((v) => v.toUpperCase()),
  regimen: z.enum(Object.keys(REGIMENES) as [string, ...string[]], { error: "Elige el régimen fiscal." }),
  cp: z.string().trim().regex(/^\d{5}$/, "El código postal tiene 5 dígitos."),
  uso_cfdi: z.enum(Object.keys(USOS_CFDI) as [string, ...string[]], { error: "Elige el uso del CFDI." }),
  email_facturas: z.email("Escribe un correo válido.").trim().toLowerCase().max(254),
});

export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const i of error.issues) {
    const campo = String(i.path[0] ?? "_");
    errores[campo] ??= i.message;
  }
  return errores;
}
