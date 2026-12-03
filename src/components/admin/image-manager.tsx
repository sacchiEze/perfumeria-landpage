"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Crop,
  ImagePlus,
  Link2,
  Loader2,
  Search,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  ModalEditorImagenPerfume,
  formatearTamanoBytes,
  type ModoEditorImagen,
  type OptimizedImagePayload,
} from "@/components/admin/image-editor-modal";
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
  replaceProductImageAction,
  setCoverImageAction,
} from "@/lib/actions/admin/image-actions";
import { compressToWebP, type CompressedWebPResult } from "@/lib/image-compression";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/types/domain";

const ACCEPT_IMAGES =
  "image/*,.webp,.png,.jpg,.jpeg,.avif,.gif,.bmp,.svg,.tif,.tiff,.heic,.heif,.ico,.jfif";

export interface QueuedPhotoItem {
  id: string;
  previewUrl: string;
  originalName: string;
  compressed: CompressedWebPResult;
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
  const storagePath = `productos/${params.productoId}/perfume-${params.productoId}-${Date.now()}-${randomPart}.webp`;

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

async function uploadOptimizedBlobToStorage(params: {
  productoId: string;
  blob: Blob;
}): Promise<
  | { ok: true; storagePath: string; publicUrl: string }
  | { ok: false; error: string }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase no está configurado en el cliente." };
  }

  if (params.blob.size > 10 * 1024 * 1024) {
    return { ok: false, error: "La imagen excede el límite máximo permitido." };
  }

  const supabase = createClient();
  const randomPart = Math.random().toString(36).slice(2, 8);
  const storagePath = `productos/${params.productoId}/perfume-${params.productoId}-${Date.now()}-${randomPart}.webp`;

  const { error: uploadError } = await supabase.storage
    .from("perfumes")
    .upload(storagePath, params.blob, {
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

  return { ok: true, storagePath, publicUrl };
}

interface EditorModalState {
  open: boolean;
  mode: ModoEditorImagen;
  /** Cuando editamos una foto existente de la galería para reemplazarla in-place */
  editingImageId: string | null;
  /** URL inicial (ej. foto existente o resultado de búsqueda automática) */
  initialImageUrl: string | null;
  /** Cola de archivos seleccionados o arrastrados */
  fileQueue: File[];
  queueIndex: number;
}

const INITIAL_EDITOR_STATE: EditorModalState = {
  open: false,
  mode: "upload",
  editingImageId: null,
  initialImageUrl: null,
  fileQueue: [],
  queueIndex: 0,
};

interface ImageManagerProps {
  productoId: string;
  productLabel: string;
  marca?: string;
  nombre?: string;
  initialImages: ProductImage[];
  onImagesChanged?: (images: ProductImage[]) => void;
}

export function ImageManager({
  productoId,
  productLabel,
  marca,
  nombre,
  initialImages,
  onImagesChanged,
}: ImageManagerProps) {
  const [images, setImages] = useState<ProductImage[]>(initialImages);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAutoSearching, setIsAutoSearching] = useState(false);
  const [editor, setEditor] = useState<EditorModalState>(INITIAL_EDITOR_STATE);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const syncImages = useCallback(
    (next: ProductImage[]) => {
      setImages(next);
      onImagesChanged?.(next);
    },
    [onImagesChanged],
  );

  const openEditorWithFiles = useCallback((fileList: FileList | File[]) => {
    const validFiles = Array.from(fileList).filter(
      (f) =>
        f.type.startsWith("image/") ||
        /\.(webp|png|jpe?g|avif|gif|bmp|svg|tiff?|heic|heif|ico|jfif)$/i.test(
          f.name,
        ),
    );

    if (validFiles.length === 0) {
      toast.error("Seleccioná al menos un archivo de imagen válido.");
      return;
    }

    setEditor({
      open: true,
      mode: "upload",
      editingImageId: null,
      initialImageUrl: null,
      fileQueue: validFiles,
      queueIndex: 0,
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  // Pegado directo Ctrl+V estando en la pestaña Fotos (cuando el modal está cerrado)
  useEffect(() => {
    if (editor.open) return;

    function handleWindowPaste(e: ClipboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            openEditorWithFiles([file]);
            return;
          }
        }
      }
    }

    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [editor.open, openEditorWithFiles]);

  function openEditorForUrl() {
    setEditor({
      open: true,
      mode: "url",
      editingImageId: null,
      initialImageUrl: null,
      fileQueue: [],
      queueIndex: 0,
    });
  }

  function openEditorForExistingImage(img: ProductImage) {
    setEditor({
      open: true,
      mode: "upload",
      editingImageId: img.id,
      initialImageUrl: img.public_url,
      fileQueue: [],
      queueIndex: 0,
    });
  }

  function closeEditor() {
    setEditor(INITIAL_EDITOR_STATE);
  }

  function advanceQueueOrClose() {
    setEditor((prev) => {
      const nextIndex = prev.queueIndex + 1;
      if (prev.fileQueue.length > 0 && nextIndex < prev.fileQueue.length) {
        return {
          ...prev,
          queueIndex: nextIndex,
        };
      }
      return INITIAL_EDITOR_STATE;
    });
  }

  async function handleSaveOptimizedFromEditor(payload: OptimizedImagePayload) {
    const uploaded = await uploadOptimizedBlobToStorage({
      productoId,
      blob: payload.blob,
    });

    if (!uploaded.ok) {
      toast.error(uploaded.error);
      throw new Error(uploaded.error);
    }

    if (editor.editingImageId) {
      const replaced = await replaceProductImageAction({
        productoId,
        imagenId: editor.editingImageId,
        storagePath: uploaded.storagePath,
        publicUrl: uploaded.publicUrl,
        width: payload.width,
        height: payload.height,
        sizeBytes: payload.blob.size,
      });

      if (!replaced.ok) {
        toast.error(replaced.error);
        throw new Error(replaced.error);
      }

      setImages((prev) => {
        const next = prev.map((img) =>
          img.id === replaced.image.id ? replaced.image : img,
        );
        onImagesChanged?.(next);
        return next;
      });

      toast.success(
        `Foto ajustada 1:1 (${formatearTamanoBytes(payload.blob.size)} WebP)`,
      );
      closeEditor();
      return;
    }

    const registered = await registerProductImageAction({
      productoId,
      storagePath: uploaded.storagePath,
      publicUrl: uploaded.publicUrl,
      altText: productLabel,
      width: payload.width,
      height: payload.height,
      sizeBytes: payload.blob.size,
    });

    if (!registered.ok) {
      toast.error(registered.error);
      throw new Error(registered.error);
    }

    setImages((prev) => {
      const next = [...prev, registered.image].sort((a, b) => {
        if (a.es_portada !== b.es_portada) return a.es_portada ? -1 : 1;
        return a.orden - b.orden;
      });
      onImagesChanged?.(next);
      return next;
    });

    toast.success(
      `Foto subida 1:1 (${formatearTamanoBytes(payload.blob.size)} WebP)`,
    );
    advanceQueueOrClose();
  }

  async function handleAutoSearchPhoto() {
    const searchMarca = marca?.trim() ?? "";
    const searchNombre = nombre?.trim() ?? productLabel.trim();
    if (!searchMarca && !searchNombre) {
      toast.error("Completá la marca y nombre del perfume primero.");
      return;
    }

    setIsAutoSearching(true);
    try {
      const res = await fetch("/api/imagenes/buscar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marca: searchMarca,
          nombre: searchNombre,
        }),
      });

      const data = (await res.json()) as {
        url?: string;
        fuente?: string;
        error?: string;
      };

      if (!res.ok || !data.url) {
        toast.error(
          data.error ?? "No se encontró una imagen automáticamente.",
        );
        return;
      }

      toast.success(
        `Foto encontrada (${data.fuente ?? "Web"}). Ajustá el encuadre 1:1 para guardar.`,
      );
      setEditor({
        open: true,
        mode: "upload",
        editingImageId: null,
        initialImageUrl: data.url,
        fileQueue: [],
        queueIndex: 0,
      });
    } catch {
      toast.error("Error de conexión al buscar foto automáticamente.");
    } finally {
      setIsAutoSearching(false);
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

  const currentQueuedFile =
    editor.fileQueue.length > 0 ? editor.fileQueue[editor.queueIndex] ?? null : null;

  const queueInfo =
    editor.fileQueue.length > 1
      ? { current: editor.queueIndex + 1, total: editor.fileQueue.length }
      : null;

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
            openEditorWithFiles(e.dataTransfer.files);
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
          accept={ACCEPT_IMAGES}
          multiple
          className="sr-only"
          id="product-image-upload"
          onChange={(e) => {
            if (e.target.files?.length) {
              openEditorWithFiles(e.target.files);
            }
          }}
        />

        <div className="mx-auto flex max-w-lg flex-col items-center gap-3">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card text-primary shadow-xs">
            <UploadCloud className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Subí fotos desde la galería o cámara
            </p>
            <p className="text-xs text-muted-foreground">
              Arrastrá archivos, pegá con{" "}
              <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-medium">
                Ctrl+V
              </kbd>{" "}
              o importá desde un link. Se recortan en 1:1 (600×600) y optimizan a WebP.
            </p>
          </div>
          <div className="flex w-full flex-col items-center justify-center gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              variant="default"
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto"
            >
              <ImagePlus className="h-4 w-4" />
              Elegir fotos
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={openEditorForUrl}
              className="w-full sm:w-auto"
            >
              <Link2 className="h-4 w-4" />
              Agregar por link (URL)
            </Button>

            {(marca || nombre) && (
              <Button
                type="button"
                variant="secondary"
                disabled={isAutoSearching}
                onClick={() => void handleAutoSearchPhoto()}
                className="w-full sm:w-auto"
              >
                {isAutoSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                {isAutoSearching ? "Buscando..." : "Buscar foto automáticamente"}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Galería actual */}
      {images.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          Este perfume todavía no tiene fotos. Subí al menos una imagen para que luzca en el catálogo.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {images.map((img, index) => {
            const isBusy = busyId === img.id;
            const sizeLabel = img.size_bytes
              ? formatearTamanoBytes(img.size_bytes)
              : null;

            return (
              <div
                key={img.id}
                className={cn(
                  "overflow-hidden rounded-xl border bg-card transition-all",
                  img.es_portada
                    ? "border-primary ring-1 ring-primary/20"
                    : "border-border",
                )}
              >
                <div className="relative aspect-square w-full bg-white">
                  <Image
                    src={img.public_url}
                    alt={img.alt_text ?? productLabel}
                    fill
                    sizes="(max-width: 640px) 100vw, 33vw"
                    className="object-contain"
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

                <div className="space-y-2.5 border-t border-border/60 p-3">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      {sizeLabel ? `${sizeLabel} WebP` : "WebP"}
                      {img.width && img.height
                        ? ` · ${img.width}×${img.height}`
                        : ""}
                    </span>
                    <span>#{index + 1}</span>
                  </div>

                  {/* Acción de recorte 1:1 */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 w-full text-xs"
                    disabled={isBusy}
                    onClick={() => openEditorForExistingImage(img)}
                  >
                    <Crop className="h-3.5 w-3.5" />
                    Recortar / Ajustar 1:1
                  </Button>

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

      {/* Modal Editor de Imagen 1:1 */}
      <ModalEditorImagenPerfume
        open={editor.open}
        onClose={closeEditor}
        productLabel={productLabel}
        initialMode={editor.mode}
        initialFile={currentQueuedFile}
        initialImageUrl={editor.initialImageUrl}
        autoLoadInitialUrl={true}
        queueInfo={queueInfo}
        onSkip={queueInfo ? advanceQueueOrClose : undefined}
        onSaveOptimized={handleSaveOptimizedFromEditor}
      />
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
        accept={ACCEPT_IMAGES}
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
              <div className="relative aspect-square w-full bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.previewUrl}
                  alt={item.originalName}
                  className="h-full w-full object-contain"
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
