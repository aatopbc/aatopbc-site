// Los socios, sus fichas y sus productos viven en Supabase y se editan en el
// Panel de Socios (aatopbc.com/panel). Aquí solo queda la forma de los datos
// que reciben las páginas (ver src/compartido/datos-sitio.ts).

import type { Categoria } from "@/modulos/categorias/datos";

export interface Socio {
  nombre: string;
  contacto: string;
  ciudad: string;
  telefono: string;
  email?: string;
  whatsapp: string;
  categorias: Categoria[];
  web?: string;
  facebook?: string;
  instagram?: string;
  logo?: string; // URL del logo de la empresa
}
