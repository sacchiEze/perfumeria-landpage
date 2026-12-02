import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductForm } from "@/components/admin/product-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminOrRedirect } from "@/lib/supabase/auth-guard";

export const metadata: Metadata = {
  title: "Nuevo perfume",
};

function NewProductSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-9 w-52" />
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

async function NewProductContent() {
  await requireAdminOrRedirect();
  return <ProductForm mode="create" />;
}

export default function NewProductPage() {
  return (
    <Suspense fallback={<NewProductSkeleton />}>
      <NewProductContent />
    </Suspense>
  );
}
