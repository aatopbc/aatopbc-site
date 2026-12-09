// Lo que se acepta al capturar. Se revisa en el servidor antes de escribir;
// la base vuelve a revisar semana, mes, tipos, cifras y permisos.

import { z } from "zod";

import { ESTADOS_CIFRA, FUENTES, LISTA_TIPOS, type LineaMes, type LineaSemana, type TipoServicio } from "./datos.ts";

/** Número entero desde un campo de texto ("1,200" → 1200). "" → null. */
const cifra = (max: number) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? String(v) : v.replace(/[,\s]/g, "")))
    .refine((v) => v === "" || /^\d+$/.test(v), "Solo números enteros, sin decimales.")
    .transform((v) => (v === "" ? null : Number(v)))
    .refine((v) => v === null || v <= max, `Máximo ${max.toLocaleString("es-MX")}.`);

const tipo = z.enum(LISTA_TIPOS as [TipoServicio, ...TipoServicio[]]);

export const esquemaTipos = z
  .array(tipo)
  .min(1, "Marca al menos un tipo de servicio.")
  .transform((l) => [...new Set(l)]);

/** Revisa servicios y personas de una línea y anota los errores por campo. */
function revisarCifras(
  l: { tipo: TipoServicio; servicios: number | null; personas: number | null },
  ctx: z.RefinementCtx,
) {
  if (l.servicios === null) ctx.addIssue({ code: "custom", path: ["servicios"], message: "Escribe los servicios (0 si no hubo)." });
  if (l.personas === null) ctx.addIssue({ code: "custom", path: ["personas"], message: "Escribe las personas (0 si no hubo)." });
  if (l.servicios === null || l.personas === null) return;
  if (l.servicios === 0 && l.personas > 0)
    ctx.addIssue({ code: "custom", path: ["servicios"], message: "Si atendiste personas, hubo al menos 1 servicio." });
  else if (l.personas < l.servicios)
    ctx.addIssue({ code: "custom", path: ["personas"], message: "Cada servicio tiene al menos 1 persona." });
}

const lineaSemana = z
  .object({ tipo, servicios: cifra(100000), personas: cifra(1000000), sinDato: z.boolean().default(false) })
  .superRefine((l, ctx) => {
    if (!l.sinDato) revisarCifras(l, ctx);
  })
  .transform(
    (l): LineaSemana =>
      l.sinDato ? { tipo: l.tipo, servicios: null, personas: null } : { tipo: l.tipo, servicios: l.servicios, personas: l.personas },
  );

const lineaMes = z
  .object({
    tipo,
    servicios: cifra(500000),
    personas: cifra(5000000),
    estado: z.enum(Object.keys(ESTADOS_CIFRA) as [keyof typeof ESTADOS_CIFRA], { error: "Elige el estado." }),
    fuente: z.enum(["", ...Object.keys(FUENTES)] as ["", ...(keyof typeof FUENTES)[]]).default(""),
  })
  .superRefine((l, ctx) => {
    if (l.estado === "sin_dato") return;
    revisarCifras(l, ctx);
    if (!l.fuente) ctx.addIssue({ code: "custom", path: ["fuente"], message: "¿De dónde sale la cifra?" });
  })
  .transform(
    (l): LineaMes =>
      l.estado === "sin_dato"
        ? { tipo: l.tipo, servicios: null, personas: null, estado: "sin_dato", fuente: "" }
        : { tipo: l.tipo, servicios: l.servicios, personas: l.personas, estado: l.estado, fuente: l.fuente },
  );

/** Una línea por cada tipo que ofrece la empresa, ni más ni menos. */
const completa =
  (tipos: TipoServicio[]) =>
  <T extends { tipo: TipoServicio }>(lineas: T[], ctx: z.RefinementCtx) => {
    const vistos = lineas.map((l) => l.tipo);
    if (vistos.length !== tipos.length || !tipos.every((t) => vistos.includes(t)))
      ctx.addIssue({ code: "custom", message: "Recarga la página: tus tipos de servicio cambiaron." });
  };

export const esquemaSemana = (tipos: TipoServicio[]) => z.array(lineaSemana).superRefine(completa(tipos));
export const esquemaCierre = (tipos: TipoServicio[]) => z.array(lineaMes).superRefine(completa(tipos));

/** Errores por campo: "tours.servicios" → mensaje. */
export function erroresPorCampo(error: z.ZodError, lineas: unknown): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const issue of error.issues) {
    const [i, campo] = issue.path;
    const t = Array.isArray(lineas) && typeof i === "number" ? (lineas[i] as { tipo?: string })?.tipo : undefined;
    const llave = t && campo ? `${t}.${String(campo)}` : "_";
    errores[llave] ??= issue.message;
  }
  return errores;
}
