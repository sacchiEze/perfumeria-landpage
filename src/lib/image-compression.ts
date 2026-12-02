"use client";

import imageCompression from "browser-image-compression";

const MAX_FIRST_PASS_BYTES = 220 * 1024;
const MAX_ALLOWED_BYTES = 500 * 1024;

export interface CompressedWebPResult {
  file: File;
  width: number;
  height: number;
  sizeBytes: number;
  originalSizeBytes: number;
}

function buildWebPFilename(originalName: string): string {
  const baseName = originalName.replace(/\.[^/.]+$/, "").trim() || "perfume";
  const safeBase = baseName
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${safeBase || "perfume"}.webp`;
}

function normalizeToWebPFile(blob: Blob, originalName: string): File {
  return new File([blob], buildWebPFilename(originalName), {
    type: "image/webp",
    lastModified: Date.now(),
  });
}

async function measureImageDimensions(
  blob: Blob,
): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(blob);
  try {
    return {
      width: bitmap.width,
      height: bitmap.height,
    };
  } finally {
    bitmap.close();
  }
}

/**
 * Comprime una imagen en el navegador a WebP (~100-200 KB) usando Web Worker
 * y mide sus dimensiones reales antes de subirla a Supabase Storage.
 */
export async function compressToWebP(
  inputFile: File,
  onProgress?: (percent: number) => void,
): Promise<CompressedWebPResult> {
  if (!inputFile.type.startsWith("image/") && !/\.(jpe?g|png|webp|avif|heic|heif)$/i.test(inputFile.name)) {
    throw new Error(`"${inputFile.name}" no parece ser un archivo de imagen válido.`);
  }

  const originalSizeBytes = inputFile.size;

  const firstPass = await imageCompression(inputFile, {
    useWebWorker: true,
    fileType: "image/webp",
    maxWidthOrHeight: 1400,
    maxSizeMB: 0.18,
    onProgress: onProgress ? (p) => onProgress(Math.min(70, Math.round(p * 0.7))) : undefined,
  });

  let finalBlob: Blob = firstPass;

  if (finalBlob.size > MAX_FIRST_PASS_BYTES) {
    const secondPassInput = normalizeToWebPFile(finalBlob, inputFile.name);
    finalBlob = await imageCompression(secondPassInput, {
      useWebWorker: true,
      fileType: "image/webp",
      maxWidthOrHeight: 1400,
      maxSizeMB: 0.16,
      initialQuality: 0.72,
      onProgress: onProgress
        ? (p) => onProgress(70 + Math.round(p * 0.25))
        : undefined,
    });
  }

  if (finalBlob.size > MAX_ALLOWED_BYTES) {
    const finalKb = Math.round(finalBlob.size / 1024);
    throw new Error(
      `La imagen "${inputFile.name}" pesa ${finalKb} KB después de comprimir y excede el tope de 500 KB.`,
    );
  }

  const webpFile = normalizeToWebPFile(finalBlob, inputFile.name);
  const { width, height } = await measureImageDimensions(webpFile);

  onProgress?.(100);

  return {
    file: webpFile,
    width,
    height,
    sizeBytes: webpFile.size,
    originalSizeBytes,
  };
}
