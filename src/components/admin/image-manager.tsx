"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  deleteProductImageAction,
  registerProductImageAction,
  reorderProductImagesAction,
  setCoverImageAction,
} from "@/lib/actions/admin/image-actions";
import { compressToWebP, type CompressedWebPResult } from "@/lib/image-compression";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/types/domain";

export interface QueuedPhotoItem {
  id: string;
  previewUrl: string;
  originalName: string;
  compressed: CompressedWebPResult;
}

interface UploadQueueStatus {
  id: string;
  filename: string;
  stage: "compressing" | "uploading" | "registering" | "done" | "error";
  progress: number;
  sizeKb?: number;
  error?: string;
}

export async function uploadSingleCompressedImage(params: {
  productoId: string;
  compressed: CompressedWebPResult;
  altText?: string;
}): Promise<{ ok: true; image: ProductImage } | { ok: false; error: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase no está configurado en el cliente." };
  }

  const supabase = createClient();
  const randomPart = Math.random().toString(36).slice(2, 8);
  const storagePath = `productos/${params.productoId}/${Date.now()}-${randomPart}.webp`;

  const { error: uploadError } = await supabase.storage
    .from("perfumes")
    .upload(storagePath, params.compressed.file, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      error: `Error subiendo imagen a Storage: ${uploadError.message}`,
    };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("perfumes").getPublicUrl(storagePath);

  const registered = await registerProductImageAction({
    productoId: params.productoId,
    storagePath,
    publicUrl,
    altText: params.altText ?? null,
    width: params.compressed.width,
    height: params.compressed.height,
    sizeBytes: params.compressed.sizeBytes,
  });

  if (!registered.ok) {
    return { ok: false, error: registered.error };
  }

  return { ok: true, image: registered.image };
}

interface ImageManagerProps {
  productoId: string;
  productLabel: string;
  initialImages: ProductImage[];
  onImagesChanged?: (images: ProductImage[]) => void;
}

