// Los socios, sus fichas y sus productos viven en Supabase y se editan en el
// Panel de Socios (aatopbc.com/panel). Aquí solo queda la forma de los datos
// que reciben las páginas (ver src/compartido/datos-sitio.ts).

export interface Diferenciador {
  icono: string;
  titulo: string;
  texto: string;
}

export interface GrupoCobertura {
  titulo: string;
  items: string[];
}

export interface MiembroEquipo {
  nombre: string;
  puesto: string;
  telefono?: string;
  email?: string;
}

export interface ContactoExtra {
  etiqueta: string;
  valor: string;
  href?: string;
}

export interface PerfilSocio {
  slug: string;
  nombre: string; // igual que Socio.nombre
  eslogan?: string;
  bio?: string[];
  aniosExperiencia?: string;
  segmentos?: string[];
  diferenciadores?: Diferenciador[];
  cobertura?: GrupoCobertura[];
  direccion?: string;
  equipo?: MiembroEquipo[];
  contactos?: ContactoExtra[];
}
