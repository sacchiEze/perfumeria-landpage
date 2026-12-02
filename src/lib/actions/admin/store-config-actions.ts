"use server";

import { revalidateStorefront } from "@/lib/cache-tags";
import { requireAdmin } from "@/lib/supabase/auth-guard";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import type { Database, Json } from "@/types/database.types";
import {
  storeConfigSchema,
  type HowToBuyItem,
  type StoreConfig,
  type StoreConfigInput,
} from "@/types/domain";

type StoreRow = Database["public"]["Tables"]["configuracion_tienda"]["Row"];

const FALLBACK_COMO_COMPRAR: HowToBuyItem[] = [
  {
    titulo: "1. Elegí tu fragancia",
    descripcion:
      "Explorá el catálogo con stock claro y precios actualizados en pesos argentinos.",
  },
  {
    titulo: "2. En stock o por pedido",
    descripcion:
      "Los perfumes en stock tienen entrega inmediata. Los perfumes por encargo se reservan con una seña del 50%.",
  },
  {
    titulo: "3. Coordiná por WhatsApp",
    descripcion:
      "Tocá el botón en el perfume elegido y se abrirá WhatsApp con los datos listos para coordinar pago y entrega.",
  },
];

function parseHowToBuyItems(raw: Json): HowToBuyItem[] {
  if (!Array.isArray(raw)) return FALLBACK_COMO_COMPRAR;
  const items = raw
    .filter(
      (item): item is { [key: string]: Json | undefined } =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item),
    )
    .map((item) => ({
      titulo: typeof item.titulo === "string" ? item.titulo : "",
      descripcion: typeof item.descripcion === "string" ? item.descripcion : "",
    }))
    .filter((item) => item.titulo.length > 0 && item.descripcion.length > 0);

  return items.length > 0 ? items : FALLBACK_COMO_COMPRAR;
}

function mapStoreConfig(row: StoreRow): StoreConfig {
  return {
    id: row.id,
    nombre_tienda: row.nombre_tienda,
    whatsapp_numero: row.whatsapp_numero,
    instagram_handle: row.instagram_handle,
    instagram_url: row.instagram_url,
    anuncio_activo: row.anuncio_activo,
    anuncio_superior: row.anuncio_superior,
    hero_badge: row.hero_badge,
    hero_titulo: row.hero_titulo,
    hero_subtitulo: row.hero_subtitulo,
    hero_cta_texto: row.hero_cta_texto,
    medios_pago_texto: row.medios_pago_texto,
    zona_entrega_texto: row.zona_entrega_texto,
    como_comprar_items: parseHowToBuyItems(row.como_comprar_items),
    mensaje_whatsapp_general: row.mensaje_whatsapp_general,
    updated_at: row.updated_at,
  };
}

export async function getAdminStoreConfig(): Promise<StoreConfig> {
  const { supabase } = await requireAdmin();

  const { data, error } = await supabase
    .from("configuracion_tienda")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) {
    throw new Error("No se encontró la configuración de la tienda (fila id = 1).");
  }

  return mapStoreConfig(data);
}

export async function updateStoreConfigAction(
  input: StoreConfigInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase } = await requireAdmin();

  const sanitizedInput: StoreConfigInput = {
    ...input,
    whatsapp_numero: sanitizeWhatsAppNumber(input.whatsapp_numero),
    instagram_url: input.instagram_url?.trim() || "",
  };

  const parsed = storeConfigSchema.safeParse(sanitizedInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Revisá los datos de configuración.",
    };
  }

  const data = parsed.data;

  const { error } = await supabase
    .from("configuracion_tienda")
    .update({
      nombre_tienda: data.nombre_tienda,
      whatsapp_numero: data.whatsapp_numero,
      instagram_handle: data.instagram_handle || null,
      instagram_url: data.instagram_url || null,
      anuncio_activo: data.anuncio_activo,
      anuncio_superior: data.anuncio_superior || null,
      hero_badge: data.hero_badge || null,
      hero_titulo: data.hero_titulo,
      hero_subtitulo: data.hero_subtitulo || null,
      hero_cta_texto: data.hero_cta_texto,
      // Ambas columnas tienen NOT NULL en Postgres
      medios_pago_texto: data.medios_pago_texto ?? "",
      zona_entrega_texto: data.zona_entrega_texto ?? "",
      como_comprar_items: data.como_comprar_items as unknown as Json,
      mensaje_whatsapp_general: data.mensaje_whatsapp_general,
    })
    .eq("id", 1);

  if (error) {
    return {
      ok: false,
      error: "No se pudo guardar la configuración de la tienda.",
    };
  }

  revalidateStorefront({ configChanged: true });
  return { ok: true };
}

