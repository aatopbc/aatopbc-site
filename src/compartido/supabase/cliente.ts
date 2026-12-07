import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente de Supabase con la llave pública (solo lectura por las reglas RLS).
 * Devuelve `null` si faltan las variables de entorno: en ese caso el sitio
 * usa los archivos .ts de siempre.
 */
export function clienteSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.NEXT_PUBLIC_SUPABASE_KEY;
  if (!url || !llave) return null;
  return createClient(url, llave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
