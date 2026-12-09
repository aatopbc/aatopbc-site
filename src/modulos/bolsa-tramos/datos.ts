// Bolsa de Tramos Vacíos: tipos y listas. Sin diseño.
// Las reglas de quién puede hacer qué viven en la base
// (supabase/migrations/20261210000000_bolsa_tramos.sql).

export const TIPOS_TRAMO = {
  ida: { corto: "Ida en vacío", largo: "Ida en vacío: va a recoger pasajeros" },
  regreso: { corto: "Regreso en vacío", largo: "Regreso en vacío: ya dejó pasajeros" },
  reposicion: { corto: "Traslado sin servicio", largo: "Traslado de la unidad sin servicio" },
} as const;

export type TipoTramo = keyof typeof TIPOS_TRAMO;

export const UNIDADES = ["Automóvil", "SUV / Suburban", "Van", "Sprinter", "Minibús", "Autobús"] as const;
export type Unidad = (typeof UNIDADES)[number];

export const ESTATUS = ["Disponible", "En negociación", "Cerrado"] as const;
export type Estatus = (typeof ESTATUS)[number];

export interface Zona {
  region: string;
  nombre: string;
}

export interface Tramo {
  id: string;
  empresaId: string;
  empresa: string;
  tipo: TipoTramo;
  origen: string;
  destino: string;
  /** YYYY-MM-DD */
  fecha: string;
  /** Ventana disponible: desde (HH:MM o null)… */
  hora: string | null;
  /** …hasta (HH:MM o null; solo si hay "desde"). */
  horaHasta: string | null;
  unidad: Unidad;
  capacidad: number;
  /** MXN; null = "A convenir" */
  precio: number | null;
  negociable: boolean;
  /** Solo dígitos, con lada de país. */
  whatsapp: string;
  notas: string;
  estatus: Estatus;
  creadoEn: string;
}

/** Empresa del directorio, para el interruptor de la AATOPBC. */
export interface EmpresaBolsa {
  id: string;
  nombre: string;
  habilitada: boolean;
}

export const REGLAS_PILOTO = [
  "Solo se publican unidades con permiso de turismo vigente y seguro de viajero.",
  "Las ofertas se atienden por orden de llegada; nadie tiene preferencia.",
  "El dueño de la unidad responde por la operación y el chofer; quien asigna el servicio responde ante su cliente.",
  "Facturación y pago se acuerdan directamente entre las dos empresas. La asociación no cobra ni factura.",
  "Quien publica actualiza el estatus en cuanto negocia o cierra el viaje.",
];
