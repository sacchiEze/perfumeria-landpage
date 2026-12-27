"use server";

import { z } from "zod";
import { revalidateStorefront } from "@/lib/cache-tags";
import { requireAdmin } from "@/lib/supabase/auth-guard";
import type { Database, Json } from "@/types/database.types";
import {
  inlinePriceSchema,
  inlinePublishSchema,
  inlineStatusSchema,
  productFormSchema,
  type AdminProduct,
  type AvailabilityStatus,
  type OlfactoryNotes,
  type ProductFormInput,
  type ProductImage,
} from "@/types/domain";

type ProductRow = Database["public"]["Tables"]["productos"]["Row"];
type ImageRow = Database["public"]["Tables"]["producto_imagenes"]["Row"];

const uuidSchema = z.string().uuid("ID de producto inválido.");

function parseOlfactoryNotes(raw: Json): OlfactoryNotes {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { salida: [], corazon: [], fondo: [] };
  }
  const obj = raw as Record<string, unknown>;
  const toStringArray = (val: unknown) =>
    Array.isArray(val) ? val.filter((v): v is string => typeof v === "string") : [];

  return {
    salida: toStringArray(obj.salida),
    corazon: toStringArray(obj.corazon),
    fondo: toStringArray(obj.fondo),
  };
}

function sortProductImages(images: ImageRow[]): ProductImage[] {
  return [...images]
    .sort((a, b) => {
      if (a.es_portada !== b.es_portada) return a.es_portada ? -1 : 1;
      return a.orden - b.orden;
    })
    .map((img) => ({
      id: img.id,
      producto_id: img.producto_id,
      storage_path: img.storage_path,
      public_url: img.public_url,
      alt_text: img.alt_text,
      orden: img.orden,
      es_portada: img.es_portada,
      width: img.width,
      height: img.height,
      size_bytes: img.size_bytes,
    }));
}

function mapToAdminProduct(
  row: ProductRow & { imagenes?: ImageRow[] | null },
): AdminProduct {
  return {
    id: row.id,
    slug: row.slug,
    marca: row.marca,
    nombre: row.nombre,
    concentracion: row.concentracion,
    ml: row.ml,
    genero: row.genero,
    categoria: row.categoria,
    descripcion: row.descripcion,
    notas_olfativas: parseOlfactoryNotes(row.notas_olfativas),
    precio_ars: row.precio_ars,
    precio_anterior_ars: row.precio_anterior_ars,
    mostrar_precio_a_pedido: row.mostrar_precio_a_pedido,
    estado_disponibilidad: row.estado_disponibilidad,
    publicado: row.publicado,
    destacado: row.destacado,
    tiene_muestra: row.tiene_muestra,
    orden: row.orden,
    created_at: row.created_at,
    updated_at: row.updated_at,
    imagenes: sortProductImages(row.imagenes ?? []),
  };
}

function buildSuffixedSlug(baseSlug: string, suffix: number): string {
  const suffixStr = `-${suffix}`;
  const maxBaseLength = 140 - suffixStr.length;
  const trimmedBase = baseSlug.slice(0, maxBaseLength).replace(/-+$/, "") || "perfume";
  return `${trimmedBase}${suffixStr}`;
}

function mapDbErrorMessage(error: { code?: string; message?: string }): string {
  if (error.code === "23505") {
    return "Ya existe un perfume con ese slug. Elegí uno distinto.";
  }
  if (error.code === "23514") {
    if (error.message?.includes("chk_en_stock_requiere_precio")) {
      return "Un perfume publicado con entrega inmediata requiere precio en ARS.";
    }
    if (error.message?.includes("chk_promo_valida")) {
      return "El precio anterior tachado debe ser mayor al precio actual.";
    }
  }
  if (error.code === "42501") {
    return "Tu cuenta no tiene permisos de administrador en private.admin_users.";
  }
  return "No se pudo guardar el perfume. Verificá los datos e intentá de nuevo.";
}

