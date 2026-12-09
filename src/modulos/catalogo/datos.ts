// Los socios, sus fichas y sus productos viven en Supabase y se editan en el
// Panel de Socios (aatopbc.com/panel). Aquí solo queda la forma de los datos
// que reciben las páginas (ver src/compartido/datos-sitio.ts).

import type { Categoria } from "@/modulos/categorias/datos";

export interface Producto {
  nombre: string;
  descripcion: string;
  categorias: Categoria[];
  capacidad?: string;
  cobertura?: string;
  duracion?: string;
  precio?: string;
  incluye?: string;
  empresa: string;
  imagen?: string; // URL de imagen del producto
}
