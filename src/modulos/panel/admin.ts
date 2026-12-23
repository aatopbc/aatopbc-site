"use server";

// Acciones de /panel/admin. Cada una revisa que la sesión sea de un
// administrador, y además la base lo vuelve a revisar (soy_admin()).

import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ETIQUETA_DATOS } from "@/compartido/datos-sitio";
import { clienteConSesion } from "@/compartido/supabase/servidor";
import { ETIQUETA_FLOTILLA } from "@/modulos/flotilla/publico";

import { COOKIE_EMPRESA, obtenerSesion } from "./sesion";
import { correoAcceso, datosEmpresaAdmin, empresaNueva, erroresPorCampo, slugDe } from "./validacion";

const esId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

async function soloAdmin() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/panel/entrar");
  if (!sesion.esAdmin) redirect("/panel");
  return sesion;
}

function publicar() {
  updateTag(ETIQUETA_DATOS);
  // Ocultar o mostrar una empresa cambia los totales de la flotilla.
  updateTag(ETIQUETA_FLOTILLA);
  revalidatePath("/", "layout");
}

/** Solo rutas del propio panel, para no redirigir a otro sitio. */
const volverA = (v: FormDataEntryValue | null, porDefecto: string) =>
  typeof v === "string" && /^\/panel\/admin(\/[\w-]*)*(\?[\w=&-]*)?$/.test(v) ? v : porDefecto;

const con = (ruta: string, param: string) => `${ruta}${ruta.includes("?") ? "&" : "?"}${param}`;

// ─── Editar una empresa como administrador ─────────────────────────────────

export async function administrarEmpresa(datos: FormData) {
  await soloAdmin();
  const id = datos.get("id");
  if (!esId(id)) redirect("/panel/admin");
  (await cookies()).set(COOKIE_EMPRESA, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/panel",
    maxAge: 60 * 60 * 8,
  });
  redirect("/panel");
}

export async function dejarDeAdministrar() {
  (await cookies()).delete({ name: COOKIE_EMPRESA, path: "/panel" });
  redirect("/panel/admin");
}

// ─── Correo de acceso ───────────────────────────────────────────────────────

export async function guardarAcceso(datos: FormData) {
  await soloAdmin();
  const empresaId = datos.get("empresa_id");
  if (!esId(empresaId)) redirect("/panel/admin");
  const ruta = `/panel/admin/empresas/${empresaId}`;

  const revisado = correoAcceso.safeParse(datos.get("email") ?? "");
  if (!revisado.success) redirect(con(ruta, "error=correo"));
  const email = revisado.data;

  const db = await clienteConSesion();
  // Solo el correo titular; los colaboradores se administran aparte.
  const { data: actual } = await db
    .from("accesos")
    .select("email")
    .eq("empresa_id", empresaId)
    .eq("colaborador", false)
    .maybeSingle();
  if (actual?.email === email) redirect(con(ruta, "ok=sin-cambios"));

  const { error } = actual
    ? await db.from("accesos").update({ email }).eq("empresa_id", empresaId).eq("colaborador", false)
    : await db.from("accesos").insert({ email, empresa_id: empresaId });
  if (error) {
    console.error("[panel] guardarAcceso:", error);
    redirect(con(ruta, error.code === "23505" ? "error=correo-usado" : "error=acceso"));
  }
  redirect(con(ruta, "ok=acceso"));
}

// ─── Colaboradores ──────────────────────────────────────────────────────────
// Hasta 3 por empresa (la base lo revisa). Entran con todo el panel menos la cobranza.

export async function agregarColaborador(datos: FormData) {
  await soloAdmin();
  const empresaId = datos.get("empresa_id");
  if (!esId(empresaId)) redirect("/panel/admin");
  const ruta = `/panel/admin/empresas/${empresaId}`;

  const revisado = correoAcceso.safeParse(datos.get("email") ?? "");
  if (!revisado.success) redirect(con(ruta, "error=correo"));

  const db = await clienteConSesion();
  const { error } = await db
    .from("accesos")
    .insert({ email: revisado.data, empresa_id: empresaId, colaborador: true });
  if (error) {
    console.error("[panel] agregarColaborador:", error);
    if (error.code === "23505") redirect(con(ruta, "error=correo-usado"));
    if (error.message.includes("hasta 3 colaboradores")) redirect(con(ruta, "error=colaboradores-limite"));
    redirect(con(ruta, "error=colaborador"));
  }
  redirect(con(ruta, "ok=colaborador"));
}

