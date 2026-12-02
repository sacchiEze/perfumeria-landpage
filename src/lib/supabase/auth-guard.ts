import { redirect } from "next/navigation";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/server";

export async function requireAdmin() {
  if (!hasSupabaseEnv()) {
    throw new Error("Supabase no está configurado todavía.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || !claims?.sub) {
    throw new Error("No autorizado. Iniciá sesión nuevamente.");
  }

  return {
    supabase,
    userId: claims.sub as string,
    email: (claims.email as string | undefined) ?? null,
  };
}

export async function requireAdminOrRedirect() {
  if (!hasSupabaseEnv()) {
    redirect("/admin/login");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || !claims?.sub) {
    redirect("/admin/login");
  }

  return {
    supabase,
    userId: claims.sub as string,
    email: (claims.email as string | undefined) ?? null,
  };
}
