import { Suspense } from "react";
import type { Metadata } from "next";
import { StoreConfigForm } from "@/components/admin/store-config-form";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getAdminStoreConfig,
  getStorageUsageAction,
} from "@/lib/actions/admin/store-config-actions";
import { requireAdminOrRedirect } from "@/lib/supabase/auth-guard";

export const metadata: Metadata = {
  title: "Configuración de tienda",
};

function StoreConfigSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-44 w-full rounded-xl" />
    </div>
  );
}

async function StoreConfigLoader() {
  await requireAdminOrRedirect();
  const [config, storage] = await Promise.all([
    getAdminStoreConfig(),
    getStorageUsageAction(),
  ]);

  return (
    <StoreConfigForm initialConfig={config} initialStorage={storage} />
  );
}

export default function AdminStoreConfigPage() {
  return (
    <Suspense fallback={<StoreConfigSkeleton />}>
      <StoreConfigLoader />
    </Suspense>
  );
}
