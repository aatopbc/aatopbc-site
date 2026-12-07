"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, type EmailOtpType } from "@supabase/supabase-js";

import { clienteConSesion } from "@/compartido/supabase/servidor";

export interface EstadoEntrar {
  estado: "inicial" | "enviado" | "error";
  mensaje?: string;
  email?: string;
}

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Dirección pública del sitio (aatopbc.com, la vista previa o localhost). */
async function origen(): Promise<string> {
  if (process.env.SITIO_URL) return process.env.SITIO_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "aatopbc.com";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

/** Paso 1: la empresa escribe su correo y recibe el enlace para entrar. */
export async function enviarEnlace(
  _anterior: EstadoEntrar,
  datos: FormData,
): Promise<EstadoEntrar> {
  const email = String(datos.get("email") ?? "").trim().toLowerCase();
  if (!CORREO.test(email) || email.length > 254) {
    return { estado: "error", mensaje: "Escribe un correo válido.", email };
  }

  // Flujo "implicit": el enlace del correo funciona aunque se abra en otro
  // navegador o en el celular (el flujo PKCE exige el mismo navegador).
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await db.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${await origen()}/panel/auth/confirmar` },
  });

  if (error?.status === 429) {
    console.error("[panel] signInWithOtp 429:", error.code, error.message);
    return {
      estado: "error",
      mensaje: "Se pidieron demasiados enlaces seguidos. Espera unos minutos e inténtalo de nuevo.",
      email,
    };
  }
  if (error) {
    // Un correo fuera de la lista también cae aquí. No se le dice al usuario
    // si su correo está registrado o no, para no revelar la lista.
    console.error("[panel] signInWithOtp:", error.status, error.code, error.message);
  }

  return { estado: "enviado", email };
}

const TIPOS: EmailOtpType[] = ["email", "magiclink", "signup", "invite", "email_change"];

/** Paso 2: la empresa abre el enlace y presiona «Entrar al panel». */
export async function confirmarEntrada(datos: FormData) {
  const tokenHash = String(datos.get("token_hash") ?? "");
  const codigo = String(datos.get("code") ?? "");
  const tipoRecibido = String(datos.get("type") ?? "email") as EmailOtpType;
  const tipo = TIPOS.includes(tipoRecibido) ? tipoRecibido : "email";

  const db = await clienteConSesion();

  if (tokenHash) {
    // Plantilla propia (supabase/plantillas/enlace-acceso.html): funciona
    // aunque el correo se abra en otro dispositivo.
    const { error } = await db.auth.verifyOtp({ token_hash: tokenHash, type: tipo });
    if (error) {
      console.error("[panel] verifyOtp:", error.status, error.code, error.message);
      redirect("/panel/entrar?error=enlace");
    }
  } else if (codigo) {
    // Plantilla estándar de Supabase: solo funciona en el mismo navegador
    // donde se pidió el enlace.
    const { error } = await db.auth.exchangeCodeForSession(codigo);
    if (error) {
      console.error("[panel] exchangeCodeForSession:", error.status, error.code, error.message);
      redirect("/panel/entrar?error=navegador");
    }
  } else {
    redirect("/panel/entrar?error=enlace");
  }
  redirect("/panel");
}

/**
 * Plantilla estándar de Supabase: el enlace regresa con la sesión en el
 * fragmento de la URL (#access_token=…). El navegador la manda aquí y el
 * servidor la valida con Supabase antes de guardarla en cookies.
 */
export async function entrarConTokens(accessToken: string, refreshToken: string) {
  if (!accessToken || !refreshToken) redirect("/panel/entrar?error=enlace");
  const db = await clienteConSesion();
  const { error } = await db.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (error) {
    console.error("[panel] setSession:", error.status, error.code, error.message);
    redirect("/panel/entrar?error=enlace");
  }
  redirect("/panel");
}

export async function salir() {
  const db = await clienteConSesion();
  await db.auth.signOut();
  redirect("/panel/entrar");
}
