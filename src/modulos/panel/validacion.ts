// Reglas de lo que una empresa puede guardar desde el panel. Se aplican en el
// servidor antes de escribir en la base (la base, además, tiene sus reglas).
// Todo es texto plano: el sitio nunca interpreta HTML de estos campos.

import { z } from "zod";

// Rutas relativas con .ts para que las pruebas también corran en Node.
import { categorias } from "../categorias/datos.ts";
import { destinos } from "../destinos/datos.ts";

export const CIUDADES = destinos.map((d) => d.nombre);
export const CATEGORIAS = categorias.map((c) => c.id);

/** Íconos que sabe dibujar la página de cada socio (socios/[slug]/page.tsx). */
export const ICONOS = [
  "truck", "handshake", "badge-check", "graduation-cap", "shield-check", "radar",
  "navigation", "languages", "award", "users", "route", "compass",
] as const;

// ─── Piezas ─────────────────────────────────────────────────────────────────

/** Texto de una línea, sin espacios sobrantes. */
const linea = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`);
const requerido = (max: number) => linea(max).min(1, "Este campo es obligatorio.");

/** Campo opcional: vacío → null. */
const opcional = <T extends z.ZodType<string>>(esquema: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), esquema.nullable());

const esWeb = (v: string) => {
  try {
    const u = new URL(v);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".");
  } catch {
    return false;
  }
};

const web = linea(300).refine(esWeb, "Debe ser una dirección que empiece con https://");

/** Enlace de un contacto extra: página web, teléfono o correo. */
const enlace = linea(300).refine(
  (v) => esWeb(v) || /^tel:\+?[\d\s()-]{7,}$/.test(v) || /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  "Usa https://…, tel:+52… o mailto:correo@…",
);

const correo = linea(254).email("Escribe un correo válido.");

/** Teléfono principal: se usa para llamar desde el sitio. */
const telefono = linea(40).regex(/^[\d\s()+.-]{7,}$/, "Solo números, espacios, paréntesis o guiones.");

/** WhatsApp como lo usa wa.me: solo dígitos con código de país (52…). */
const whatsapp = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .pipe(z.string().regex(/^\d{10,15}$/, "Escribe el número con código de país, por ejemplo 5216861234567."));

// ─── Contacto (/panel/contacto) ─────────────────────────────────────────────

/** Teléfono de una persona del equipo: se muestra como texto, puede llevar notas («· Oficina …»). */
const telefonoConNotas = linea(80).refine((v) => (v.match(/\d/g) ?? []).length >= 7, "Incluye al menos un número de teléfono.");

export const miembroEquipo = z.object({
  id: z.uuid().optional(),
  nombre: requerido(80),
  puesto: requerido(80),
  telefono: opcional(telefonoConNotas),
  email: opcional(correo),
});

export const contactoExtra = z.object({
  id: z.uuid().optional(),
  etiqueta: requerido(40),
  valor: requerido(120),
  href: opcional(enlace),
});

export const datosContacto = z.object({
  contacto_principal: requerido(80),
  ciudad: z.enum(CIUDADES as [string, ...string[]], { error: "Elige una ciudad de la lista." }),
  telefono,
  whatsapp,
  email: opcional(correo),
  web: opcional(web),
  facebook: opcional(web),
  instagram: opcional(web),
  equipo: z.array(miembroEquipo).max(15, "Máximo 15 personas."),
  canales: z.array(contactoExtra).max(10, "Máximo 10 contactos extra."),
});

export type DatosContacto = z.infer<typeof datosContacto>;

// ─── Ficha (/panel/ficha) ───────────────────────────────────────────────────

export const datosFicha = z.object({
  eslogan: opcional(linea(120)),
  bio: z.array(requerido(1500)).max(6, "Máximo 6 párrafos."),
  anios_experiencia: opcional(linea(60)),
  segmentos: z.array(requerido(80)).max(8, "Máximo 8 segmentos."),
  diferenciadores: z
    .array(
      z.object({
        icono: z.enum(ICONOS),
        titulo: requerido(60),
        texto: requerido(300),
      }),
    )
    .max(12, "Máximo 12 diferenciadores."),
  cobertura: z
    .array(
      z.object({
        titulo: requerido(60),
        items: z.array(requerido(80)).min(1, "Agrega al menos un lugar.").max(30),
      }),
    )
    .max(8, "Máximo 8 grupos."),
  direccion: opcional(linea(250)),
  categorias: z
    .array(z.enum(CATEGORIAS as [string, ...string[]]))
    .min(1, "Elige al menos una categoría.")
    .max(CATEGORIAS.length),
});

export type DatosFicha = z.infer<typeof datosFicha>;

// ─── Productos (/panel/productos) ───────────────────────────────────────────

/** Texto de varios renglones (descripción, incluye): se respetan los saltos de línea. */
const parrafos = (max: number) =>
  z.string().transform((v) => v.replace(/\r\n/g, "\n").trim()).pipe(z.string().max(max, `Máximo ${max} caracteres.`));

export const datosProducto = z.object({
  nombre: requerido(120),
  descripcion: parrafos(3000).pipe(z.string().min(1, "Escribe una descripción.")),
  categorias: z
    .array(z.enum(CATEGORIAS as [string, ...string[]]))
    .min(1, "Elige al menos una categoría.")
    .max(CATEGORIAS.length),
  capacidad: opcional(linea(40)),
  cobertura: opcional(linea(150)),
  duracion: opcional(linea(60)),
  precio: opcional(linea(80)),
  incluye: opcional(parrafos(2000)),
});

export type DatosProducto = z.infer<typeof datosProducto>;

// ─── Imágenes ───────────────────────────────────────────────────────────────

export const TIPOS_IMAGEN: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export const MAX_IMAGEN = 4 * 1024 * 1024;

export function revisarImagen(archivo: File): string | null {
  if (!TIPOS_IMAGEN[archivo.type]) return "La imagen debe ser JPG, PNG o WebP.";
  if (archivo.size > MAX_IMAGEN) return "La imagen pesa más de 4 MB.";
  return null;
}

/** Errores de zod → { "equipo.0.nombre": "Este campo es obligatorio." } */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const fuera: Record<string, string> = {};
  for (const e of error.issues) {
    const clave = e.path.join(".");
    if (!fuera[clave]) fuera[clave] = e.message;
  }
  return fuera;
}

// ─── Administración (/panel/admin) ─────────────────────────────────────────

/** Correo con el que una empresa entra al panel. */
export const correoAcceso = z.string().trim().toLowerCase().pipe(correo);

export const datosEmpresaAdmin = z.object({
  nombre: requerido(80).min(2, "Escribe el nombre completo."),
  activo: z.boolean(),
});

export const empresaNueva = z.object({
  nombre: requerido(80).min(2, "Escribe el nombre completo."),
  ciudad: z.enum(CIUDADES as [string, ...string[]], { error: "Elige una ciudad de la lista." }),
  contacto: requerido(80),
  email: correoAcceso,
});

/** «Border Tours & Transfers» → «border-tours-transfers»: la dirección de su página. */
export function slugDe(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
