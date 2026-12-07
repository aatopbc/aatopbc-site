// Genera supabase/seed.sql con la carga inicial: los socios, fichas y
// productos que hoy viven en los archivos .ts del sitio.
//
//   node scripts/generar-semilla.mts
//
// El resultado se pega una sola vez en el editor SQL de Supabase, después
// de la migración del esquema. Si la tabla de empresas ya tiene datos, el
// script SQL se detiene sin tocar nada (para no pisar cambios del panel).

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { productos } from "../src/modulos/catalogo/datos.ts";
import { socios } from "../src/modulos/socios/datos.ts";
import { perfilesSocios } from "../src/modulos/socios/perfiles.ts";
import { datosAFilas } from "../src/compartido/supabase/mapeo.ts";

/** uuid estable: el mismo contenido produce siempre el mismo seed.sql. */
function idEstable(n: number): string {
  const h = createHash("sha256").update(`aatopbc-semilla-${n}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function texto(v: string | null): string {
  if (v === null) return "null";
  const comillas = v.replaceAll("'", "''");
  // Saltos de línea como \n escrito (E'...'): al copiar y pegar en Windows
  // un salto real se convierte en \r\n y el texto ya no sería idéntico.
  if (/[\n\r\\]/.test(comillas)) {
    return `E'${comillas.replaceAll("\\", "\\\\").replaceAll("\r", "\\r").replaceAll("\n", "\\n")}'`;
  }
  return `'${comillas}'`;
}

function arreglo(v: string[] | null): string {
  if (v === null) return "null";
  if (v.length === 0) return "'{}'::text[]";
  return `array[${v.map(texto).join(", ")}]::text[]`;
}

function json(v: unknown): string {
  return v === null ? "null" : `${texto(JSON.stringify(v))}::jsonb`;
}

function insertar(tabla: string, filas: Record<string, unknown>[], formato: Record<string, (v: never) => string>) {
  if (filas.length === 0) return "";
  const columnas = Object.keys(formato);
  const valores = filas.map(
    (f) => `  (${columnas.map((c) => formato[c](f[c] as never)).join(", ")})`,
  );
  return `insert into public.${tabla} (${columnas.join(", ")}) values\n${valores.join(",\n")};\n`;
}

export function generarSemilla(): string {
  let n = 0;
  const filas = datosAFilas(
    { socios, perfiles: perfilesSocios, productos },
    () => idEstable(++n),
  );

  const num = (v: number) => String(v);

  return [
    "-- Generado por scripts/generar-semilla.mts. No editar a mano:",
    "-- cambia los archivos .ts y vuelve a correr el script.",
    "--",
    `-- ${filas.empresas.length} empresas · ${filas.contactos.length} contactos · ${filas.productos.length} productos`,
    "",
    "begin;",
    "",
    "do $$",
    "begin",
    "  if exists (select 1 from public.empresas) then",
    "    raise exception 'La tabla empresas ya tiene datos: la carga inicial solo se corre una vez.';",
    "  end if;",
    "end",
    "$$;",
    "",
    insertar("empresas", filas.empresas as unknown as Record<string, unknown>[], {
      id: texto, slug: texto, nombre: texto, orden: num,
      contacto_principal: texto, ciudad: texto, telefono: texto, email: texto,
      whatsapp: texto, web: texto, facebook: texto, instagram: texto, logo: texto,
      categorias: arreglo, eslogan: texto, bio: arreglo, anios_experiencia: texto,
      segmentos: arreglo, diferenciadores: json, cobertura: json, direccion: texto,
    }),
    insertar("contactos", filas.contactos as unknown as Record<string, unknown>[], {
      id: texto, empresa_id: texto, tipo: texto, orden: num,
      nombre: texto, puesto: texto, telefono: texto, email: texto,
      etiqueta: texto, valor: texto, href: texto,
    }),
    insertar("productos", filas.productos as unknown as Record<string, unknown>[], {
      id: texto, empresa_id: texto, orden: num, nombre: texto, descripcion: texto,
      categorias: arreglo, capacidad: texto, cobertura: texto, duracion: texto,
      precio: texto, incluye: texto, imagen: texto,
    }),
    "commit;",
    "",
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const destino = new URL("../supabase/seed.sql", import.meta.url);
  writeFileSync(destino, generarSemilla());
  console.log(`Listo: ${fileURLToPath(destino)}`);
}
