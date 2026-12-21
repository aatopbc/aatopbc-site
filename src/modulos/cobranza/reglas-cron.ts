// Qué hace el cron de cobranza cada día. Funciones puras: reciben lo que hay
// en la base y la fecha de hoy, y devuelven qué correos mandar y qué procesos
// de mora abrir o cerrar. El trabajo con la base está en cron.ts.

import type { Correo } from "./correo";
import type { Estatus } from "./datos";
import { concepto, diasEntre, dinero, fecha } from "./formato";

export interface EstadoCron {
  empresa_id: string;
  nombre: string;
  cobranza_activa: boolean;
  estatus: Estatus;
  vencido: number;
  vencido_desde: string | null;
  dias_atraso: number;
}

export interface CargoCron {
  id: string;
  empresa_id: string;
  concepto: "inscripcion" | "mensualidad";
  periodo: string;
  pendiente: number;
  vence_el: string;
}

export interface ProcesoCron {
  id: string;
  empresa_id: string;
  fecha_limite: string | null;
}

export interface EntradaCron {
  hoy: string;
  sitio: string;
  diaVencimiento: number;
  diasMora: number;
  avisosMora: string[];
  estados: EstadoCron[];
  cargos: CargoCron[];
  /** Procesos de mora abiertos (sin resultado). */
  procesos: ProcesoCron[];
  correos: Map<string, string[]>;
  /** Ya enviados: "empresa|tipo|clave". */
  enviados: Set<string>;
}

export type TipoAviso = "vence_pronto" | "vence_hoy" | "adeudo" | "mora_alerta" | "mora_cuenta";

export interface Envio {
  empresa_id: string;
  empresa: string;
  tipo: TipoAviso;
  clave: string;
  cargo_id: string | null;
  correo: Correo;
}

export interface Plan {
  envios: Envio[];
  /** Empresas a las que se les abre proceso de mora. */
  abrir: string[];
  /** Procesos que se cierran como liquidados (ya no hay nada vencido). */
  cerrar: string[];
}

