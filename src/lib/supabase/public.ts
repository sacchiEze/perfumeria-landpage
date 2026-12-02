import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

/**
 * Cliente anónimo stateless SIN cookies para consultas públicas cacheadas (ISR / 'use cache').
 * Devuelve null si las variables de entorno de Supabase todavía no fueron configuradas.
 */
export function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (
    !url ||
    !key ||
    !url.startsWith("https://") ||
    url.includes("tu-proyecto-id") ||
    key.includes("tu_clave_publica")
  ) {
    return null;
  }

  return createSupabaseClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
