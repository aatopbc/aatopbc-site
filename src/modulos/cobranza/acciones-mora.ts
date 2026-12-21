"use server";

import { revalidatePath } from "next/cache";

import { clienteConSesion } from "@/compartido/supabase/servidor";
import { clienteServidor } from "@/modulos/baches/servidor";
import { obtenerSesion } from "@/modulos/panel/sesion";

import { enviarCorreoTesoreria, sitio } from "./correo";
import { dinero, fecha } from "./formato";

const esId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

async function puedeCobrar() {
  return (await obtenerSesion())?.esTesoreria === true;
}

function refrescar(empresa?: string) {
  revalidatePath("/panel/tesoreria/mora");
  revalidatePath("/panel/tesoreria");
  if (empresa) revalidatePath(`/panel/tesoreria/empresa/${empresa}`);
  revalidatePath("/panel/estado-cuenta");
}

export async function abrirMora(datos: FormData) {
  const empresa = datos.get("empresa");
  if (!(await puedeCobrar()) || !esId(empresa)) return;
  const db = await clienteConSesion();
  const { error } = await db.rpc("cobranza_mora_abrir", { p_empresa: empresa });
  if (error) console.error("[mora] abrir:", error);
  refrescar(empresa);
}

export async function informarMora(datos: FormData) {
  const proceso = datos.get("proceso");
  if (!(await puedeCobrar()) || !esId(proceso)) return;
  const db = await clienteConSesion();
  const { error } = await db.rpc("cobranza_mora_informar", { p_proceso: proceso });
  if (error) console.error("[mora] informar:", error);
  refrescar();
}

/** Registra la notificación al socio y, si se pide, le manda el aviso por correo. */
export async function notificarMora(datos: FormData) {
  const proceso = datos.get("proceso");
  const dia = String(datos.get("fecha") ?? "");
  if (!(await puedeCobrar()) || !esId(proceso) || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return;

  const db = await clienteConSesion();
  const { data: limite, error } = await db.rpc("cobranza_mora_notificar", { p_proceso: proceso, p_fecha: dia });
  if (error) {
    console.error("[mora] notificar:", error);
    return;
  }

  if (datos.get("correo") === "si") {
    const { data: p } = await db.from("procesos_mora").select("empresa_id, empresas ( nombre )").eq("id", proceso).maybeSingle();
    const { data: estado } = p
      ? await db.from("v_estado_cuenta").select("vencido").eq("empresa_id", p.empresa_id).maybeSingle()
      : { data: null };
    // Los correos de la empresa solo los lee la llave secreta.
    const servicio = clienteServidor();
    const { data: correos } =
      p && servicio
        ? await servicio.from("v_correos_cobranza").select("correos").eq("empresa_id", p.empresa_id).maybeSingle()
        : { data: null };
    const nombre = (p as { empresas?: { nombre?: string } | null } | null)?.empresas?.nombre ?? "";
    const enviado = await enviarCorreoTesoreria({
      para: (correos?.correos as string[] | undefined) ?? [],
      asunto: "Notificación de adeudo — Estatutos, Art. 20",
      parrafos: [
        `Hola, ${nombre}:`,
        `Por acuerdo de la Presidencia de la AATOPBC te notificamos que tu empresa tiene un adeudo vencido de ${dinero(Number(estado?.vencido ?? 0))} con más de dos meses de atraso.`,
        `Conforme al Art. 20 de los Estatutos Sociales, tienes hasta el ${fecha(String(limite))} para liquidarlo. Si no se liquida en ese plazo, el Consejo podrá dar de baja a la empresa y anotarlo en el Libro de Registro. Para reingresar se cubre el adeudo más la cuota de admisión.`,
        "Si ya pagaste, sube tu comprobante en el panel de socios para que la Tesorería lo valide.",
      ],
      boton: { texto: "Ver mi estado de cuenta", href: `${sitio()}/panel/estado-cuenta` },
    });
    if (!enviado) console.error("[mora] notificar: el correo no salió (revisa SMTP_USUARIO/SMTP_CONTRASENA)");
  }
  refrescar();
}

export async function cerrarMora(datos: FormData) {
  const proceso = datos.get("proceso");
  const resultado = datos.get("resultado");
  const nota = String(datos.get("nota") ?? "").trim().slice(0, 500);
  if (!(await puedeCobrar()) || !esId(proceso) || (resultado !== "liquidado" && resultado !== "baja")) return;
  if (resultado === "baja" && !nota) return;
  const db = await clienteConSesion();
  const { error } = await db.rpc("cobranza_mora_cerrar", { p_proceso: proceso, p_resultado: resultado, p_nota: nota });
  if (error) console.error("[mora] cerrar:", error);
  refrescar();
}