export function ImageManager({
  productoId,
  productLabel,
  initialImages,
  onImagesChanged,
}: ImageManagerProps) {
  const [images, setImages] = useState<ProductImage[]>(initialImages);
  const [queue, setQueue] = useState<UploadQueueStatus[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function syncImages(next: ProductImage[]) {
    setImages(next);
    onImagesChanged?.(next);
  }

  async function processFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    for (const file of files) {
      const itemId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setQueue((prev) => [
        ...prev,
        {
          id: itemId,
          filename: file.name,
          stage: "compressing",
          progress: 10,
        },
      ]);

      try {
        const compressed = await compressToWebP(file, (pct) => {
          setQueue((prev) =>
            prev.map((q) =>
              q.id === itemId
                ? { ...q, progress: Math.max(10, Math.min(65, Math.round(pct * 0.65))) }
                : q,
            ),
          );
        });

        setQueue((prev) =>
          prev.map((q) =>
            q.id === itemId
              ? {
                  ...q,
                  stage: "uploading",
                  progress: 75,
                  sizeKb: Math.round(compressed.sizeBytes / 1024),
                }
              : q,
          ),
        );

        const res = await uploadSingleCompressedImage({
          productoId,
          compressed,
          altText: productLabel,
        });

        if (!res.ok) {
          throw new Error(res.error);
        }

        setQueue((prev) =>
          prev.map((q) =>
            q.id === itemId ? { ...q, stage: "done", progress: 100 } : q,
          ),
        );

        setImages((prev) => {
          const next = [...prev, res.image].sort((a, b) => {
            if (a.es_portada !== b.es_portada) return a.es_portada ? -1 : 1;
            return a.orden - b.orden;
          });
          onImagesChanged?.(next);
          return next;
        });

        toast.success(
          `Foto subida (${Math.round(compressed.sizeBytes / 1024)} KB WebP)`,
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "No se pudo procesar la imagen.";
        setQueue((prev) =>
          prev.map((q) =>
            q.id === itemId ? { ...q, stage: "error", progress: 100, error: msg } : q,
          ),
        );
        toast.error(msg);
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSetCover(imagenId: string) {
    setBusyId(imagenId);
    const res = await setCoverImageAction({ productoId, imagenId });
    setBusyId(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    const next = images
      .map((img) => ({
        ...img,
        es_portada: img.id === imagenId,
      }))
      .sort((a, b) => {
        if (a.es_portada !== b.es_portada) return a.es_portada ? -1 : 1;
        return a.orden - b.orden;
      });

    syncImages(next);
    toast.success("Portada actualizada");
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= images.length) return;

    const reordered = [...images];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const updatedWithOrden = reordered.map((img, idx) => ({
      ...img,
      orden: idx,
    }));

    const previous = images;
    syncImages(updatedWithOrden);
    setBusyId(moved.id);

    const res = await reorderProductImagesAction({
      productoId,
      orderedImageIds: updatedWithOrden.map((img) => img.id),
    });

    setBusyId(null);

    if (!res.ok) {
      syncImages(previous);
      toast.error(res.error);
      return;
    }

    toast.success("Orden actualizado");
  }

  async function handleDelete(imagenId: string) {
    setBusyId(imagenId);
    const res = await deleteProductImageAction({ productoId, imagenId });
    setBusyId(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    const remaining = images
      .filter((img) => img.id !== imagenId)
      .map((img) => ({
        ...img,
        es_portada: res.promotedCoverId ? img.id === res.promotedCoverId : img.es_portada,
      }));

    syncImages(remaining);
    toast.success("Foto eliminada");
  }

  return (
    <div className="space-y-5">
      {/* Zona de carga */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) {
            void processFiles(e.dataTransfer.files);
          }
        }}
        className={cn(
          "rounded-2xl border-2 border-dashed p-6 text-center transition-colors",
          isDragging
            ? "border-primary bg-primary/5"
            : "border-border bg-surface/50 hover:border-accent/60",
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          id="product-image-upload"
          onChange={(e) => {
            if (e.target.files?.length) {
              void processFiles(e.target.files);
            }
          }}
        />

        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-card border border-border text-primary shadow-xs">
            <UploadCloud className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Subí fotos desde la galería o cámara
            </p>
            <p className="text-xs text-muted-foreground">
              Se comprimen automáticamente en tu dispositivo a WebP (~100-200 KB) antes de subir.
            </p>
          </div>
          <Button
            type="button"
            variant="default"
            onClick={() => fileInputRef.current?.click()}
            className="w-full sm:w-auto"
          >
            <ImagePlus className="h-4 w-4" />
            Elegir fotos
          </Button>
        </div>
      </div>

      {/* Progreso de subida */}
      {queue.length > 0 && (
        <div className="space-y-2 rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Cola de optimización y subida
            </p>
            <button
              type="button"
              onClick={() =>
                setQueue((prev) =>
                  prev.filter((item) => item.stage !== "done" && item.stage !== "error"),
                )
              }
              className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Limpiar completadas
            </button>
          </div>

          <div className="space-y-2">
            {queue.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-border/70 bg-surface/40 p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-foreground">
                    {item.filename}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {item.stage === "compressing" && "Comprimiendo WebP..."}
                    {item.stage === "uploading" && `Subiendo (${item.sizeKb ?? "..."} KB)...`}
                    {item.stage === "registering" && "Guardando..."}
                    {item.stage === "done" && (
                      <span className="inline-flex items-center gap-1 text-primary font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {item.sizeKb} KB
                      </span>
                    )}
                    {item.stage === "error" && (
                      <span className="text-destructive font-medium">Error</span>
                    )}
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                  <div
                    className={cn(
                      "h-full transition-all duration-300",
                      item.stage === "error" ? "bg-destructive" : "bg-primary",
                    )}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>

                {item.error && (
                  <p className="text-[11px] text-destructive">{item.error}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Galería actual */}
      {images.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          Este perfume todavía no tiene fotos. Subí al menos una imagen para que luzca en el catálogo.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {images.map((img, index) => {
            const isBusy = busyId === img.id;
            const sizeKb = img.size_bytes ? Math.round(img.size_bytes / 1024) : null;

            return (
              <div
                key={img.id}
                className={cn(
                  "overflow-hidden rounded-xl border bg-card transition-all",
                  img.es_portada ? "border-primary ring-1 ring-primary/20" : "border-border",
                )}
              >
                <div className="relative aspect-[4/5] w-full bg-surface">
                  <Image
                    src={img.public_url}
                    alt={img.alt_text ?? productLabel}
                    fill
                    sizes="(max-width: 640px) 100vw, 33vw"
                    className="object-cover"
                  />

                  {img.es_portada && (
                    <Badge
                      variant="default"
                      className="absolute left-2.5 top-2.5 shadow-xs"
                    >
                      <Star className="h-3 w-3 fill-current" />
                      Portada
                    </Badge>
                  )}

                  {isBusy && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-[1px]">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 p-3">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      {sizeKb ? `${sizeKb} KB WebP` : "WebP"}
                      {img.width && img.height ? ` · ${img.width}×${img.height}` : ""}
                    </span>
                    <span>#{index + 1}</span>
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9 w-9"
                        disabled={index === 0 || isBusy}
                        onClick={() => void handleMove(index, -1)}
                        aria-label="Mover a la izquierda"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9 w-9"
                        disabled={index === images.length - 1 || isBusy}
                        onClick={() => void handleMove(index, 1)}
                        aria-label="Mover a la derecha"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!img.es_portada && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="h-9 px-2.5 text-xs"
                          disabled={isBusy}
                          onClick={() => void handleSetCover(img.id)}
                        >
                          <Star className="h-3.5 w-3.5" />
                          Portada
                        </Button>
                      )}

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-muted-foreground hover:text-destructive"
                            disabled={isBusy}
                            aria-label="Eliminar foto"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Eliminar esta foto?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Se borrará de la galería del perfume y del almacenamiento de Supabase.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => void handleDelete(img.id)}>
                              Eliminar
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface QueuedPhotoUploaderProps {
  items: QueuedPhotoItem[];
  onChange: (items: QueuedPhotoItem[]) => void;
  disabled?: boolean;
}

export function QueuedPhotoUploader({
  items,
  onChange,
  disabled,
}: QueuedPhotoUploaderProps) {
  const [isCompressing, setIsCompressing] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const latestItemsRef = useRef(items);

  useEffect(() => {
    latestItemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      for (const item of latestItemsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  async function handleSelect(files: FileList | null) {
    if (!files || files.length === 0) return;
    setIsCompressing(true);

    const added: QueuedPhotoItem[] = [];
    for (const file of Array.from(files)) {
      try {
        const compressed = await compressToWebP(file);
        const previewUrl = URL.createObjectURL(compressed.file);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          previewUrl,
          originalName: file.name,
          compressed,
        });
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : `No se pudo comprimir ${file.name}`,
        );
      }
    }

    if (added.length > 0) {
      onChange([...items, ...added]);
      toast.success(
        `${added.length} ${added.length === 1 ? "foto lista" : "fotos listas"} en WebP`,
      );
    }

    setIsCompressing(false);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function removeItem(id: string) {
    const target = items.find((i) => i.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange(items.filter((i) => i.id !== id));
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        disabled={disabled || isCompressing}
        onChange={(e) => void handleSelect(e.target.files)}
      />

      <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-surface/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-foreground">
            Fotos del perfume (WebP automático)
          </p>
          <p className="text-xs text-muted-foreground">
            Podés preseleccionarlas ahora; se subirán automáticamente al crear el perfume.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={disabled || isCompressing}
          onClick={() => inputRef.current?.click()}
          className="shrink-0"
        >
          {isCompressing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Comprimiendo...
            </>
          ) : (
            <>
              <ImagePlus className="h-4 w-4" />
              Agregar fotos
            </>
          )}
        </Button>
      </div>

      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="relative overflow-hidden rounded-xl border border-border bg-card"
            >
              <div className="relative aspect-[4/5] w-full bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.previewUrl}
                  alt={item.originalName}
                  className="h-full w-full object-cover"
                />
                {idx === 0 && (
                  <Badge className="absolute left-2 top-2 text-[10px]">
                    Portada
                  </Badge>
                )}
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  disabled={disabled}
                  className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-foreground/80 text-background hover:bg-destructive cursor-pointer"
                  aria-label="Quitar foto"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="px-2.5 py-1.5 text-[11px] text-muted-foreground tabular-nums">
                {Math.round(item.compressed.sizeBytes / 1024)} KB ·{" "}
                {item.compressed.width}×{item.compressed.height}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
