// Conversión entre las filas de Supabase y los tipos que ya usa el sitio
// (Socio, PerfilSocio, Producto). Así los componentes no cambian: reciben
// exactamente la misma forma de datos venga de la base o de los archivos.
//
// Solo usa `import type`, para que también pueda correr directo en Node
// (scripts/generar-semilla.mts) sin pasar por Next.

import type { Categoria } from "@/modulos/categorias/datos";
import type { Producto } from "@/modulos/catalogo/datos";
import type { Socio } from "@/modulos/socios/datos";
import type {
  ContactoExtra,
  Diferenciador,
  GrupoCobertura,
  MiembroEquipo,
  PerfilSocio,
} from "@/modulos/socios/perfiles";

export interface FilaEmpresa {
  id: string;
  slug: string;
  nombre: string;
  orden: number;
  contacto_principal: string;
  ciudad: string;
  telefono: string;
  email: string | null;
  whatsapp: string;
  web: string | null;
  facebook: string | null;
  instagram: string | null;
  logo: string | null;
  categorias: string[];
  eslogan: string | null;
  bio: string[] | null;
  anios_experiencia: string | null;
  segmentos: string[] | null;
  diferenciadores: Diferenciador[] | null;
  cobertura: GrupoCobertura[] | null;
  direccion: string | null;
}

export interface FilaContacto {
  id: string;
  empresa_id: string;
  tipo: "persona" | "canal";
  orden: number;
  nombre: string | null;
  puesto: string | null;
  telefono: string | null;
  email: string | null;
  etiqueta: string | null;
  valor: string | null;
  href: string | null;
}

export interface FilaProducto {
  id: string;
  empresa_id: string;
  orden: number;
  nombre: string;
  descripcion: string;
  categorias: string[];
  capacidad: string | null;
  cobertura: string | null;
  duracion: string | null;
  precio: string | null;
  incluye: string | null;
  imagen: string | null;
}

export interface DatosSitio {
  socios: Socio[];
  perfiles: PerfilSocio[];
  productos: Producto[];
}

/** Copia solo los campos con valor: `null` en la base = campo ausente en el sitio. */
function opcional<T extends object>(obj: { [K in keyof T]: T[K] | null | undefined }): T {
  const fuera: Record<string, unknown> = {};
  for (const [clave, valor] of Object.entries(obj)) {
    if (valor !== null && valor !== undefined) fuera[clave] = valor;
  }
  return fuera as T;
}

const porOrden = <T extends { orden: number }>(a: T, b: T) => a.orden - b.orden;

/** Filas de Supabase → los tipos del sitio. */
export function filasADatos(
  empresas: FilaEmpresa[],
  contactos: FilaContacto[],
  productos: FilaProducto[],
): DatosSitio {
  const ordenadas = [...empresas].sort(porOrden);
  const nombrePorId = new Map(ordenadas.map((e) => [e.id, e.nombre]));
  const contactosOrdenados = [...contactos].sort(porOrden);

  const socios: Socio[] = ordenadas.map((e) => ({
    nombre: e.nombre,
    contacto: e.contacto_principal,
    ciudad: e.ciudad,
    telefono: e.telefono,
    whatsapp: e.whatsapp,
    categorias: e.categorias as Categoria[],
    ...opcional<Partial<Socio>>({
      email: e.email,
      web: e.web,
      facebook: e.facebook,
      instagram: e.instagram,
      logo: e.logo,
    }),
  }));

  const perfiles: PerfilSocio[] = ordenadas.map((e) => {
    const propios = contactosOrdenados.filter((c) => c.empresa_id === e.id);
    const equipo = propios
      .filter((c) => c.tipo === "persona")
      .map((c) => ({
        nombre: c.nombre ?? "",
        puesto: c.puesto ?? "",
        ...opcional<Partial<MiembroEquipo>>({ telefono: c.telefono, email: c.email }),
      }));
    const canales = propios
      .filter((c) => c.tipo === "canal")
      .map((c) => ({
        etiqueta: c.etiqueta ?? "",
        valor: c.valor ?? "",
        ...opcional<Partial<ContactoExtra>>({ href: c.href }),
      }));

    return {
      slug: e.slug,
      nombre: e.nombre,
      ...opcional<Partial<PerfilSocio>>({
        eslogan: e.eslogan,
        bio: e.bio,
        aniosExperiencia: e.anios_experiencia,
        segmentos: e.segmentos,
        diferenciadores: e.diferenciadores,
        cobertura: e.cobertura,
        direccion: e.direccion,
        equipo: equipo.length ? equipo : null,
        contactos: canales.length ? canales : null,
      }),
    };
  });

  const productosSitio: Producto[] = [...productos]
    .filter((p) => nombrePorId.has(p.empresa_id))
    .sort(porOrden)
    .map((p) => ({
      nombre: p.nombre,
      descripcion: p.descripcion,
      categorias: p.categorias as Categoria[],
      empresa: nombrePorId.get(p.empresa_id)!,
      ...opcional<Partial<Producto>>({
        capacidad: p.capacidad,
        cobertura: p.cobertura,
        duracion: p.duracion,
        precio: p.precio,
        incluye: p.incluye,
        imagen: p.imagen,
      }),
    }));

  return { socios, perfiles, productos: productosSitio };
}

