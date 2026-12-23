// Censo de flotilla: tipos y listas. Sin diseño.
// Los tipos también están en supabase/migrations/20261224000000_flotilla.sql:
// si se cambian, se cambian en los dos.

export const TIPOS_UNIDAD = {
  sedan: { nombre: "Sedán", ejemplos: "Versa, Jetta, Camry", min: 1, max: 4 },
  crossover: { nombre: "Crossover", ejemplos: "Avanza, RAV4, HR-V, CR-V", min: 1, max: 6 },
  minivan: { nombre: "Minivan", ejemplos: "Sienna, Odyssey, Sedona, Tourneo", min: 1, max: 7 },
  suv: { nombre: "SUV Full Size", ejemplos: "Suburban, Expedition, Escalade", min: 1, max: 8 },
  van: { nombre: "Van", ejemplos: "Hiace, Urvan, Transit corta", min: 8, max: 15 },
  van_xl: { nombre: "Van XL", ejemplos: "Sprinter, Crafter, Transit larga", min: 12, max: 20 },
  minibus: { nombre: "Minibús", ejemplos: "Coaster, carrozados", min: 21, max: 34 },
  bus_corto: { nombre: "Bus corto", ejemplos: "35 a 41 pasajeros", min: 35, max: 41 },
  bus_largo: { nombre: "Bus largo", ejemplos: "42 a 54 pasajeros", min: 42, max: 54 },
  otro: { nombre: "Otro", ejemplos: "doble piso, limusina, tranvía", min: 1, max: 80 },
} as const;

export type TipoUnidad = keyof typeof TIPOS_UNIDAD;
export const LISTA_TIPOS = Object.keys(TIPOS_UNIDAD) as TipoUnidad[];

export const PLACAS = {
  americanas: "Americanas",
  estatales: "Estatales",
  federales: "Federales",
} as const;

export type Placa = keyof typeof PLACAS;
export const LISTA_PLACAS = Object.keys(PLACAS) as Placa[];

export const CAPACIDAD_MAXIMA = 80;
/** Cuántas unidades iguales se pueden agregar de una vez. */
export const MAXIMO_IGUALES = 50;

export interface Unidad {
  id: string;
  tipo: TipoUnidad;
  /** Qué unidad es, solo cuando el tipo es "otro". */
  otroTipo: string;
  /** Pasajeros, sin contar al chofer. */
  capacidad: number;
  placas: Placa[];
  /** Cruza a Estados Unidos. */
  cruza: boolean;
}

export const nombreUnidad = (u: Pick<Unidad, "tipo" | "otroTipo">) =>
  u.tipo === "otro" ? u.otroTipo : TIPOS_UNIDAD[u.tipo].nombre;

/**
 * Aviso cuando la capacidad no es la usual del tipo. No impide guardar: una
 * Sprinter ejecutiva puede llevar 9 pasajeros.
 */
export function avisoCapacidad(tipo: TipoUnidad | "", capacidad: number): string | null {
  if (!tipo || tipo === "otro" || !Number.isInteger(capacidad) || capacidad < 1 || capacidad > CAPACIDAD_MAXIMA) return null;
  const { nombre, min, max } = TIPOS_UNIDAD[tipo];
  if (capacidad >= min && capacidad <= max) return null;
  return `Lo usual en ${nombre} es de ${min} a ${max} pasajeros. Si es correcto, guárdalo así.`;
}
