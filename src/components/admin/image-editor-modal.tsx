"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AlertCircle,
  Check,
  Crop,
  ImagePlus,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  Move,
  RotateCw,
  SkipForward,
  Sparkles,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ModoEditorImagen = "upload" | "url";

export const TAMANO_LIENZO_SALIDA = 600;
export const TAMANO_VISOR_CSS = 296;
export const CALIDAD_WEBP_INICIAL = 0.84;
export const CALIDAD_WEBP_COMPRIMIDA = 0.75;
export const UMBRAL_RECOMPRESION_BYTES = 95 * 1024; // 95 KB

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 4.0;
const ACCEPT_IMAGES =
  "image/*,.webp,.png,.jpg,.jpeg,.avif,.gif,.bmp,.svg,.tif,.tiff,.heic,.heif,.ico,.jfif";

export interface OptimizedImagePayload {
  blob: Blob;
  width: number;
  height: number;
  originalName: string;
}

export interface ModalEditorImagenPerfumeProps {
  open: boolean;
  onClose: () => void;
  /** Título o nombre del perfume mostrado en el encabezado */
  productLabel?: string;
  /** Modo inicial de pestaña al abrir el modal */
  initialMode?: ModoEditorImagen;
  /** Archivo precargado al abrir (ej. selección o Ctrl+V) */
  initialFile?: File | null;
  /** URL remota o de galería precargada para editar/recortar vía proxy */
  initialImageUrl?: string | null;
  /** Si se abre con URL inicial, si debe cargarse automáticamente al recortador */
  autoLoadInitialUrl?: boolean;
  /** Indicador de cola cuando se suben múltiples fotos */
  queueInfo?: { current: number; total: number } | null;
  /** Acción opcional para saltar el archivo actual en una cola */
  onSkip?: () => void;
  /** Callback final cuando el usuario confirma guardar la imagen 1:1 WebP optimizada */
  onSaveOptimized: (payload: OptimizedImagePayload) => Promise<void> | void;
}

interface ImagenFuenteCargada {
  element: HTMLImageElement;
  objectUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  formato: string;
  nombre: string;
}

interface VistaPreviaOptimizada {
  objectUrl: string;
  sizeBytes: number;
  mimeType: string;
  blob: Blob;
}

export function formatearTamanoBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

function detectarFormatoLegible(mimeType: string, nombreArchivo?: string): string {
  const limpio = mimeType.toLowerCase();
  if (limpio.includes("webp")) return "WEBP";
  if (limpio.includes("png")) return "PNG";
  if (limpio.includes("jpeg") || limpio.includes("jpg")) return "JPG";
  if (limpio.includes("avif")) return "AVIF";
  if (limpio.includes("gif")) return "GIF";
  if (limpio.includes("svg")) return "SVG";
  if (limpio.includes("bmp")) return "BMP";
  if (limpio.includes("heic") || limpio.includes("heif")) return "HEIC";
  if (limpio.includes("tiff") || limpio.includes("tif")) return "TIFF";
  if (nombreArchivo) {
    const ext = nombreArchivo.split(".").pop()?.trim().toUpperCase();
    if (ext && ext.length <= 5) return ext;
  }
  return "IMG";
}

