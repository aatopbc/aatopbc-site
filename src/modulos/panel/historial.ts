// Convierte una fila del historial en texto que se entiende: qué se cambió,
// cómo estaba y cómo quedó. Sin dependencias de servidor: se puede probar en Node.

export interface FilaCambio {
  tabla: string;
  accion: string;
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown> | null;
}

export interface Diferencia {
  campo: string;
  antes: string;
  despues: string;
}

const ETIQUETAS: Record<string, string> = {
  nombre: "Nombre",
  activo: "Visible",
  orden: "Orden",
  contacto_principal: "Persona de contacto",
  ciudad: "Ciudad",
  telefono: "Teléfono",
  email: "Correo",
  whatsapp: "WhatsApp",
  web: "Sitio web",
  facebook: "Facebook",
  instagram: "Instagram",
  logo: "Logo",
  categorias: "Categorías",
  eslogan: "Eslogan",
  bio: "Descripción",
  anios_experiencia: "Años de experiencia",
  segmentos: "Segmentos",
  diferenciadores: "Diferenciadores",
  cobertura: "Cobertura",
  direccion: "Dirección",
  puesto: "Puesto",
  etiqueta: "Etiqueta",
  valor: "Valor",
  href: "Enlace",
  tipo: "Tipo",
  descripcion: "Descripción",
  capacidad: "Capacidad",
  duracion: "Duración",
  precio: "Precio",
  incluye: "Qué incluye",
  imagen: "Foto",
};

/** Campos internos que no le dicen nada a quien lee el historial. */
const OCULTOS = new Set(["id", "empresa_id", "slug", "creado_en", "actualizado_en"]);

const MAXIMO = 160;

/** Un valor de la base como texto corto. */
export function legible(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (campo === "activo") return v ? "Sí" : "No";
  if (campo === "logo" || campo === "imagen") return "(imagen)";
  let texto: string;
  if (Array.isArray(v)) {
    texto = v
      .map((x) => (x && typeof x === "object" ? String((x as { titulo?: unknown }).titulo ?? JSON.stringify(x)) : String(x)))
      .join(" · ");
  } else if (typeof v === "object") {
    texto = JSON.stringify(v);
  } else {
    texto = String(v);
  }
  texto = texto.replace(/\s+/g, " ").trim();
  return texto.length > MAXIMO ? `${texto.slice(0, MAXIMO - 1)}…` : texto;
}

/** Qué cambió: un renglón por campo distinto entre antes y después. */
export function diferencias(c: FilaCambio): Diferencia[] {
  const antes = c.antes ?? {};
  const despues = c.despues ?? {};
  return Object.keys({ ...antes, ...despues })
    .filter((k) => !OCULTOS.has(k) && JSON.stringify(antes[k] ?? null) !== JSON.stringify(despues[k] ?? null))
    .filter((k) => c.accion !== "crear" || (despues[k] !== null && despues[k] !== "" && k !== "activo" && k !== "orden"))
    .map((k) => ({
      campo: ETIQUETAS[k] ?? k,
      antes: c.accion === "crear" ? "" : legible(k, antes[k]),
      despues: legible(k, despues[k]),
    }));
}

const QUE: Record<string, string> = { empresas: "Ficha", contactos: "Contacto", productos: "Producto" };

/** «Producto agregado: Ruta del Vino», «Ficha editada», «Contacto quitado: Ventas». */
export function titulo(c: FilaCambio): string {
  const fila = c.despues ?? c.antes ?? {};
  const que = QUE[c.tabla] ?? c.tabla;
  const nombre =
    c.tabla === "empresas" ? "" : String(fila.nombre ?? fila.etiqueta ?? "").trim();
  const femenino = c.tabla === "empresas";
  const verbo =
    c.accion === "crear"
      ? femenino ? "agregada" : "agregado"
      : c.accion === "eliminar"
        ? femenino ? "ocultada" : "quitado"
        : femenino ? "editada" : "editado";
  return nombre ? `${que} ${verbo}: ${nombre}` : `${que} ${verbo}`;
}
