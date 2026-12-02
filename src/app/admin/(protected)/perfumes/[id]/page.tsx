import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminProductById } from "@/lib/actions/admin/product-actions";
import { requireAdminOrRedirect } from "@/lib/supabase/auth-guard";

export const metadata: Metadata = {
  title: "Editar perfume",
};

function EditProductSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-72 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}

async function EditProductLoader({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireAdminOrRedirect();
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);

  const product = await getAdminProductById(id);
  if (!product) {
    notFound();
  }

  return (
    <ProductForm
      mode="edit"
      product={product}
      initialTab={tab === "fotos" ? "fotos" : "datos"}
    />
  );
}

export default function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<EditProductSkeleton />}>
      <EditProductLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