function clamp(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

function calcularZoomRellenar(
  anchoNatural: number,
  altoNatural: number,
  rotacionGrados: number,
): number {
  if (anchoNatural <= 0 || altoNatural <= 0) return 1;
  const rotNorm = ((rotacionGrados % 360) + 360) % 360;
  const rotada = rotNorm === 90 || rotNorm === 270;
  const w = rotada ? altoNatural : anchoNatural;
  const h = rotada ? anchoNatural : altoNatural;
  return clamp(Math.max(w / h, h / w), ZOOM_MIN, ZOOM_MAX);
}

/**
 * Renderiza la imagen en un `<canvas>` cuadrado `tamanoSalida × tamanoSalida`
 * con fondo blanco de estudio (#ffffff) y escala uniforme (0% deformación).
 */
export function renderizarImagen1x1EnCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  opciones: {
    zoom: number;
    offset: { x: number; y: number };
    rotacionGrados: number;
    tamanoSalida?: number;
  },
): void {
  const tamanoSalida = opciones.tamanoSalida ?? TAMANO_LIENZO_SALIDA;
  if (canvas.width !== tamanoSalida) canvas.width = tamanoSalida;
  if (canvas.height !== tamanoSalida) canvas.height = tamanoSalida;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Fondo blanco puro de estudio
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, tamanoSalida, tamanoSalida);

  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) return;

  const rotNorm = ((opciones.rotacionGrados % 360) + 360) % 360;
  const intercambiado = rotNorm === 90 || rotNorm === 270;
  const anchoEfectivo = intercambiado ? naturalH : naturalW;
  const altoEfectivo = intercambiado ? naturalW : naturalH;

  // Escala uniforme obligatoria (nunca estirar)
  const escalaBaseFit = Math.min(
    tamanoSalida / anchoEfectivo,
    tamanoSalida / altoEfectivo,
  );
  const escalaUniforme = escalaBaseFit * opciones.zoom;
  const anchoDibujo = naturalW * escalaUniforme;
  const altoDibujo = naturalH * escalaUniforme;

  const factorDesplazamiento = tamanoSalida / TAMANO_VISOR_CSS;

  ctx.save();
  ctx.translate(
    tamanoSalida / 2 + opciones.offset.x * factorDesplazamiento,
    tamanoSalida / 2 + opciones.offset.y * factorDesplazamiento,
  );
  ctx.rotate((rotNorm * Math.PI) / 180);
  ctx.drawImage(
    img,
    -anchoDibujo / 2,
    -altoDibujo / 2,
    anchoDibujo,
    altoDibujo,
  );
  ctx.restore();
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Genera el Blob 1:1 optimizado en WebP (0.84 -> recomprime a 0.75 si > 95 KB).
 * Fallback automático a image/jpeg (0.84) si el navegador no soporta codificar WebP.
 */
export async function generarBlobOptimizado1x1(
  canvas: HTMLCanvasElement,
): Promise<Blob> {
  const primerWebP = await canvasToBlobAsync(
    canvas,
    "image/webp",
    CALIDAD_WEBP_INICIAL,
  );

  if (primerWebP && primerWebP.type === "image/webp") {
    if (primerWebP.size > UMBRAL_RECOMPRESION_BYTES) {
      const segundoWebP = await canvasToBlobAsync(
        canvas,
        "image/webp",
        CALIDAD_WEBP_COMPRIMIDA,
      );
      if (
        segundoWebP &&
        segundoWebP.type === "image/webp" &&
        segundoWebP.size < primerWebP.size
      ) {
        return segundoWebP;
      }
    }
    return primerWebP;
  }

  const fallbackJpeg = await canvasToBlobAsync(
    canvas,
    "image/jpeg",
    CALIDAD_WEBP_INICIAL,
  );
  if (fallbackJpeg) {
    return fallbackJpeg;
  }

  throw new Error("No se pudo exportar la imagen optimizada desde el lienzo.");
}

function cargarHTMLImageDesdeUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("No se pudo decodificar la imagen seleccionada."));
    img.src = url;
  });
}

/**
 * Convierte un File a Blob 1:1 (600×600 WebP) automáticamente en encuadre "Encajar todo".
 * Útil para procesamiento en lote sin deformación.
 */
