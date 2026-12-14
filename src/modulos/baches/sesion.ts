import "server-only";

import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";

import { COOKIE_SESION, SESION_DIAS, type OperadorPublico } from "./datos";
import { clienteServidor } from "./servidor";

// Sesión de los operadores: una cookie httpOnly con un JWT firmado por el
// servidor (BACHES_SESION_SECRETO). Lleva el id del operador y su
// `sesion_version`; en cada petición se compara con la base, así una baja o
// un PIN nuevo cierran las sesiones anteriores al momento.

export interface OperadorConSesion extends OperadorPublico {
  id: string;
}

function secreto(): Uint8Array | null {
  const s = process.env.BACHES_SESION_SECRETO;
  return s && s.length >= 32 ? new TextEncoder().encode(s) : null;
}

/** Crea la cookie de sesión. Solo en Route Handlers o Server Functions. */
export async function iniciarSesion(operadorId: string, version: number): Promise<void> {
  const llave = secreto();
  if (!llave) throw new Error("Falta BACHES_SESION_SECRETO (32 caracteres o más).");
  const token = await new SignJWT({ v: version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(operadorId)
    .setIssuedAt()
    .setExpirationTime(`${SESION_DIAS}d`)
    .sign(llave);

  (await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESION_DIAS * 24 * 60 * 60,
  });
}

export async function cerrarSesion(): Promise<void> {
  (await cookies()).delete(COOKIE_SESION);
}

/**
 * El operador de la cookie, solo si su firma es válida, sigue `activo` y su
 * versión de sesión no cambió. Si no, null.
 */
export async function operadorActual(): Promise<OperadorConSesion | null> {
  const llave = secreto();
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  if (!llave || !token) return null;

  let id: string | undefined;
  let version: unknown;
  try {
    const { payload } = await jwtVerify(token, llave, { algorithms: ["HS256"] });
    id = payload.sub;
    version = payload.v;
  } catch {
    return null;
  }
  if (!id || typeof version !== "number") return null;

  const db = clienteServidor();
  if (!db) return null;
  const { data } = await db
    .from("bache_operadores")
    .select("id, nombre, empresa, estado, sesion_version")
    .eq("id", id)
    .maybeSingle();
  if (!data || data.estado !== "activo" || data.sesion_version !== version) return null;

  return { id: data.id, nombre: data.nombre, empresa: data.empresa };
}
