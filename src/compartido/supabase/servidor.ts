import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/**
 * Cliente de Supabase con la sesión del usuario (cookies). Solo para el panel:
 * Server Components, Server Functions y Route Handlers.
 */
export async function clienteConSesion() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.NEXT_PUBLIC_SUPABASE_KEY;
  if (!url || !llave) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_KEY para usar el panel.");
  }

  const almacen = await cookies();
  return createServerClient(url, llave, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (porGuardar) => {
        try {
          for (const { name, value, options } of porGuardar) almacen.set(name, value, options);
        } catch {
          // En un Server Component no se pueden escribir cookies; el proxy
          // (src/proxy.ts) se encarga de renovar la sesión.
        }
      },
    },
  });
}
