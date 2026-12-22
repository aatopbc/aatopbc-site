// Cobranza: tipos y catálogos. Las reglas (montos, vencimiento, mora) viven en
// Supabase: tabla cobranza_ajustes y supabase/migrations/20261218000000_cobranza.sql.

export type Estatus = "al_corriente" | "pendiente" | "adeudo" | "mora" | "baja";

export const ESTATUS: Record<Estatus, { titulo: string; punto: string; clase: string; texto: string }> = {
  al_corriente: {
    titulo: "Al corriente",
    punto: "bg-green-500",
    clase: "border-green-200 bg-green-50 text-green-900",
    texto: "No tienes cuotas vencidas. Conservas tu voto y todos tus beneficios.",
  },
  pendiente: {
    titulo: "Pendiente",
    punto: "bg-yellow-400",
    clase: "border-yellow-200 bg-yellow-50 text-yellow-900",
    texto: "Tienes la cuota del mes por pagar, todavía dentro del plazo.",
  },
  adeudo: {
    titulo: "Adeudo",
    punto: "bg-orange-500",
    clase: "border-orange-200 bg-orange-50 text-orange-900",
    texto:
      "Tienes cuotas vencidas. Mientras no las cubras, tu voto y tu acceso a beneficios, convocatorias y eventos quedan condicionados (Reglamento Interior, punto 2).",
  },
  mora: {
    titulo: "Mora (Art. 20)",
    punto: "bg-red-600",
    clase: "border-red-200 bg-red-50 text-red-900",
    texto:
      "Tu cuota más antigua lleva más de dos meses vencida. Según el Art. 20 de los Estatutos, la Tesorería informa a la Presidencia para iniciar el procedimiento de baja.",
  },
  baja: {
    titulo: "Baja",
    punto: "bg-neutral-800",
    clase: "border-neutral-300 bg-neutral-100 text-neutral-900",
    texto: "El Consejo dio de baja a la empresa. Para reingresar se cubre el adeudo más la cuota de admisión.",
  },
};

export interface EstadoCuenta {
  empresa_id: string;
  nombre: string;
  cobranza_activa: boolean;
  saldo: number;
  vencido: number;
  saldo_a_favor: number;
  vencido_desde: string | null;
  proximo_vencimiento: string | null;
  dias_atraso: number;
  mora_fecha_limite: string | null;
  proceso_mora_resultado: "liquidado" | "baja" | null;
  estatus: Estatus;
}

export interface Cargo {
  id: string;
  concepto: "inscripcion" | "mensualidad";
  periodo: string;
  monto: number;
  pagado: number;
  pendiente: number;
  vence_el: string;
  nota: string | null;
}

export type EstatusPago = "en_revision" | "validado" | "rechazado";

export interface Pago {
  id: string;
  monto: number;
  fecha_pago: string;
  metodo: Metodo;
  referencia: string | null;
  comprobante_path: string | null;
  estatus: EstatusPago;
  motivo_rechazo: string | null;
  creado_en: string;
  /** Enlace temporal al comprobante. */
  url?: string | null;
}

export const ESTATUS_PAGO: Record<EstatusPago, { titulo: string; clase: string }> = {
  en_revision: { titulo: "En revisión", clase: "bg-yellow-100 text-yellow-900" },
  validado: { titulo: "Validado", clase: "bg-green-100 text-green-900" },
  rechazado: { titulo: "Rechazado", clase: "bg-red-100 text-red-900" },
};

export const METODOS = {
  transferencia: "Transferencia",
  deposito: "Depósito",
  efectivo: "Efectivo",
  cheque: "Cheque",
  otro: "Otro",
} as const;
export type Metodo = keyof typeof METODOS;

/** Comprobantes: PDF o foto, hasta 4 MB (el límite de envío del panel es 5 MB). */
export const COMPROBANTE_MAX = 4 * 1024 * 1024;
export const TIPOS_COMPROBANTE: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Cuenta de la asociación donde pagan los socios (tabla cobranza_cuenta). */
export interface CuentaBancaria {
  banco: string;
  titular: string;
  cuenta: string | null;
  clabe: string;
  rfc: string | null;
}

export interface Ajustes {
  cuota_mensual: number;
  inscripcion: number;
  dia_vencimiento: number;
  dias_mora: number;
  inicio: string;
}

// ─── Datos fiscales (CFDI 4.0) ──────────────────────────────────────────────

export interface DatosFiscales {
  rfc: string;
  razon_social: string;
  regimen: string;
  cp: string;
  uso_cfdi: string;
  email_facturas: string;
}

export const REGIMENES: Record<string, string> = {
  "601": "601 · General de Ley Personas Morales",
  "603": "603 · Personas Morales con Fines no Lucrativos",
  "606": "606 · Arrendamiento",
  "612": "612 · Personas Físicas con Actividades Empresariales y Profesionales",
  "621": "621 · Incorporación Fiscal",
  "625": "625 · Actividades Empresariales a través de Plataformas Tecnológicas",
  "626": "626 · Régimen Simplificado de Confianza",
};

export const USOS_CFDI: Record<string, string> = {
  G03: "G03 · Gastos en general",
  G01: "G01 · Adquisición de mercancías",
  S01: "S01 · Sin efectos fiscales",
};

// ─── Documentos ─────────────────────────────────────────────────────────────

export interface Documento {
  id: string;
  slug: string;
  titulo: string;
  version: string;
  archivo_path: string;
  requiere_aceptacion: boolean;
  url: string | null;
  aceptado_el: string | null;
}
