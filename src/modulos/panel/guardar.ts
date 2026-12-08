"use server";

import { revalidatePath, updateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";

import { ETIQUETA_DATOS } from "@/compartido/datos-sitio";
import { clienteConSesion } from "@/compartido/supabase/servidor";
import type { FilaContacto } from "@/compartido/supabase/mapeo";

import { avisarCambios, type Cambio } from "./aviso";
import { cargarEmpresaEditable, type EmpresaEditable } from "./datos-panel";
import { obtenerSesion } from "./sesion";
import {
  TIPOS_IMAGEN,
  datosContacto,
  datosFicha,
  erroresPorCampo,
  revisarImagen,
  type DatosContacto,
} from "./validacion";

export interface ResultadoGuardar {
  estado: "guardado" | "error";
  mensaje: string;
  errores?: Record<string, string>;
  /** Los datos como quedaron en la base (con los id de los contactos nuevos). */
  datos?: EmpresaEditable;
}

const SITIO = "https://aatopbc.com";

const ETIQUETAS: Record<string, string> = {
  contacto_principal: "Contacto principal",
  ciudad: "Ciudad",
  telefono: "Teléfono",
  whatsapp: "WhatsApp",
  email: "Correo",
  web: "Sitio web",
  facebook: "Facebook",
  instagram: "Instagram",
  logo: "Logo",
  equipo: "Equipo",
  canales: "Contactos extra",
  eslogan: "Eslogan",
  bio: "Descripción",
  anios_experiencia: "Años de experiencia",
  segmentos: "Segmentos",
  diferenciadores: "Diferenciadores",
  cobertura: "Cobertura",
  direccion: "Dirección",
  categorias: "Categorías",
};

/** Valor legible para el aviso por correo. */
function legible(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.map(legible).join(" | ");
  if (typeof v === "object") return Object.values(v as object).map(legible).filter(Boolean).join(" · ");
  return String(v);
}

function compararCampos(antes: Record<string, unknown>, despues: Record<string, unknown>): Cambio[] {
  return Object.keys(despues)
    .filter((k) => JSON.stringify(antes[k] ?? null) !== JSON.stringify(despues[k] ?? null))
    .map((k) => ({ campo: ETIQUETAS[k] ?? k, antes: legible(antes[k]), despues: legible(despues[k]) }));
}

async function empresaDeLaSesion() {
  const sesion = await obtenerSesion();
  if (!sesion) return { error: "Tu sesión terminó. Vuelve a entrar al panel." } as const;
  if (!sesion.empresa) return { error: "Tu correo no está ligado a ninguna empresa." } as const;
  return { sesion, empresa: sesion.empresa } as const;
}

function leerJson(datos: FormData): unknown {
  try {
    return JSON.parse(String(datos.get("datos") ?? "{}"));
  } catch {
    return {};
  }
}

function publicar(slug: string) {
  updateTag(ETIQUETA_DATOS);
  revalidatePath("/", "layout");
  return `${SITIO}/socios/${slug}`;
}

// ─── Contactos: agregar, cambiar y quitar (desactivar) ──────────────────────

type Persona = DatosContacto["equipo"][number];
type Canal = DatosContacto["canales"][number];

async function sincronizarContactos(
  db: SupabaseClient,
  empresaId: string,
  actuales: FilaContacto[],
  equipo: Persona[],
  canales: Canal[],
) {
  const porId = new Map(actuales.map((c) => [c.id, c]));
  const usados = new Set<string>();
  const filas = [
    ...equipo.map((p) => ({
      id: p.id, tipo: "persona" as const,
      nombre: p.nombre, puesto: p.puesto, telefono: p.telefono, email: p.email,
      etiqueta: null, valor: null, href: null,
    })),
    ...canales.map((c) => ({
      id: c.id, tipo: "canal" as const,
      nombre: null, puesto: null, telefono: null, email: null,
      etiqueta: c.etiqueta, valor: c.valor, href: c.href,
    })),
  ];

  for (const [i, { id, ...campos }] of filas.entries()) {
    const fila = { ...campos, orden: i + 1 };
    const existente = id ? porId.get(id) : undefined;
    if (existente) {
      usados.add(existente.id);
      const cambio = (Object.keys(fila) as (keyof typeof fila)[]).some(
        (k) => (existente[k as keyof FilaContacto] ?? null) !== (fila[k] ?? null),
      );
      if (cambio) {
        const { error } = await db.from("contactos").update(fila).eq("id", existente.id);
        if (error) throw error;
      }
    } else {
      const { error } = await db.from("contactos").insert({ ...fila, empresa_id: empresaId });
      if (error) throw error;
    }
  }

  const quitar = actuales.filter((c) => !usados.has(c.id)).map((c) => c.id);
  if (quitar.length) {
    const { error } = await db.from("contactos").update({ activo: false }).in("id", quitar);
    if (error) throw error;
  }
}

const resumenEquipo = (lista: { nombre: string | null; puesto: string | null }[]) =>
  lista.map((p) => `${p.nombre} (${p.puesto})`);
const resumenCanales = (lista: { etiqueta: string | null; valor: string | null }[]) =>
  lista.map((c) => `${c.etiqueta}: ${c.valor}`);

// ─── /panel/contacto ────────────────────────────────────────────────────────

export async function guardarContacto(datos: FormData): Promise<ResultadoGuardar> {
  const quien = await empresaDeLaSesion();
  if ("error" in quien) return { estado: "error", mensaje: quien.error! };
  const { sesion, empresa } = quien;

  const revisado = datosContacto.safeParse(leerJson(datos));
  if (!revisado.success) {
    return { estado: "error", mensaje: "Revisa los campos marcados.", errores: erroresPorCampo(revisado.error) };
  }
  const { equipo, canales, ...generales } = revisado.data;

  const logo = datos.get("logo");
  const archivo = logo instanceof File && logo.size > 0 ? logo : null;
  if (archivo) {
    const problema = revisarImagen(archivo);
    if (problema) return { estado: "error", mensaje: problema, errores: { logo: problema } };
  }

  const db = await clienteConSesion();
  const actual = await cargarEmpresaEditable(empresa.id);
  if (!actual) return { estado: "error", mensaje: "No encontramos tu empresa." };

  try {
    let urlLogo = actual.empresa.logo;
    if (archivo) {
      const ruta = `${empresa.slug}/logo-${Date.now()}.${TIPOS_IMAGEN[archivo.type]}`;
      const subida = await db.storage.from("empresas").upload(ruta, archivo, {
        contentType: archivo.type,
        cacheControl: "31536000",
      });
      if (subida.error) throw subida.error;
      urlLogo = db.storage.from("empresas").getPublicUrl(ruta).data.publicUrl;
    }

    const cambiosEmpresa = { ...generales, logo: urlLogo };
    const { error } = await db.from("empresas").update(cambiosEmpresa).eq("id", empresa.id);
    if (error) throw error;

    await sincronizarContactos(db, empresa.id, [...actual.equipo, ...actual.canales], equipo, canales);

    const nuevo = await cargarEmpresaEditable(empresa.id);
    const enlace = publicar(empresa.slug);

    const cambios = [
      ...compararCampos(actual.empresa as unknown as Record<string, unknown>, cambiosEmpresa),
      ...compararCampos(
        { equipo: resumenEquipo(actual.equipo), canales: resumenCanales(actual.canales) },
        { equipo: resumenEquipo(nuevo?.equipo ?? []), canales: resumenCanales(nuevo?.canales ?? []) },
      ),
    ];
    await avisarCambios({ empresa: empresa.nombre, seccion: "su contacto", quien: sesion.email, cambios, enlace });

    return {
      estado: "guardado",
      mensaje: cambios.length ? "Listo: los cambios ya están publicados." : "No había cambios que guardar.",
      datos: nuevo ?? undefined,
    };
  } catch (error) {
    console.error("[panel] guardarContacto:", error);
    return { estado: "error", mensaje: "No se pudo guardar. Inténtalo de nuevo en un momento." };
  }
}

// ─── /panel/ficha ───────────────────────────────────────────────────────────

export async function guardarFicha(datos: FormData): Promise<ResultadoGuardar> {
  const quien = await empresaDeLaSesion();
  if ("error" in quien) return { estado: "error", mensaje: quien.error! };
  const { sesion, empresa } = quien;

  const revisado = datosFicha.safeParse(leerJson(datos));
  if (!revisado.success) {
    return { estado: "error", mensaje: "Revisa los campos marcados.", errores: erroresPorCampo(revisado.error) };
  }

  const db = await clienteConSesion();
  const actual = await cargarEmpresaEditable(empresa.id);
  if (!actual) return { estado: "error", mensaje: "No encontramos tu empresa." };

  // Listas vacías se guardan como null: así la página del socio oculta la sección.
  const f = revisado.data;
  const cambiosEmpresa = {
    eslogan: f.eslogan,
    bio: f.bio.length ? f.bio : null,
    anios_experiencia: f.anios_experiencia,
    segmentos: f.segmentos.length ? f.segmentos : null,
    diferenciadores: f.diferenciadores.length ? f.diferenciadores : null,
    cobertura: f.cobertura.length ? f.cobertura : null,
    direccion: f.direccion,
    categorias: f.categorias,
  };

  try {
    const { error } = await db.from("empresas").update(cambiosEmpresa).eq("id", empresa.id);
    if (error) throw error;

    const nuevo = await cargarEmpresaEditable(empresa.id);
    const enlace = publicar(empresa.slug);
    const cambios = compararCampos(actual.empresa as unknown as Record<string, unknown>, cambiosEmpresa);
    await avisarCambios({ empresa: empresa.nombre, seccion: "su ficha", quien: sesion.email, cambios, enlace });

    return {
      estado: "guardado",
      mensaje: cambios.length ? "Listo: los cambios ya están publicados." : "No había cambios que guardar.",
      datos: nuevo ?? undefined,
    };
  } catch (error) {
    console.error("[panel] guardarFicha:", error);
    return { estado: "error", mensaje: "No se pudo guardar. Inténtalo de nuevo en un momento." };
  }
}