export async function generarAuto1x1DesdeArchivo(
  file: File,
): Promise<OptimizedImagePayload> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await cargarHTMLImageDesdeUrl(objectUrl);
    const canvas = document.createElement("canvas");
    renderizarImagen1x1EnCanvas(canvas, img, {
      zoom: 1,
      offset: { x: 0, y: 0 },
      rotacionGrados: 0,
      tamanoSalida: TAMANO_LIENZO_SALIDA,
    });
    const blob = await generarBlobOptimizado1x1(canvas);
    return {
      blob,
      width: TAMANO_LIENZO_SALIDA,
      height: TAMANO_LIENZO_SALIDA,
      originalName: file.name || "perfume.webp",
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ModalEditorImagenPerfume(props: ModalEditorImagenPerfumeProps) {
  if (!props.open) return null;

  const sessionKey = [
    props.initialMode ?? "upload",
    props.initialFile
      ? `${props.initialFile.name}-${props.initialFile.size}-${props.initialFile.lastModified}`
      : "",
    props.initialImageUrl ?? "",
    props.queueInfo ? `${props.queueInfo.current}/${props.queueInfo.total}` : "",
  ].join("|");

  return <ModalEditorImagenPerfumeContent key={sessionKey} {...props} />;
}

function ModalEditorImagenPerfumeContent({
  onClose,
  productLabel,
  initialMode = "upload",
  initialFile = null,
  initialImageUrl = null,
  autoLoadInitialUrl = true,
  queueInfo = null,
  onSkip,
  onSaveOptimized,
}: ModalEditorImagenPerfumeProps) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [modo, setModo] = useState<ModoEditorImagen>(initialMode);
  const [imagenFuente, setImagenFuente] = useState<ImagenFuenteCargada | null>(
    null,
  );
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rotacion, setRotacion] = useState<number>(0);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originOffsetX: number;
    originOffsetY: number;
  } | null>(null);

  const [urlInput, setUrlInput] = useState<string>(initialImageUrl ?? "");
  const [urlPreviewError, setUrlPreviewError] = useState(false);
  const [isLoadingSource, setIsLoadingSource] = useState(
    Boolean(initialFile || (initialImageUrl && autoLoadInitialUrl)),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewOpt, setPreviewOpt] = useState<VistaPreviaOptimizada | null>(
    null,
  );
  const [isComputingPreview, setIsComputingPreview] = useState(false);

  const fuenteUrlRef = useRef<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const liberarFuenteAnterior = useCallback(() => {
    if (fuenteUrlRef.current) {
      URL.revokeObjectURL(fuenteUrlRef.current);
      fuenteUrlRef.current = null;
    }
  }, []);

  const liberarPreviewAnterior = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  // Limpieza al desmontar
  useEffect(() => {
    return () => {
      liberarFuenteAnterior();
      liberarPreviewAnterior();
    };
  }, [liberarFuenteAnterior, liberarPreviewAnterior]);

  const cargarDesdeBlob = useCallback(
    async (blob: Blob, nombreArchivo: string) => {
      setErrorMsg(null);
      setIsLoadingSource(true);
      const nextUrl = URL.createObjectURL(blob);
      try {
        const img = await cargarHTMLImageDesdeUrl(nextUrl);
        liberarFuenteAnterior();
        fuenteUrlRef.current = nextUrl;

        setImagenFuente({
          element: img,
          objectUrl: nextUrl,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          sizeBytes: blob.size,
          formato: detectarFormatoLegible(blob.type, nombreArchivo),
          nombre: nombreArchivo,
        });
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setRotacion(0);
        setModo("upload");
      } catch (err) {
        URL.revokeObjectURL(nextUrl);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "No se pudo cargar la imagen seleccionada.",
        );
      } finally {
        setIsLoadingSource(false);
      }
    },
    [liberarFuenteAnterior],
  );

  const cargarDesdeUrlViaProxy = useCallback(
    async (rawUrl: string) => {
      const limpia = rawUrl.trim();
      if (!limpia) {
        setErrorMsg("Ingresá un enlace válido de imagen.");
        return;
      }

      setErrorMsg(null);
      setIsLoadingSource(true);
      try {
        const proxyEndpoint = `/api/imagenes/proxy?url=${encodeURIComponent(limpia)}`;
        const res = await fetch(proxyEndpoint);
        if (!res.ok) {
          let detail = `Error descargando imagen (HTTP ${res.status}).`;
          try {
            const json = (await res.json()) as { error?: string };
            if (json.error) detail = json.error;
          } catch {
            // ignore non-json
          }
          throw new Error(detail);
        }
        const blob = await res.blob();
        const urlName =
          limpia.split("/").pop()?.split("?")[0] || "imagen-remota.jpg";
        await cargarDesdeBlob(blob, urlName);
      } catch (err) {
        setIsLoadingSource(false);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "No se pudo descargar la imagen desde el enlace.",
        );
      }
    },
    [cargarDesdeBlob],
  );

  // Cargar archivo o URL inicial de forma asíncrona al montar la sesión del modal
  useEffect(() => {
    let active = true;

    async function initSource() {
      if (initialFile) {
        if (!active) return;
        await cargarDesdeBlob(initialFile, initialFile.name || "perfume.png");
      } else if (initialImageUrl && autoLoadInitialUrl) {
        if (!active) return;
        await cargarDesdeUrlViaProxy(initialImageUrl);
      }
    }

    void initSource();

    return () => {
      active = false;
    };
  }, [initialFile, initialImageUrl, autoLoadInitialUrl, cargarDesdeBlob, cargarDesdeUrlViaProxy]);

  // Escuchar Ctrl+V (pegado desde portapapeles) mientras el modal está abierto
  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            const ext = file.type.split("/")[1] || "png";
            void cargarDesdeBlob(file, file.name || `portapapeles.${ext}`);
            return;
          }
        }
      }
    }

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [cargarDesdeBlob]);

  // Cerrar con Escape
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isSaving) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSaving, onClose]);

  // Dibujar en el <canvas> en vivo + recalcular preview WebP con debounce 140ms
  useEffect(() => {
    if (modo !== "upload" || !imagenFuente || !canvasRef.current) {
      return;
    }

    const canvas = canvasRef.current;
    renderizarImagen1x1EnCanvas(canvas, imagenFuente.element, {
      zoom,
      offset,
      rotacionGrados: rotacion,
      tamanoSalida: TAMANO_LIENZO_SALIDA,
    });

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setIsComputingPreview(true);
      try {
        const blob = await generarBlobOptimizado1x1(canvas);
        if (cancelled) return;
        const nextUrl = URL.createObjectURL(blob);
        liberarPreviewAnterior();
        previewUrlRef.current = nextUrl;
        setPreviewOpt({
          objectUrl: nextUrl,
          sizeBytes: blob.size,
          mimeType: blob.type || "image/webp",
          blob,
        });
      } catch {
        // Silencioso en preview; se informará si falla al guardar
      } finally {
        if (!cancelled) {
          setIsComputingPreview(false);
        }
      }
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [modo, imagenFuente, zoom, offset, rotacion, liberarPreviewAnterior]);

  // Listener de rueda no-pasivo sobre el escenario 1:1 para zoom suave sin scrollear el modal
  useEffect(() => {
    const stageEl = stageRef.current;
    if (modo !== "upload" || !imagenFuente || !stageEl) return;

    function handleWheel(e: WheelEvent) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setZoom((prev) => {
        const next = clamp(Number((prev + delta).toFixed(2)), ZOOM_MIN, ZOOM_MAX);
        const limite = Math.max(
          TAMANO_VISOR_CSS * 0.65,
          TAMANO_VISOR_CSS * next * 0.55,
        );
        setOffset((o) => ({
          x: clamp(o.x, -limite, limite),
          y: clamp(o.y, -limite, limite),
        }));
        return next;
      });
    }

    stageEl.addEventListener("wheel", handleWheel, { passive: false });
    return () => stageEl.removeEventListener("wheel", handleWheel);
  }, [modo, imagenFuente]);

  const zoomRellenar = imagenFuente
    ? calcularZoomRellenar(imagenFuente.width, imagenFuente.height, rotacion)
    : 1;

  function actualizarZoom(nuevoZoom: number) {
    const z = clamp(Number(nuevoZoom.toFixed(2)), ZOOM_MIN, ZOOM_MAX);
    const limite = Math.max(
      TAMANO_VISOR_CSS * 0.65,
      TAMANO_VISOR_CSS * z * 0.55,
    );
    setZoom(z);
    setOffset((prev) => ({
      x: clamp(prev.x, -limite, limite),
      y: clamp(prev.y, -limite, limite),
    }));
  }

  function handleEncajarTodo() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function handleRellenar1x1() {
    setZoom(Number(zoomRellenar.toFixed(2)));
    setOffset({ x: 0, y: 0 });
  }

  function handleRotar90() {
    setRotacion((prev) => (prev + 90) % 360);
    setOffset({ x: 0, y: 0 });
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!imagenFuente) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPanning(true);
    panStartRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originOffsetX: offset.x,
      originOffsetY: offset.y,
    };
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const pan = panStartRef.current;
    if (!pan || pan.pointerId !== e.pointerId) return;
    const dx = e.clientX - pan.startX;
    const dy = e.clientY - pan.startY;
    const limite = Math.max(
      TAMANO_VISOR_CSS * 0.65,
      TAMANO_VISOR_CSS * zoom * 0.55,
    );
    setOffset({
      x: clamp(pan.originOffsetX + dx, -limite, limite),
      y: clamp(pan.originOffsetY + dy, -limite, limite),
    });
  }

  function handlePointerEnd(e: ReactPointerEvent<HTMLCanvasElement>) {
    const pan = panStartRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      panStartRef.current = null;
      setIsPanning(false);
    }
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void cargarDesdeBlob(file, file.name);
    }
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = Array.from(e.dataTransfer.files ?? []).find((f) =>
      f.type.startsWith("image/") ||
      /\.(webp|png|jpe?g|avif|gif|bmp|svg|tiff?|heic|heif|ico|jfif)$/i.test(
        f.name,
      ),
    );
    if (file) {
      void cargarDesdeBlob(file, file.name);
    }
  }

  async function handleGuardarOptimizada() {
    if (!imagenFuente || !canvasRef.current || isSaving) return;
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const canvas = canvasRef.current;
      renderizarImagen1x1EnCanvas(canvas, imagenFuente.element, {
        zoom,
        offset,
        rotacionGrados: rotacion,
        tamanoSalida: TAMANO_LIENZO_SALIDA,
      });
      const blobFinal = await generarBlobOptimizado1x1(canvas);
      await onSaveOptimized({
        blob: blobFinal,
        width: TAMANO_LIENZO_SALIDA,
        height: TAMANO_LIENZO_SALIDA,
        originalName: imagenFuente.nombre,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la imagen optimizada.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleGuardarUrlDirectaOptimizada() {
    const limpia = urlInput.trim();
    if (!limpia || isSaving) return;
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const proxyEndpoint = `/api/imagenes/proxy?url=${encodeURIComponent(limpia)}`;
      const res = await fetch(proxyEndpoint);
      if (!res.ok) {
        let detail = `Error descargando imagen (HTTP ${res.status}).`;
        try {
          const json = (await res.json()) as { error?: string };
          if (json.error) detail = json.error;
        } catch {
          // ignore
        }
        throw new Error(detail);
      }
      const rawBlob = await res.blob();
      const tempUrl = URL.createObjectURL(rawBlob);
      try {
        const img = await cargarHTMLImageDesdeUrl(tempUrl);
        const offscreen = document.createElement("canvas");
        renderizarImagen1x1EnCanvas(offscreen, img, {
          zoom: 1,
          offset: { x: 0, y: 0 },
          rotacionGrados: 0,
          tamanoSalida: TAMANO_LIENZO_SALIDA,
        });
        const blobFinal = await generarBlobOptimizado1x1(offscreen);
        const urlName =
          limpia.split("/").pop()?.split("?")[0] || "imagen-url.webp";
        await onSaveOptimized({
          blob: blobFinal,
          width: TAMANO_LIENZO_SALIDA,
          height: TAMANO_LIENZO_SALIDA,
          originalName: urlName,
        });
      } finally {
        URL.revokeObjectURL(tempUrl);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "No se pudo importar y optimizar la imagen desde la URL.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const ahorroPct =
    imagenFuente && previewOpt && imagenFuente.sizeBytes > 0
      ? Math.round(
          ((imagenFuente.sizeBytes - previewOpt.sizeBytes) /
            imagenFuente.sizeBytes) *
            100,
        )
      : null;

  const esWebP = !previewOpt || previewOpt.mimeType.includes("webp");
  const urlValidaParaPreview = /^https?:\/\/.+/i.test(urlInput.trim());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/45 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Editor de imagen 1:1"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsDraggingFile(false);
        }
      }}
      onDrop={handleDrop}
    >
      <div className="relative flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        {/* Input oculto de archivo */}
        <input
          id={fileInputId}
          ref={fileInputRef}
          type="file"
          accept={ACCEPT_IMAGES}
          className="sr-only"
          onChange={handleFileInputChange}
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border bg-surface/50 px-5 py-4">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-xl font-semibold tracking-tight text-foreground">
                Editor de imagen 1:1
              </h2>
              {queueInfo && queueInfo.total > 1 && (
                <span className="inline-flex items-center rounded-full border border-accent/35 bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold text-accent tabular-nums">
                  Foto {queueInfo.current} de {queueInfo.total}
                </span>
              )}
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {productLabel
                ? `${productLabel} · Encuadre cuadrado sin deformación ni fondos negros`
                : "Encuadre cuadrado 600×600 con optimización automática a WebP"}
            </p>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-foreground disabled:opacity-50 cursor-pointer"
            aria-label="Cerrar editor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Selector de pestañas */}
        <div className="border-b border-border bg-card px-5 pt-3 pb-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => {
                setModo("upload");
                setErrorMsg(null);
              }}
              className={cn(
                "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all cursor-pointer",
                modo === "upload"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Crop className="h-3.5 w-3.5" />
              Subir y recortar (1:1)
            </button>
            <button
              type="button"
              onClick={() => {
                setModo("url");
                setErrorMsg(null);
              }}
              className={cn(
                "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all cursor-pointer",
                modo === "url"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Link2 className="h-3.5 w-3.5" />
              Ingresar link (URL)
            </button>
          </div>
        </div>

        {/* Contenido scrollable */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {modo === "upload" ? (
            isLoadingSource ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-surface/40 py-16">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
                <p className="text-xs font-medium text-muted-foreground">
                  Cargando imagen en el lienzo 1:1...
                </p>
              </div>
            ) : !imagenFuente ? (
              /* Dropzone inicial */
              <div
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors",
                  isDraggingFile
                    ? "border-primary bg-primary/5"
                    : "border-border bg-surface/40 hover:border-accent/60 hover:bg-surface/70",
                )}
              >
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card text-primary shadow-xs">
                  <Upload className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    Elegí una imagen, arrastrala aquí o pegá con{" "}
                    <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] font-medium">
                      Ctrl+V
                    </kbd>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Formatos soportados: WebP, PNG, JPG, AVIF, HEIC, SVG y más.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                >
                  <ImagePlus className="h-4 w-4" />
                  Seleccionar archivo
                </Button>
              </div>
            ) : (
              /* Recortador visual 1:1 activo */
              <div className="space-y-4">
                {/* Barra superior de preajustes */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                    disabled={isSaving}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Cambiar archivo
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                    disabled={isSaving}
                    onClick={handleEncajarTodo}
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                    Encajar todo
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                    disabled={isSaving}
                    onClick={handleRellenar1x1}
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    Rellenar 1:1
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                    disabled={isSaving}
                    onClick={handleRotar90}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Rotar 90°
                  </Button>
                </div>

                {/* Escenario visual cuadrado 296×296 */}
                <div className="flex flex-col items-center">
                  <div
                    ref={stageRef}
                    className={cn(
                      "relative overflow-hidden rounded-2xl border-2 bg-white shadow-sm",
                      isDraggingFile
                        ? "border-primary ring-2 ring-primary/20"
                        : "border-border",
                    )}
                    style={{
                      width: TAMANO_VISOR_CSS,
                      height: TAMANO_VISOR_CSS,
                    }}
                  >
                    <canvas
                      ref={canvasRef}
                      width={TAMANO_LIENZO_SALIDA}
                      height={TAMANO_LIENZO_SALIDA}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerEnd}
                      onPointerCancel={handlePointerEnd}
                      style={{
                        width: TAMANO_VISOR_CSS,
                        height: TAMANO_VISOR_CSS,
                      }}
                      className={cn(
                        "block touch-none select-none",
                        isPanning ? "cursor-grabbing" : "cursor-grab",
                      )}
                    />

                    {/* Cuadrícula guía de tercios 3×3 */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                    >
                      <div className="absolute inset-y-0 left-1/3 w-px bg-foreground/15" />
                      <div className="absolute inset-y-0 left-2/3 w-px bg-foreground/15" />
                      <div className="absolute inset-x-0 top-1/3 h-px bg-foreground/15" />
                      <div className="absolute inset-x-0 top-2/3 h-px bg-foreground/15" />
                    </div>

                    {/* Badge flotante */}
                    <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-foreground/75 px-2.5 py-1 text-[10px] font-medium text-background shadow-xs backdrop-blur-[2px]">
                      <span className="inline-flex items-center gap-1">
                        <Move className="h-3 w-3" />
                        Arrastrá para encuadrar · 1:1
                      </span>
                    </div>
                  </div>
                </div>

                {/* Barra de Zoom */}
                <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface/50 px-3 py-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    disabled={isSaving || zoom <= ZOOM_MIN}
                    onClick={() => actualizarZoom(zoom - 0.1)}
                    aria-label="Alejar zoom"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </Button>

                  <input
                    type="range"
                    min={ZOOM_MIN}
                    max={ZOOM_MAX}
                    step={0.02}
                    value={zoom}
                    disabled={isSaving}
                    onChange={(e) => actualizarZoom(Number(e.target.value))}
                    aria-label="Nivel de zoom"
                    className="h-1.5 w-full cursor-pointer accent-primary"
                  />

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    disabled={isSaving || zoom >= ZOOM_MAX}
                    onClick={() => actualizarZoom(zoom + 0.1)}
                    aria-label="Acercar zoom"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </Button>

                  <span className="w-11 shrink-0 text-right font-mono text-xs font-medium text-foreground tabular-nums">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>

                {/* Panel de vista previa y ahorro en vivo */}
                <div className="flex items-center gap-3 rounded-xl border border-border bg-surface/40 p-3">
                  <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white">
                    {previewOpt?.objectUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={previewOpt.objectUrl}
                        alt="Vista previa optimizada"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="truncate">
                        Optimización automática:{" "}
                        {esWebP ? "WebP" : "JPEG"} 1:1 ({TAMANO_LIENZO_SALIDA}×
                        {TAMANO_LIENZO_SALIDA})
                      </span>
                    </div>

                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      Origen: {imagenFuente.formato} ({imagenFuente.width}×
                      {imagenFuente.height} ·{" "}
                      {formatearTamanoBytes(imagenFuente.sizeBytes)}) →{" "}
                      {isComputingPreview && !previewOpt ? (
                        "Calculando..."
                      ) : previewOpt ? (
                        <span className="font-semibold text-primary">
                          {formatearTamanoBytes(previewOpt.sizeBytes)}
                          {ahorroPct !== null && ahorroPct > 0
                            ? ` (-${ahorroPct}%)`
                            : ""}
                        </span>
                      ) : (
                        "..."
                      )}
                    </p>
                  </div>
                </div>
              </div>
            )
          ) : (
            /* Pestaña B: Ingresar link (URL) */
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="editor-imagen-url-input"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Enlace directo de imagen
                </label>
                <input
                  id="editor-imagen-url-input"
                  type="url"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    setUrlPreviewError(false);
                    setErrorMsg(null);
                  }}
                  placeholder="https://fimgs.net/mdimg/perfume/375x500.12345.jpg"
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p className="text-[11px] text-muted-foreground">
                  La descargamos mediante nuestro proxy seguro para que puedas
                  encuadrarla en 1:1 y guardarla optimizada en WebP.
                </p>
              </div>

              {urlValidaParaPreview && (
                <div className="overflow-hidden rounded-xl border border-border bg-surface/40 p-3.5">
                  <div className="flex flex-col items-center gap-3 sm:flex-row">
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white">
                      {!urlPreviewError ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={urlInput.trim()}
                          alt="Vista previa del enlace"
                          referrerPolicy="no-referrer"
                          onError={() => setUrlPreviewError(true)}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 px-2 text-center text-[10px] text-muted-foreground">
                          <ImagePlus className="h-5 w-5 opacity-60" />
                          <span>Sin vista previa directa</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col gap-2 text-center sm:text-left">
                      <p className="text-xs font-medium text-foreground">
                        Imagen lista para importar
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Te recomendamos recortar en 1:1 para centrar el frasco
                        con fondo blanco de estudio.
                      </p>

                      <div className="flex flex-wrap justify-center gap-2 pt-1 sm:justify-start">
                        <Button
                          type="button"
                          size="sm"
                          disabled={isLoadingSource || isSaving}
                          onClick={() => void cargarDesdeUrlViaProxy(urlInput)}
                        >
                          {isLoadingSource ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Crop className="h-3.5 w-3.5" />
                          )}
                          Recortar 1:1
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isLoadingSource || isSaving}
                          onClick={() => void handleGuardarUrlDirectaOptimizada()}
                        >
                          {isSaving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          Importar directo (1:1 WebP)
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer de acciones */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface/50 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSaving}
              onClick={onClose}
            >
              Cancelar
            </Button>

            {queueInfo && onSkip && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={onSkip}
              >
                <SkipForward className="h-3.5 w-3.5" />
                Saltar
              </Button>
            )}
          </div>

          {modo === "upload" && (
            <Button
              type="button"
              disabled={!imagenFuente || isLoadingSource || isSaving}
              onClick={() => void handleGuardarOptimizada()}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Subiendo WebP...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Guardar imagen 1:1 optimizada
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