/** Lunes de la semana de una fecha "AAAA-MM-DD". */
export function lunesDe(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function planDelDia(e: EntradaCron): Plan {
  const plan: Plan = { envios: [], abrir: [], cerrar: [] };
  const dia = Number(e.hoy.slice(8, 10));
  const mes = `${e.hoy.slice(0, 7)}-01`;
  const panel = `${e.sitio}/panel/estado-cuenta`;
  const abiertos = new Map(e.procesos.map((p) => [p.empresa_id, p]));

  const agregar = (envio: Omit<Envio, "correo"> & { correo: Omit<Correo, "para">; para: string[] }) => {
    if (!envio.para.length || e.enviados.has(`${envio.empresa_id}|${envio.tipo}|${envio.clave}`)) return;
    const { para, correo, ...resto } = envio;
    plan.envios.push({ ...resto, correo: { ...correo, para } });
  };

  for (const s of e.estados) {
    if (s.estatus === "baja") continue;
    const para = e.correos.get(s.empresa_id) ?? [];
    const saludo = `Hola, ${s.nombre}:`;
    const proceso = abiertos.get(s.empresa_id);

    // Cuota del mes: recordatorio antes de que venza y el día que vence.
    const delMes = e.cargos.find(
      (c) => c.empresa_id === s.empresa_id && c.concepto === "mensualidad" && c.periodo === mes && c.pendiente > 0,
    );
    if (s.cobranza_activa && delMes) {
      const nombre = concepto(delMes).replace("Cuota de ", "");
      if (dia >= 5 && dia < e.diaVencimiento) {
        agregar({
          empresa_id: s.empresa_id,
          empresa: s.nombre,
          tipo: "vence_pronto",
          clave: delMes.id,
          cargo_id: delMes.id,
          para,
          correo: {
            asunto: `Tu cuota de ${nombre} vence el día ${e.diaVencimiento}`,
            parrafos: [
              saludo,
              `Te recordamos que tu cuota de ${nombre} por ${dinero(delMes.pendiente)} vence el ${fecha(delMes.vence_el)}.`,
              "Cuando pagues, sube tu comprobante en el panel de socios para que la Tesorería lo valide.",
            ],
            boton: { texto: "Ver mi estado de cuenta", href: panel },
          },
        });
      }
      if (dia === e.diaVencimiento) {
        agregar({
          empresa_id: s.empresa_id,
          empresa: s.nombre,
          tipo: "vence_hoy",
          clave: delMes.id,
          cargo_id: delMes.id,
          para,
          correo: {
            asunto: `Hoy vence tu cuota de ${nombre}`,
            parrafos: [
              saludo,
              `Hoy vence tu cuota de ${nombre} por ${dinero(delMes.pendiente)}.`,
              "Si ya la pagaste, sube tu comprobante en el panel de socios para que quede registrada.",
            ],
            boton: { texto: "Subir comprobante", href: panel },
          },
        });
      }
    }

    // Día 15: aviso de adeudo (una vez al mes).
    if (dia >= 15 && s.vencido > 0 && s.vencido_desde) {
      agregar({
        empresa_id: s.empresa_id,
        empresa: s.nombre,
        tipo: "adeudo",
        clave: e.hoy.slice(0, 7),
        cargo_id: null,
        para,
        correo: {
          asunto: "Tienes un adeudo con la AATOPBC",
          parrafos: [
            saludo,
            `Tu saldo vencido es de ${dinero(s.vencido)}; la cuota más antigua sin pagar venció el ${fecha(s.vencido_desde)}.`,
            "Mientras no lo cubras, tu voto y tu acceso a beneficios, convocatorias y eventos quedan condicionados (Reglamento Interior, punto 2).",
          ],
          boton: { texto: "Ver mi estado de cuenta", href: panel },
        },
      });
    }

    // Más de los días de mora: se abre el proceso del Art. 20 y se avisa al Consejo.
    if (s.dias_atraso > e.diasMora && s.vencido_desde && !proceso) {
      plan.abrir.push(s.empresa_id);
      agregar({
        empresa_id: s.empresa_id,
        empresa: s.nombre,
        tipo: "mora_alerta",
        clave: s.vencido_desde,
        cargo_id: null,
        para: e.avisosMora,
        correo: {
          asunto: `Mora Art. 20: ${s.nombre}`,
          parrafos: [
            `${s.nombre} tiene ${s.dias_atraso} días de atraso: su cuota más antigua sin pagar venció el ${fecha(s.vencido_desde)} y su saldo vencido es de ${dinero(s.vencido)}.`,
            "Según el Art. 20 de los Estatutos, la Tesorería informa a la Presidencia; la Presidencia notifica al socio en un plazo de 10 días y le da hasta 30 días para liquidar. Si no liquida, el Consejo lo da de baja y lo anota en el Libro de Registro.",
            "Ya quedó abierto el proceso de mora en el panel de Tesorería.",
          ],
          boton: { texto: "Ver en Tesorería", href: `${e.sitio}/panel/tesoreria/empresa/${s.empresa_id}` },
          pie: "Aviso automático del panel de la AATOPBC para la Tesorería y la Presidencia.",
        },
      });
    }

    if (proceso) {
      if (s.vencido <= 0) {
        // Ya pagó lo vencido: el proceso se cierra solo.
        plan.cerrar.push(proceso.id);
      } else if (proceso.fecha_limite && proceso.fecha_limite >= e.hoy) {
        // Plazo para liquidar: cuenta regresiva semanal.
        const quedan = diasEntre(e.hoy, proceso.fecha_limite);
        agregar({
          empresa_id: s.empresa_id,
          empresa: s.nombre,
          tipo: "mora_cuenta",
          clave: lunesDe(e.hoy),
          cargo_id: null,
          para,
          correo: {
            asunto: quedan === 0 ? "Hoy vence tu plazo para liquidar" : `Te quedan ${quedan} días para liquidar tu adeudo`,
            parrafos: [
              saludo,
              `Tu plazo para liquidar el adeudo de ${dinero(s.vencido)} vence el ${fecha(proceso.fecha_limite)}.`,
              "Si no se liquida en ese plazo, el Consejo puede dar de baja a la empresa (Estatutos, Art. 20). Para reingresar se cubre el adeudo más la cuota de admisión.",
            ],
            boton: { texto: "Ver mi estado de cuenta", href: panel },
          },
        });
      }
    }
  }

  return plan;
}
