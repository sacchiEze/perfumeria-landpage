import { Suspense } from "react";
import { AdminProductList } from "@/components/admin/admin-product-list";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminProducts } from "@/lib/actions/admin/product-actions";
import { requireAdminOrRedirect } from "@/lib/supabase/auth-guard";

function AdminCatalogSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-11 w-40" />
      </div>
      <Skeleton className="h-11 w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>
      <div className="space-y-2.5">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    </div>
  );
}

async function AdminCatalogLoader() {
  await requireAdminOrRedirect();
  const products = await getAdminProducts();

  return <AdminProductList initialProducts={products} />;
}

export default function AdminHomePage() {
  return (
    <Suspense fallback={<AdminCatalogSkeleton />}>
      <AdminCatalogLoader />
    </Suspense>
  );
}
