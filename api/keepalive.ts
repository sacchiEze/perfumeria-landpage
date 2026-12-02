import { createClient } from "@supabase/supabase-js";
import { handleSchedule } from "@vercel/schedules";

export const POST = handleSchedule(async (metadata) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for Supabase keepalive.",
    );
  }

  const supabase = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase
    .from("configuracion_tienda")
    .select("id, updated_at")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase keepalive failed: ${error.message}`);
  }

  console.info(
    `[keepalive] ${metadata.name} execution=${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()} rowId=${data?.id ?? "none"}`,
  );
});
