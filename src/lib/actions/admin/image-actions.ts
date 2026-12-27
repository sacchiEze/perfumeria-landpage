"use server";

import { z } from "zod";
import { revalidateStorefront } from "@/lib/cache-tags";
import { requireAdmin } from "@/lib/supabase/auth-guard";
import type { ProductImage } from "@/types/domain";

const registerImageSchema = z.object({
  productoId: z.string().uuid(),
  storagePath: z.string().trim().min(3).max(400),
  publicUrl: z.string().trim().url(),
  altText: z.string().trim().max(200).nullable().optional(),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  sizeBytes: z.number().int().positive().max(524288).nullable().optional(),
});

const imageActionSchema = z.object({
  productoId: z.string().uuid(),
  imagenId: z.string().uuid(),
});

const reorderImagesSchema = z.object({
  productoId: z.string().uuid(),
  orderedImageIds: z.array(z.string().uuid()).min(1),
});

const replaceImageSchema = z.object({
  productoId: z.string().uuid(),
  imagenId: z.string().uuid(),
  storagePath: z.string().trim().min(3).max(400),
  publicUrl: z.string().trim().url(),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  sizeBytes: z.number().int().positive().max(524288).nullable().optional(),
});

export async function registerProductImageAction(input: {
  productoId: string;
  storagePath: string;
  publicUrl: string;
  altText?: string | null;
  width?: number | null;
  height?: number | null;
  sizeBytes?: number | null;
}): Promise<{ ok: true; image: ProductImage } | { ok: false; error: string }> {
  const { supabase } = await requireAdmin();

  const parsed = registerImageSchema.safeParse(input);
  if (!parsed.success) {
    if (input.storagePath) {
      await supabase.storage.from("perfumes").remove([input.storagePath]);
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Metadatos de imagen inválidos.",
    };
  }

  const data = parsed.data;

  const { data: product, error: productError } = await supabase
    .from("productos")
    .select("slug")
    .eq("id", data.productoId)
    .maybeSingle();

  if (productError || !product) {
    await supabase.storage.from("perfumes").remove([data.storagePath]);
    return { ok: false, error: "El perfume asociado no existe." };
  }

  const { data: existingImages } = await supabase
    .from("producto_imagenes")
    .select("id, orden, es_portada")
    .eq("producto_id", data.productoId);

  const images = existingImages ?? [];
  const nextOrden =
    images.length > 0 ? Math.max(...images.map((img) => img.orden)) + 1 : 0;
  const esPortada = images.length === 0 || !images.some((img) => img.es_portada);

  const { data: inserted, error: insertError } = await supabase
    .from("producto_imagenes")
    .insert({
      producto_id: data.productoId,
      storage_path: data.storagePath,
      public_url: data.publicUrl,
      alt_text: data.altText ?? null,
      orden: nextOrden,
      es_portada: esPortada,
      width: data.width ?? null,
      height: data.height ?? null,
      size_bytes: data.sizeBytes ?? null,
    })
    .select("*")
    .single();

  if (insertError || !inserted) {
    await supabase.storage.from("perfumes").remove([data.storagePath]);
    return {
      ok: false,
      error: "No se pudo registrar la imagen en la base de datos.",
    };
  }

  revalidateStorefront({ slug: product.slug });

  return {
    ok: true,
    image: {
      id: inserted.id,
      producto_id: inserted.producto_id,
      storage_path: inserted.storage_path,
      public_url: inserted.public_url,
      alt_text: inserted.alt_text,
      orden: inserted.orden,
      es_portada: inserted.es_portada,
      width: inserted.width,
      height: inserted.height,
      size_bytes: inserted.size_bytes,
    },
  };
}

export async function setCoverImageAction(input: {
  productoId: string;
  imagenId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase } = await requireAdmin();

  const parsed = imageActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Identificadores inválidos." };
  }

  const { data: product } = await supabase
    .from("productos")
    .select("slug")
    .eq("id", parsed.data.productoId)
    .maybeSingle();

  if (!product) {
    return { ok: false, error: "Perfume no encontrado." };
  }

  const { error } = await supabase.rpc("set_imagen_portada", {
    p_producto_id: parsed.data.productoId,
    p_imagen_id: parsed.data.imagenId,
  });

  if (error) {
    return { ok: false, error: "No se pudo actualizar la imagen portada." };
  }

  revalidateStorefront({ slug: product.slug });
  return { ok: true };
}