/**
 * Los tipos del sitio → filas de Supabase. Lo usa el script de la carga
 * inicial. `crearId` genera los identificadores (uuid).
 */
export function datosAFilas(datos: DatosSitio, crearId: () => string) {
  const perfilPorNombre = new Map(datos.perfiles.map((p) => [p.nombre, p]));
  const empresas: FilaEmpresa[] = [];
  const contactos: FilaContacto[] = [];
  const productos: FilaProducto[] = [];
  const idPorNombre = new Map<string, string>();

  datos.socios.forEach((s, i) => {
    const perfil = perfilPorNombre.get(s.nombre);
    if (!perfil) throw new Error(`El socio "${s.nombre}" no tiene ficha en perfiles.ts`);
    const id = crearId();
    idPorNombre.set(s.nombre, id);

    empresas.push({
      id,
      slug: perfil.slug,
      nombre: s.nombre,
      orden: i + 1,
      contacto_principal: s.contacto,
      ciudad: s.ciudad,
      telefono: s.telefono,
      email: s.email ?? null,
      whatsapp: s.whatsapp,
      web: s.web ?? null,
      facebook: s.facebook ?? null,
      instagram: s.instagram ?? null,
      logo: s.logo ?? null,
      categorias: s.categorias,
      eslogan: perfil.eslogan ?? null,
      bio: perfil.bio ?? null,
      anios_experiencia: perfil.aniosExperiencia ?? null,
      segmentos: perfil.segmentos ?? null,
      diferenciadores: perfil.diferenciadores ?? null,
      cobertura: perfil.cobertura ?? null,
      direccion: perfil.direccion ?? null,
    });

    let orden = 0;
    for (const m of perfil.equipo ?? []) {
      contactos.push({
        id: crearId(), empresa_id: id, tipo: "persona", orden: ++orden,
        nombre: m.nombre, puesto: m.puesto, telefono: m.telefono ?? null, email: m.email ?? null,
        etiqueta: null, valor: null, href: null,
      });
    }
    for (const c of perfil.contactos ?? []) {
      contactos.push({
        id: crearId(), empresa_id: id, tipo: "canal", orden: ++orden,
        nombre: null, puesto: null, telefono: null, email: null,
        etiqueta: c.etiqueta, valor: c.valor, href: c.href ?? null,
      });
    }
  });

  for (const p of datos.perfiles) {
    if (!idPorNombre.has(p.nombre)) {
      throw new Error(`La ficha "${p.nombre}" no coincide con ningún socio de datos.ts`);
    }
  }

  datos.productos.forEach((p, i) => {
    const empresaId = idPorNombre.get(p.empresa);
    if (!empresaId) throw new Error(`El producto "${p.nombre}" tiene una empresa desconocida: "${p.empresa}"`);
    productos.push({
      id: crearId(),
      empresa_id: empresaId,
      orden: i + 1,
      nombre: p.nombre,
      descripcion: p.descripcion,
      categorias: p.categorias,
      capacidad: p.capacidad ?? null,
      cobertura: p.cobertura ?? null,
      duracion: p.duracion ?? null,
      precio: p.precio ?? null,
      incluye: p.incluye ?? null,
      imagen: p.imagen ?? null,
    });
  });

  return { empresas, contactos, productos };
}