export async function getAdminProducts(): Promise<AdminProduct[]> {
  const { supabase } = await requireAdmin();

  const { data, error } = await supabase
    .from("productos")
    .select("*, imagenes:producto_imagenes(*)")
    .order("orden", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Error cargando perfumes: ${error.message}`);
  }

  return (data ?? []).map((row) => mapToAdminProduct(row));
}

export async function getAdminProductById(id: string): Promise<AdminProduct | null> {
  const { supabase } = await requireAdmin();

  if (!uuidSchema.safeParse(id).success) {
    return null;
  }

  const { data, error } = await supabase
    .from("productos")
    .select("*, imagenes:producto_imagenes(*)")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapToAdminProduct(data);
}

export async function createProductAction(
  input: ProductFormInput,
): Promise<{ ok: true; id: string; slug: string } | { ok: false; error: string }> {
  const { supabase } = await requireAdmin();

  const parsed = productFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Revisá los campos del formulario.",
    };
  }

  const data = parsed.data;
  const baseSlug = data.slug;

  const { data: existingSlugs, error: slugQueryError } = await supabase
    .from("productos")
    .select("slug")
    .like("slug", `${baseSlug}%`);

  if (slugQueryError) {
    return {
      ok: false,
      error: "No se pudo verificar disponibilidad del slug.",
    };
  }

  const taken = new Set((existingSlugs ?? []).map((row) => row.slug));
  let resolvedSlug = baseSlug;
  if (taken.has(resolvedSlug)) {
    let suffix = 2;
    while (taken.has(buildSuffixedSlug(baseSlug, suffix)) && suffix < 500) {
      suffix += 1;
    }
    resolvedSlug = buildSuffixedSlug(baseSlug, suffix);
  }

  const { data: inserted, error: insertError } = await supabase
    .from("productos")
    .insert({
      slug: resolvedSlug,
      marca: data.marca,
      nombre: data.nombre,
      concentracion: data.concentracion || null,
      ml: data.ml,
      genero: data.genero,
      categoria: data.categoria,
      descripcion: data.descripcion || null,
      notas_olfativas: data.notas_olfativas,
      precio_ars: data.precio_ars,
      precio_anterior_ars: data.precio_anterior_ars,
      mostrar_precio_a_pedido: data.mostrar_precio_a_pedido,
      estado_disponibilidad: data.estado_disponibilidad,
      publicado: data.publicado,
      destacado: data.destacado,
      tiene_muestra: data.tiene_muestra,
      orden: data.orden,
    })
    .select("id, slug")
    .single();

  if (insertError || !inserted) {
    return {
      ok: false,
      error: insertError ? mapDbErrorMessage(insertError) : "No se pudo crear el perfume.",
    };
  }

  revalidateStorefront({ slug: inserted.slug });

  return {
    ok: true,
    id: inserted.id,
    slug: inserted.slug,
  };
}

export async function updateProductAction(
  id: string,
  input: ProductFormInput,
): Promise<{ ok: true; id: string; slug: string } | { ok: false; error: string }> {
  const { supabase } = await requireAdmin();

  if (!uuidSchema.safeParse(id).success) {
    return { ok: false, error: "ID de perfume inválido." };
  }

  const parsed = productFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Revisá los campos del formulario.",
    };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("productos")
    .select("slug")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "Perfume no encontrado." };
  }

  const data = parsed.data;
  const { data: updated, error: updateError } = await supabase
    .from("productos")
    .update({
      slug: data.slug,
      marca: data.marca,
      nombre: data.nombre,
      concentracion: data.concentracion || null,
      ml: data.ml,
      genero: data.genero,
      categoria: data.categoria,
      descripcion: data.descripcion || null,
      notas_olfativas: data.notas_olfativas,
      precio_ars: data.precio_ars,
      precio_anterior_ars: data.precio_anterior_ars,
      mostrar_precio_a_pedido: data.mostrar_precio_a_pedido,
      estado_disponibilidad: data.estado_disponibilidad,
      publicado: data.publicado,
      destacado: data.destacado,
      tiene_muestra: data.tiene_muestra,
      orden: data.orden,
    })
    .eq("id", id)
    .select("id, slug")
    .single();

  if (updateError || !updated) {
    return {
      ok: false,
      error: updateError ? mapDbErrorMessage(updateError) : "No se pudo actualizar el perfume.",
    };
  }

  revalidateStorefront({
    slug: updated.slug,
    previousSlug: existing.slug,
  });

  return {
    ok: true,
    id: updated.id,
    slug: updated.slug,
  };
}

export async function deleteProductAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase } = await requireAdmin();

  if (!uuidSchema.safeParse(id).success) {
    return { ok: false, error: "ID de perfume inválido." };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("productos")
    .select("slug, imagenes:producto_imagenes(storage_path)")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "Perfume no encontrado." };
  }

  const storagePaths = (existing.imagenes ?? [])
    .map((img) => img.storage_path)
    .filter((p): p is string => Boolean(p) && !p.startsWith("external/"));

  const { error: deleteError } = await supabase
    .from("productos")
    .delete()
    .eq("id", id);

  if (deleteError) {
    return { ok: false, error: mapDbErrorMessage(deleteError) };
  }

  if (storagePaths.length > 0) {
    await supabase.storage.from("perfumes").remove(storagePaths);
  }

  revalidateStorefront({ slug: existing.slug });

  return { ok: true };
}

export async function togglePublishAction(input: {
  id: string;
  publicado: boolean;
}): Promise<{ ok: true; publicado: boolean } | { ok: false; error: string; needsPrice?: boolean }> {
  const { supabase } = await requireAdmin();

  const parsed = inlinePublishSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos.",
    };
  }

  const { data: current, error: fetchError } = await supabase
    .from("productos")
    .select("slug, estado_disponibilidad, precio_ars")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (fetchError || !current) {
    return { ok: false, error: "Perfume no encontrado." };
  }

  if (
    parsed.data.publicado &&
    current.estado_disponibilidad === "en_stock" &&
    current.precio_ars === null
  ) {
    return {
      ok: false,
      needsPrice: true,
      error: "Cargá un precio en ARS primero para publicar un perfume en stock.",
    };
  }

  const { error: updateError } = await supabase
    .from("productos")
    .update({ publicado: parsed.data.publicado })
    .eq("id", parsed.data.id);

  if (updateError) {
    return { ok: false, error: mapDbErrorMessage(updateError) };
  }

  revalidateStorefront({ slug: current.slug });

  return { ok: true, publicado: parsed.data.publicado };
}

export async function quickUpdateStatusAction(input: {
  id: string;
  estado_disponibilidad: AvailabilityStatus;
  precio_ars?: number | null;
}): Promise<
  | {
      ok: true;
      estado_disponibilidad: AvailabilityStatus;
      precio_ars: number | null;
      precio_anterior_ars: number | null;
    }
  | { ok: false; error: string; needsPrice?: boolean }
> {
  const { supabase } = await requireAdmin();

  const parsed = inlineStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Estado inválido.",
    };
  }

  const { data: current, error: fetchError } = await supabase
    .from("productos")
    .select("slug, publicado, precio_ars, precio_anterior_ars")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (fetchError || !current) {
    return { ok: false, error: "Perfume no encontrado." };
  }

  const nextPrecio =
    parsed.data.precio_ars !== undefined ? parsed.data.precio_ars : current.precio_ars;

  if (
    parsed.data.estado_disponibilidad === "en_stock" &&
    current.publicado &&
    nextPrecio === null
  ) {
    return {
      ok: false,
      needsPrice: true,
      error: "Ingresá el precio en ARS para activar 'En stock' en un perfume publicado.",
    };
  }

  // Evitar violar chk_promo_valida si el nuevo precio supera o iguala el precio anterior
  const nextPrecioAnterior =
    nextPrecio !== null &&
    current.precio_anterior_ars !== null &&
    current.precio_anterior_ars <= nextPrecio
      ? null
      : current.precio_anterior_ars;

  const updatePayload: Database["public"]["Tables"]["productos"]["Update"] = {
    estado_disponibilidad: parsed.data.estado_disponibilidad,
  };

  if (parsed.data.precio_ars !== undefined) {
    updatePayload.precio_ars = nextPrecio;
    updatePayload.precio_anterior_ars = nextPrecioAnterior;
  }

  const { error: updateError } = await supabase
    .from("productos")
    .update(updatePayload)
    .eq("id", parsed.data.id);

  if (updateError) {
    return { ok: false, error: mapDbErrorMessage(updateError) };
  }

  revalidateStorefront({ slug: current.slug });

  return {
    ok: true,
    estado_disponibilidad: parsed.data.estado_disponibilidad,
    precio_ars: nextPrecio,
    precio_anterior_ars: nextPrecioAnterior,
  };
}

export async function quickUpdatePriceAction(input: {
  id: string;
  precio_ars: number | null;
}): Promise<
  | { ok: true; precio_ars: number | null; precio_anterior_ars: number | null }
  | { ok: false; error: string }
> {
  const { supabase } = await requireAdmin();

  const parsed = inlinePriceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Precio inválido.",
    };
  }

  const { data: current, error: fetchError } = await supabase
    .from("productos")
    .select("slug, publicado, estado_disponibilidad, precio_anterior_ars")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (fetchError || !current) {
    return { ok: false, error: "Perfume no encontrado." };
  }

  if (
    current.publicado &&
    current.estado_disponibilidad === "en_stock" &&
    parsed.data.precio_ars === null
  ) {
    return {
      ok: false,
      error: "Un perfume publicado con entrega inmediata necesita un precio en ARS.",
    };
  }

  // Limpiar precio_anterior_ars automáticamente si dejó de ser mayor al precio nuevo
  const nextPrecioAnterior =
    parsed.data.precio_ars !== null &&
    current.precio_anterior_ars !== null &&
    current.precio_anterior_ars <= parsed.data.precio_ars
      ? null
      : current.precio_anterior_ars;

  const { error: updateError } = await supabase
    .from("productos")
    .update({
      precio_ars: parsed.data.precio_ars,
      precio_anterior_ars: nextPrecioAnterior,
    })
    .eq("id", parsed.data.id);

  if (updateError) {
    return { ok: false, error: mapDbErrorMessage(updateError) };
  }

  revalidateStorefront({ slug: current.slug });

  return {
    ok: true,
    precio_ars: parsed.data.precio_ars,
    precio_anterior_ars: nextPrecioAnterior,
  };
}