export interface StorageUsageSummary {
  totalBytes: number;
  totalMB: number;
  limitMB: number;
  imageCount: number;
}

export async function getStorageUsageAction(): Promise<StorageUsageSummary> {
  const { supabase } = await requireAdmin();

  const { data, error } = await supabase
    .from("producto_imagenes")
    .select("size_bytes");

  if (error) {
    return {
      totalBytes: 0,
      totalMB: 0,
      limitMB: 1024,
      imageCount: 0,
    };
  }

  const rows = data ?? [];
  const totalBytes = rows.reduce((sum, row) => sum + (row.size_bytes ?? 0), 0);

  return {
    totalBytes,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    limitMB: 1024,
    imageCount: rows.length,
  };
}

export async function cleanupOrphanStorageAction(): Promise<
  | { ok: true; deletedCount: number; scannedCount: number }
  | { ok: false; error: string }
> {
  const { supabase } = await requireAdmin();

  const { data: dbImages, error: dbError } = await supabase
    .from("producto_imagenes")
    .select("storage_path");

  if (dbError) {
    return { ok: false, error: "No se pudo consultar el registro de imágenes." };
  }

  const validPaths = new Set((dbImages ?? []).map((row) => row.storage_path));

  const { data: rootEntries, error: listError } = await supabase.storage
    .from("perfumes")
    .list("productos", { limit: 1000 });

  if (listError) {
    return { ok: false, error: "No se pudo listar el bucket de Storage." };
  }

  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
  const orphanPaths: string[] = [];
  let scannedCount = 0;

  for (const entry of rootEntries ?? []) {
    if (!entry.name || entry.name === ".emptyFolderPlaceholder") continue;

    // En Supabase Storage, las subcarpetas suelen venir con id === null
    if (entry.id === null) {
      const subPrefix = `productos/${entry.name}`;
      const { data: subFiles } = await supabase.storage
        .from("perfumes")
        .list(subPrefix, { limit: 1000 });

      for (const file of subFiles ?? []) {
        if (!file.name || file.name === ".emptyFolderPlaceholder") continue;
        scannedCount += 1;
        const fullPath = `${subPrefix}/${file.name}`;
        const createdMs = file.created_at ? new Date(file.created_at).getTime() : 0;
        if (!validPaths.has(fullPath) && createdMs > 0 && createdMs < cutoffMs) {
          orphanPaths.push(fullPath);
        }
      }
    } else {
      scannedCount += 1;
      const fullPath = `productos/${entry.name}`;
      const createdMs = entry.created_at ? new Date(entry.created_at).getTime() : 0;
      if (!validPaths.has(fullPath) && createdMs > 0 && createdMs < cutoffMs) {
        orphanPaths.push(fullPath);
      }
    }
  }

  if (orphanPaths.length > 0) {
    const chunkSize = 100;
    for (let i = 0; i < orphanPaths.length; i += chunkSize) {
      const chunk = orphanPaths.slice(i, i + chunkSize);
      const { error: removeError } = await supabase.storage
        .from("perfumes")
        .remove(chunk);
      if (removeError) {
        return {
          ok: false,
          error: "Ocurrió un error al eliminar archivos huérfanos en Storage.",
        };
      }
    }
  }

  return {
    ok: true,
    deletedCount: orphanPaths.length,
    scannedCount,
  };
}