export async function quitarColaborador(datos: FormData) {
  await soloAdmin();
  const empresaId = datos.get("empresa_id");
  const email = datos.get("email");
  if (!esId(empresaId) || typeof email !== "string") redirect("/panel/admin");
  const ruta = `/panel/admin/empresas/${empresaId}`;

  const db = await clienteConSesion();
  const { error } = await db
    .from("accesos")
    .delete()
    .eq("email", email)
    .eq("empresa_id", empresaId)
    .eq("colaborador", true);
  if (error) {
    console.error("[panel] quitarColaborador:", error);
    redirect(con(ruta, "error=colaborador"));
  }
  redirect(con(ruta, "ok=colaborador-quitado"));
}

// ─── Nombre y visibilidad ───────────────────────────────────────────────────

export async function guardarEmpresaAdmin(datos: FormData) {
  await soloAdmin();
  const id = datos.get("id");
  if (!esId(id)) redirect("/panel/admin");
  const ruta = volverA(datos.get("volver"), `/panel/admin/empresas/${id}`);

  const revisado = datosEmpresaAdmin.safeParse({
    nombre: datos.get("nombre") ?? "",
    activo: datos.get("activo") === "true",
  });
  if (!revisado.success) redirect(con(ruta, "error=nombre"));

  const db = await clienteConSesion();
  const { error } = await db.rpc("admin_guardar_empresa", {
    p_id: id,
    p_nombre: revisado.data.nombre,
    p_activo: revisado.data.activo,
  });
  if (error) {
    console.error("[panel] guardarEmpresaAdmin:", error);
    redirect(con(ruta, error.code === "23505" ? "error=nombre-usado" : "error=empresa"));
  }
  publicar();
  redirect(con(ruta, "ok=empresa"));
}

// ─── Empresa nueva ──────────────────────────────────────────────────────────

export interface ResultadoEmpresaNueva {
  mensaje: string;
  errores?: Record<string, string>;
}

export async function crearEmpresa(_previo: ResultadoEmpresaNueva | null, datos: FormData): Promise<ResultadoEmpresaNueva> {
  await soloAdmin();
  const revisado = empresaNueva.safeParse({
    nombre: datos.get("nombre") ?? "",
    ciudad: datos.get("ciudad") ?? "",
    contacto: datos.get("contacto") ?? "",
    email: datos.get("email") ?? "",
  });
  if (!revisado.success) {
    return { mensaje: "Revisa los campos marcados.", errores: erroresPorCampo(revisado.error) };
  }
  const { nombre, ciudad, contacto, email } = revisado.data;

  const db = await clienteConSesion();
  const base = slugDe(nombre) || "socio";
  const { data: usados } = await db.from("empresas").select("slug").like("slug", `${base}%`);
  const ocupados = new Set((usados ?? []).map((e) => e.slug));
  let slug = base;
  for (let n = 2; ocupados.has(slug); n++) slug = `${base}-${n}`;

  const { data: id, error } = await db.rpc("admin_crear_empresa", {
    p_nombre: nombre,
    p_slug: slug,
    p_ciudad: ciudad,
    p_contacto: contacto,
    p_email: email,
  });
  if (error) {
    console.error("[panel] crearEmpresa:", error);
    if (error.code === "23505") {
      return error.message.includes("accesos")
        ? { mensaje: "Ese correo ya tiene acceso al panel.", errores: { email: "Ya lo usa otra empresa o un administrador." } }
        : { mensaje: "Ya existe una empresa con ese nombre.", errores: { nombre: "Ya existe una empresa con ese nombre." } };
    }
    return { mensaje: "No se pudo agregar la empresa. Inténtalo de nuevo en un momento." };
  }
  redirect(`/panel/admin/empresas/${id}?ok=nueva`);
}

// ─── Deshacer ───────────────────────────────────────────────────────────────

export async function deshacerCambio(datos: FormData) {
  await soloAdmin();
  const ruta = volverA(datos.get("volver"), "/panel/admin/historial");
  const id = Number(datos.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) redirect(ruta);

  const db = await clienteConSesion();
  const { error } = await db.rpc("deshacer_cambio", { p_id: id });
  if (error) {
    console.error("[panel] deshacerCambio:", error);
    redirect(con(ruta, "error=deshacer"));
  }
  publicar();
  redirect(con(ruta, "ok=deshecho"));
}
