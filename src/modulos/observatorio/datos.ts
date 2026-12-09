// Observatorio Turístico: tipos de servicio, estados y reglas de conteo.
// Sin diseño. Las reglas de acceso viven en la base
// (supabase/migrations/20261213000000_observatorio.sql).

export const TIPOS_SERVICIO = {
  transporte: {
    nombre: "Transportación",
    servicio: "Un traslado o viaje contratado",
    personas: "Pasajeros a bordo",
    ejemplo:
      "Aeropuerto TIJ → hotel en Ensenada y regreso al día siguiente, 18 personas, contratado como un redondo: 1 servicio / 18 personas.",
  },
  tours: {
    nombre: "Tours / guía",
    servicio: "Una salida o tour realizado",
    personas: "Participantes",
    ejemplo: "Tour de vinos con 12 personas, camioneta propia y 3 vinícolas: 1 / 12. El transporte es parte del tour.",
  },
  agencia: {
    nombre: "Agencia de viajes",
    servicio: "Una reservación de servicio en BC ya realizada",
    personas: "Pasajeros de la reservación",
    ejemplo: "Paquete a Ensenada para una familia de 4: 1 / 4. Un paquete a Cancún no cuenta porque no es BC.",
  },
  grupos: {
    nombre: "Grupos, eventos / DMC",
    servicio: "Un grupo o evento operado",
    personas: "Asistentes o participantes",
    ejemplo: "Boda en Valle de Guadalupe con 150 invitados: 1 / 150. Los traslados de la boda son parte del evento.",
  },
} as const;

export type TipoServicio = keyof typeof TIPOS_SERVICIO;
export const LISTA_TIPOS = Object.keys(TIPOS_SERVICIO) as TipoServicio[];

export const ESTADOS_CIFRA = {
  registro: "Registro",
  estimado: "Estimado",
  sin_dato: "Sin dato",
} as const;
export type EstadoCifra = keyof typeof ESTADOS_CIFRA;

export const FUENTES = {
  manifiesto: "Manifiesto",
  agenda: "Agenda",
  reservas: "Sistema de reservas",
  bitacora: "Bitácora",
  otro: "Otro",
} as const;
export type Fuente = keyof typeof FUENTES;

/** Cifras de un tipo de servicio. null = sin dato (hubo operación, falta la cifra). */
export interface LineaSemana {
  tipo: TipoServicio;
  servicios: number | null;
  personas: number | null;
}

export interface LineaMes extends LineaSemana {
  estado: EstadoCifra;
  fuente: Fuente | "";
}

/** Empresa en la lista de la AATOPBC. */
export interface EmpresaObservatorio {
  id: string;
  nombre: string;
  habilitada: boolean;
  tipos: TipoServicio[];
}

export const REGLAS_CONTEO = [
  ["Un servicio contratado y realizado = 1 servicio.", "Un redondo contratado como un solo servicio para el mismo grupo cuenta una vez."],
  ["Lo incluido no se cuenta aparte.", "El transporte dentro de un tour es parte del tour."],
  ["Lo contratado aparte sí es otro servicio,", "aunque sea el mismo grupo."],
  ["Solo cuenta quien se presentó.", "Cancelaciones, no-shows y reservas pendientes quedan fuera."],
  ["Se reporta en la semana en que inició el servicio,", "aunque dure varios días."],
  ["Si dos socios atienden al mismo grupo, cada uno reporta lo suyo.", "Por eso el total son atenciones, no turistas únicos."],
  ["Solo servicios vinculados con Baja California,", "incluidas las operaciones binacionales con el destino."],
] as const;
