// PIN de 6 dígitos de los operadores: se genera al aprobar y solo se guarda su
// hash (scrypt, incluido en Node; no hace falta bcrypt).

import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

const scrypt = (pin: string, sal: Buffer, largo: number, opciones: ScryptOptions) =>
  new Promise<Buffer>((resolver, rechazar) =>
    scryptCb(pin, sal, largo, opciones, (error, llave) => (error ? rechazar(error) : resolver(llave))),
  );

const N = 16384;
const R = 8;
const P = 1;
const LARGO = 32;

/** PIN aleatorio de 6 dígitos (puede empezar con 0). */
export function generarPin(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/** Formato: scrypt$N$r$p$sal$hash (sal y hash en base64url). */
export async function hashPin(pin: string): Promise<string> {
  const sal = randomBytes(16);
  const llave = await scrypt(pin, sal, LARGO, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${sal.toString("base64url")}$${llave.toString("base64url")}`;
}

export async function verificarPin(pin: string, guardado: string | null | undefined): Promise<boolean> {
  const partes = guardado?.split("$");
  if (!partes || partes.length !== 6 || partes[0] !== "scrypt") {
    // Mismo tiempo de respuesta aunque el número no exista o no tenga PIN.
    await scrypt(pin, randomBytes(16), LARGO, { N, r: R, p: P });
    return false;
  }
  const [, n, r, p, sal, hash] = partes;
  const esperado = Buffer.from(hash, "base64url");
  const llave = await scrypt(pin, Buffer.from(sal, "base64url"), esperado.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  return llave.length === esperado.length && timingSafeEqual(llave, esperado);
}