export async function reorderProductImagesAction(input: {
  productoId: string;
  orderedImageIds: string[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase } = await requireAdmin();

  const parsed = reorderImagesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Orden de imágenes inválido." };
  }

  const { data: product } = await supabase
    .from("productos")
    .select("slug")
    .eq("id", parsed.data.productoId)
    .maybeSingle();

  if (!product) {
    return { ok: false, error: "Perfume no encontrado." };
  }

  const updates = parsed.data.orderedImageIds.map((imgId, index) =>
    supabase
      .from("producto_imagenes")
      .update({ orden: index })
      .eq("id", imgId)
      .eq("producto_id", parsed.data.productoId),
  );

  const results = await Promise.all(updates);
  const failed = results.find((res) => res.error);
  if (failed?.error) {
    return { ok: false, error: "No se pudo guardar el nuevo orden de fotos." };
  }

  revalidateStorefront({ slug: product.slug });
  return { ok: true };
}

export async function deleteProductImageAction(input: {
  productoId: string;
  imagenId: string;
}): Promise<{ ok: true; promotedCoverId: string | null } | { ok: false; error: string }> {
  const { supabase } = await requireAdmin();

  const parsed = imageActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Identificadores inválidos." };
  }

  const { data: product } = await supabase
    .from("productos")
    .select("slug")
    .eq("id", parsed.data.productoId)
    .maybeSingle();

  if (!product) {
    return { ok: false, error: "Perfume no encontrado." };
  }

  const { data: deleted, error: deleteError } = await supabase
    .from("producto_imagenes")
    .delete()
    .eq("id", parsed.data.imagenId)
    .eq("producto_id", parsed.data.productoId)
    .select("storage_path, es_portada")
    .maybeSingle();

  if (deleteError || !deleted) {
    return { ok: false, error: "No se pudo eliminar la imagen." };
  }

  if (deleted.storage_path && !deleted.storage_path.startsWith("external/")) {
    await supabase.storage.from("perfumes").remove([deleted.storage_path]);
  }

  let promotedCoverId: string | null = null;
  if (deleted.es_portada) {
    const { data: nextImages } = await supabase
      .from("producto_imagenes")
      .select("id")
      .eq("producto_id", parsed.data.productoId)
      .order("orden", { ascending: true })
      .limit(1);

    if (nextImages && nextImages.length > 0) {
      promotedCoverId = nextImages[0].id;
      await supabase.rpc("set_imagen_portada", {
        p_producto_id: parsed.data.productoId,
        p_imagen_id: promotedCoverId,
      });
    }
  }

  revalidateStorefront({ slug: product.slug });
  return { ok: true, promotedCoverId };
}

export async function replaceProductImageAction(input: {
  productoId: string;
  imagenId: string;
  storagePath: string;
  publicUrl: string;
  width?: number | null;
  height?: number | null;
  sizeBytes?: number | null;
}): Promise<{ ok: true; image: ProductImage } | { ok: false; error: string }> {
  const { supabase } = await requireAdmin();

  const parsed = replaceImageSchema.safeParse(input);
  if (!parsed.success) {
    if (input.storagePath) {
      await supabase.storage.from("perfumes").remove([input.storagePath]);
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Metadatos de imagen inválidos.",
    };
  }

  const data = parsed.data;

  const { data: product } = await supabase
    .from("productos")
    .select("slug")
    .eq("id", data.productoId)
    .maybeSingle();

  if (!product) {
    await supabase.storage.from("perfumes").remove([data.storagePath]);
    return { ok: false, error: "Perfume no encontrado." };
  }

  const { data: existing } = await supabase
    .from("producto_imagenes")
    .select("id, storage_path")
    .eq("id", data.imagenId)
    .eq("producto_id", data.productoId)
    .maybeSingle();

  if (!existing) {
    await supabase.storage.from("perfumes").remove([data.storagePath]);
    return { ok: false, error: "La imagen original no existe." };
  }

  const { data: updated, error: updateError } = await supabase
    .from("producto_imagenes")
    .update({
      storage_path: data.storagePath,
      public_url: data.publicUrl,
      width: data.width ?? null,
      height: data.height ?? null,
      size_bytes: data.sizeBytes ?? null,
    })
    .eq("id", data.imagenId)
    .eq("producto_id", data.productoId)
    .select("*")
    .single();

  if (updateError || !updated) {
    await supabase.storage.from("perfumes").remove([data.storagePath]);
    return {
      ok: false,
      error: "No se pudo actualizar la imagen en la base de datos.",
    };
  }

  if (
    existing.storage_path &&
    !existing.storage_path.startsWith("external/") &&
    existing.storage_path !== data.storagePath
  ) {
    await supabase.storage.from("perfumes").remove([existing.storage_path]);
  }

  revalidateStorefront({ slug: product.slug });

  return {
    ok: true,
    image: {
      id: updated.id,
      producto_id: updated.producto_id,
      storage_path: updated.storage_path,
      public_url: updated.public_url,
      alt_text: updated.alt_text,
      orden: updated.orden,
      es_portada: updated.es_portada,
      width: updated.width,
      height: updated.height,
      size_bytes: updated.size_bytes,
    },
  };
}
