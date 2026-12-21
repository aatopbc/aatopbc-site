import "server-only";

import { clienteConSesion } from "@/compartido/supabase/servidor";

import type { Estatus } from "./datos";

const num = (v: unknown) => Number(v ?? 0);

export interface ProcesoMora {
  id: string;
  empresa_id: string;
  empresa: string;
  abierto_el: string;
  informado_presidente_el: string | null;
  notificado_el: string | null;
  fecha_limite: string | null;
  resultado: "liquidado" | "baja" | null;
  cerrado_el: string | null;
  notas: string | null;
  vencido: number;
  dias_atraso: number;
}

export interface Candidato {
  empresa_id: string;
  nombre: string;
  vencido: number;
  dias_atraso: number;
}

export interface DatosMora {
  abiertos: ProcesoMora[];
  cerrados: ProcesoMora[];
  /** En mora (más de los días) y sin proceso abierto. */
  candidatos: Candidato[];
  plazoNotificar: number;
  plazoLiquidar: number;
  diasMora: number;
}

export async function cargarMora(): Promise<DatosMora> {
  const db = await clienteConSesion();
  const [procesos, estados, ajustes] = await Promise.all([
    db
      .from("procesos_mora")
      .select("id, empresa_id, abierto_el, informado_presidente_el, notificado_el, fecha_limite, resultado, cerrado_el, notas, empresas ( nombre )")
      .order("abierto_el", { ascending: false })
      .limit(100),
    db.from("v_estado_cuenta").select("empresa_id, nombre, estatus, vencido, dias_atraso"),
    db.from("cobranza_ajustes").select("dias_mora, plazo_notificar, plazo_liquidar").maybeSingle(),
  ]);
  for (const r of [procesos, estados, ajustes]) if (r.error) console.error("[mora] cargar:", r.error);

  const estadoDe = new Map((estados.data ?? []).map((e) => [e.empresa_id as string, e]));
  const lista: ProcesoMora[] = (procesos.data ?? []).map((p) => {
    const { empresas, ...resto } = p as typeof p & { empresas: { nombre: string } | null };
    const e = estadoDe.get(p.empresa_id);
    return {
      ...(resto as unknown as ProcesoMora),
      empresa: empresas?.nombre ?? "—",
      vencido: num(e?.vencido),
      dias_atraso: num(e?.dias_atraso),
    };
  });
  const abiertos = lista.filter((p) => !p.resultado);
  const conProceso = new Set(abiertos.map((p) => p.empresa_id));

  return {
    abiertos,
    cerrados: lista.filter((p) => p.resultado).slice(0, 30),
    candidatos: (estados.data ?? [])
      .filter((e) => (e.estatus as Estatus) === "mora" && !conProceso.has(e.empresa_id))
      .map((e) => ({ empresa_id: e.empresa_id, nombre: e.nombre, vencido: num(e.vencido), dias_atraso: num(e.dias_atraso) })),
    plazoNotificar: ajustes.data?.plazo_notificar ?? 10,
    plazoLiquidar: ajustes.data?.plazo_liquidar ?? 30,
    diasMora: ajustes.data?.dias_mora ?? 60,
  };
}

export interface DatosOficioMora {
  proceso: ProcesoMora;
  contacto: string;
  ciudad: string;
  cargos: { concepto: "inscripcion" | "mensualidad"; periodo: string; vence_el: string; pendiente: number }[];
  plazoLiquidar: number;
}

export async function cargarOficioMora(id: string): Promise<DatosOficioMora | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await clienteConSesion();
  const { data: p, error } = await db
    .from("procesos_mora")
    .select("id, empresa_id, abierto_el, informado_presidente_el, notificado_el, fecha_limite, resultado, cerrado_el, notas")
    .eq("id", id)
    .maybeSingle();
  if (error) console.error("[mora] oficio:", error);
  if (!p) return null;

  const [empresa, cargos, estado, ajustes] = await Promise.all([
    db.from("empresas").select("nombre, contacto_principal, ciudad").eq("id", p.empresa_id).maybeSingle(),
    db
      .from("v_cargos_saldo")
      .select("concepto, periodo, vence_el, pendiente")
      .eq("empresa_id", p.empresa_id)
      .gt("pendiente", 0)
      .order("vence_el"),
    db.from("v_estado_cuenta").select("vencido, dias_atraso").eq("empresa_id", p.empresa_id).maybeSingle(),
    db.from("cobranza_ajustes").select("plazo_liquidar").maybeSingle(),
  ]);

  return {
    proceso: {
      ...(p as unknown as ProcesoMora),
      empresa: empresa.data?.nombre ?? "—",
      vencido: num(estado.data?.vencido),
      dias_atraso: num(estado.data?.dias_atraso),
    },
    contacto: empresa.data?.contacto_principal ?? "",
    ciudad: empresa.data?.ciudad ?? "",
    cargos: (cargos.data ?? []).map((c) => ({ ...(c as DatosOficioMora["cargos"][number]), pendiente: num(c.pendiente) })),
    plazoLiquidar: ajustes.data?.plazo_liquidar ?? 30,
  };
}
