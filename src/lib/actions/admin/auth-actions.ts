"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/server";

export interface LoginActionState {
  error: string | null;
}

const loginSchema = z.object({
  email: z.string().trim().email("Ingresá un email válido."),
  password: z.string().min(1, "Ingresá tu contraseña."),
});

export async function loginAdminAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  if (!hasSupabaseEnv()) {
    return {
      error: "Supabase todavía no está configurado en .env.local.",
    };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Completá email y contraseña.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    if (error.message.toLowerCase().includes("rate")) {
      return {
        error: "Demasiados intentos seguidos. Esperá unos minutos e intentá de nuevo.",
      };
    }
    return {
      error: "Email o contraseña incorrectos.",
    };
  }

  redirect("/admin");
}

export async function logoutAdminAction(): Promise<void> {
  if (hasSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/admin/login");
}
