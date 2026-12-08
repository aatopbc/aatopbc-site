"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { ETIQUETA_DATOS } from "@/compartido/datos-sitio";
import { clienteConSesion } from "@/compartido/supabase/servidor";
import type { FilaProducto } from "@/compartido/supabase/mapeo";

import { avisarCambios, type Cambio } from "./aviso";
import { cargarProducto, cargarProductos } from "./datos-panel";
import { obtenerSesion } from "./sesion";
import { TIPOS_IMAGEN, datosProducto, erroresPorCampo, revisarImagen } from "./validacion";

export interface ResultadoProducto {
  estado: "guardado" | "error";
  mensaje: string;
  errores?: Record<string, string>;
  producto?: FilaProducto;
}

const SITIO = "https://aatopbc.com";

const ETIQUETAS: Record<string, string> = {
  nombre: "Nombre",
  descripcion: "Descripción",
  categorias: "Categorías",
  capacidad: "Capacidad",
  cobertura: "Cobertura",
  duracion: "Duración",
  precio: "Precio",
  incluye: "Incluye",
  imagen: "Foto",
};

const legible = (v: unknown) => (Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v));

async function empresaDeLaSesion() {
  const sesion = await obtenerSesion();
  if (!sesion?.empresa) return null;
  return { sesion, empresa: sesion.empresa };
}

function publicar(slug: string) {
  updateTag(ETIQUETA_DATOS);
  revalidatePath("/", "layout");
  return `${SITIO}/socios/${slug}`;
}

/** Crear (id vacío) o editar un producto, con su foto opcional. */
export async function guardarProducto(datos: FormData): Promise<ResultadoProducto> {
  const quien = await empresaDeLaSesion();
  if (!quien) return { estado: "error", mensaje: "Tu sesión terminó. Vuelve a entrar al panel." };
  const { sesion, empresa } = quien;

  let json: unknown = {};
  try {
    json = JSON.parse(String(datos.get("datos") ?? "{}"));
  } catch {}
  const revisado = datosProducto.safeParse(json);
  if (!revisado.success) {
    return { estado: "error", mensaje: "Revisa los campos marcados.", errores: erroresPorCampo(revisado.error) };
  }

  const foto = datos.get("foto");
  const archivo = foto instanceof File && foto.size > 0 ? foto : null;
  if (archivo) {
    const problema = revisarImagen(archivo);
    if (problema) return { estado: "error", mensaje: problema, errores: { foto: problema } };
  }

  const id = String(datos.get("id") ?? "");
  const anterior = id ? await cargarProducto(empresa.id, id) : null;
  if (id && !anterior) return { estado: "error", mensaje: "Ese producto no existe o no es de tu empresa." };

  const db = await clienteConSesion();
  try {
    let imagen = anterior?.imagen ?? null;
    if (archivo) {
      const ruta = `${empresa.slug}/producto-${Date.now()}.${TIPOS_IMAGEN[archivo.type]}`;
      const subida = await db.storage.from("empresas").upload(ruta, archivo, {
        contentType: archivo.type,
        cacheControl: "31536000",
      });
      if (subida.error) throw subida.error;
      imagen = db.storage.from("empresas").getPublicUrl(ruta).data.publicUrl;
    }

    const fila = { ...revisado.data, imagen };
    let guardado: FilaProducto;

    if (anterior) {
      const { error } = await db.from("productos").update(fila).eq("id", anterior.id);
      if (error) throw error;
      guardado = { ...anterior, ...fila };
    } else {
      // Va al final de la lista de la empresa.
      const actuales = await cargarProductos(empresa.id);
      const orden = actuales.reduce((m, p) => Math.max(m, p.orden), 0) + 1;
      const { data, error } = await db
        .from("productos")
        .insert({ ...fila, empresa_id: empresa.id, orden })
        .select("*")
        .single();
      if (error) throw error;
      guardado = data as FilaProducto;
    }

    const enlace = publicar(empresa.slug);
    const cambios: Cambio[] = anterior
      ? (Object.keys(fila) as (keyof typeof fila)[])
          .filter((k) => JSON.stringify(anterior[k] ?? null) !== JSON.stringify(fila[k] ?? null))
          .map((k) => ({ campo: ETIQUETAS[k] ?? k, antes: legible(anterior[k]), despues: legible(fila[k]) }))
      : [{ campo: "Producto nuevo", antes: "", despues: fila.nombre }];
    await avisarCambios({
      empresa: empresa.nombre,
      seccion: anterior ? `el producto «${fila.nombre}»` : "un producto nuevo",
      quien: sesion.email,
      cambios,
      enlace,
    });

    return {
      estado: "guardado",
      mensaje: cambios.length ? "Listo: el producto ya está publicado." : "No había cambios que guardar.",
      producto: guardado,
    };
  } catch (error) {
    console.error("[panel] guardarProducto:", error);
    return { estado: "error", mensaje: "No se pudo guardar. Inténtalo de nuevo en un momento." };
  }
}

/** Quitar un producto: se desactiva (se puede recuperar desde el historial). */
export async function quitarProducto(datos: FormData) {
  const quien = await empresaDeLaSesion();
  if (!quien) redirect("/panel/entrar");
  const { sesion, empresa } = quien;

  const producto = await cargarProducto(empresa.id, String(datos.get("id") ?? ""));
  if (producto) {
    const db = await clienteConSesion();
    const { error } = await db.from("productos").update({ activo: false }).eq("id", producto.id);
    if (error) {
      console.error("[panel] quitarProducto:", error);
      redirect("/panel/productos?error=quitar");
    }
    const enlace = publicar(empresa.slug);
    await avisarCambios({
      empresa: empresa.nombre,
      seccion: "sus productos",
      quien: sesion.email,
      cambios: [{ campo: "Producto quitado", antes: producto.nombre, despues: "" }],
      enlace,
    });
  }
  redirect("/panel/productos?quitado=1");
}

/** Subir o bajar un producto en la lista de la empresa. */
export async function moverProducto(datos: FormData) {
  const quien = await empresaDeLaSesion();
  if (!quien) redirect("/panel/entrar");
  const { empresa } = quien;

  const id = String(datos.get("id") ?? "");
  const paso = datos.get("paso") === "arriba" ? -1 : 1;
  const lista = await cargarProductos(empresa.id);
  const i = lista.findIndex((p) => p.id === id);
  const j = i + paso;

  if (i >= 0 && j >= 0 && j < lista.length) {
    // Se conservan los números de orden de la empresa y solo se reparten de nuevo.
    const ordenes = lista.map((p) => p.orden);
    const nueva = [...lista];
    [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
    // Si había números repetidos, se generan consecutivos a partir del menor.
    const unicos = new Set(ordenes).size === ordenes.length;
    const base = Math.min(...ordenes);
    const db = await clienteConSesion();
    for (const [k, p] of nueva.entries()) {
      const orden = unicos ? ordenes[k] : base + k;
      if (p.orden !== orden) {
        const { error } = await db.from("productos").update({ orden }).eq("id", p.id);
        if (error) {
          console.error("[panel] moverProducto:", error);
          redirect("/panel/productos?error=mover");
        }
      }
    }
    publicar(empresa.slug);
  }
  redirect("/panel/productos");
}
