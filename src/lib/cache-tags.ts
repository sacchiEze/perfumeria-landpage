import { revalidatePath, updateTag } from "next/cache";

export const CACHE_TAGS = {
  CATALOGO: "catalogo",
  TIENDA: "configuracion-tienda",
  perfume: (slug: string) => `perfume:${slug}`,
} as const;

export function revalidateStorefront(options?: {
  slug?: string;
  previousSlug?: string;
  configChanged?: boolean;
}) {
  updateTag(CACHE_TAGS.CATALOGO);

  if (options?.slug) {
    updateTag(CACHE_TAGS.perfume(options.slug));
  }
  if (options?.previousSlug && options.previousSlug !== options.slug) {
    updateTag(CACHE_TAGS.perfume(options.previousSlug));
  }
  if (options?.configChanged) {
    updateTag(CACHE_TAGS.TIENDA);
  }

  revalidatePath("/", "layout");
}
