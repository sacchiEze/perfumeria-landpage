import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/admin-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminOrRedirect } from "@/lib/supabase/auth-guard";

export const metadata: Metadata = {
  title: {
    default: "Panel Admin | Maison Parfum",
    template: "%s | Admin Maison Parfum",
  },
  robots: {
    index: false,
    follow: false,
  },
};

function AdminShellFallback() {
  return (
    <div className="min-h-dvh bg-background">
      <div className="h-14 border-b border-border bg-card px-4 sm:px-6 flex items-center justify-between">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-8 w-24" />
      </div>
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-4">
        <Skeleton className="h-10 w-60" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  );
}

async function AdminProtectedShell({ children }: { children: React.ReactNode }) {
  const { email } = await requireAdminOrRedirect();

  return (
    <div className="min-h-dvh bg-background">
      <AdminNav email={email} />
      <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-5 sm:px-6 sm:pb-12 sm:pt-7">
        {children}
      </main>
    </div>
  );
}

export default function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AdminShellFallback />}>
      <AdminProtectedShell>{children}</AdminProtectedShell>
    </Suspense>
  );
}
