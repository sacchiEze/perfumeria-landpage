import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft, Database, KeyRound } from "lucide-react";
import { LoginForm } from "@/components/admin/login-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Ingresar | Admin",
  robots: { index: false, follow: false },
};

function SupabaseSetupNotice() {
  return (
    <Card className="w-full max-w-lg border-accent/40 bg-card shadow-sm">
      <CardHeader className="space-y-2">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <CardTitle className="font-serif text-2xl font-semibold">
          Falta configurar Supabase
        </CardTitle>
        <CardDescription>
          Todavía no se detectaron las variables de entorno en <code className="font-mono text-xs bg-surface px-1.5 py-0.5 rounded">.env.local</code>.
          La tienda pública funciona en modo demostración mientras terminás el setup.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 text-sm text-foreground">
        <div className="rounded-xl border border-border bg-surface/70 p-3.5 space-y-2">
          <p className="font-medium flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <KeyRound className="h-3.5 w-3.5" />
            1. Variables en .env.local
          </p>
          <pre className="overflow-x-auto rounded-lg bg-card p-2.5 text-xs font-mono border border-border">
{`NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=tu_clave_publica`}
          </pre>
        </div>

        <div className="rounded-xl border border-border bg-surface/70 p-3.5 space-y-1.5">
          <p className="font-medium flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Database className="h-3.5 w-3.5" />
            2. Esquema y administrador único
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Ejecutá <code className="font-mono text-foreground">supabase/migrations/0001_init_boutique_schema.sql</code> en el SQL Editor de Supabase, creá tu usuario en Authentication y registralo en <code className="font-mono text-foreground">private.admin_users</code>.
          </p>
        </div>

        <Button variant="outline" className="w-full" asChild>
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Volver a la tienda pública
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

async function LoginGate() {
  await connection();

  if (!hasSupabaseEnv()) {
    return <SupabaseSetupNotice />;
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) {
    redirect("/admin");
  }

  return <LoginForm />;
}

function LoginSkeleton() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-full" />
      </CardHeader>
      <CardContent className="space-y-4">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </CardContent>
    </Card>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10">
      <Suspense fallback={<LoginSkeleton />}>
        <LoginGate />
      </Suspense>
    </div>
  );
}
