import { NextResponse } from "next/server";

const USER_AGENT_NAVEGADOR =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36";

function esHostPrivadoOLocal(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe80:")
  ) {
    return true;
  }
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
    return true;
  }
  return false;
}

/**
 * GET /api/imagenes/proxy?url=...
 *
 * Descarga una imagen remota desde el servidor y la sirve con cabeceras CORS
 * del mismo origen para permitir que el recortador visual en `<canvas>` 1:1
 * pueda encuadrar y optimizar también imágenes provenientes de enlaces externos.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const urlObjetivo = searchParams.get("url")?.trim() ?? "";

  if (!urlObjetivo) {
    return NextResponse.json(
      { error: "Falta el parámetro url." },
      { status: 400 },
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(urlObjetivo);
  } catch {
    return NextResponse.json(
      { error: "La URL proporcionada no es válida." },
      { status: 400 },
    );
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return NextResponse.json(
      { error: "Solo se permiten URLs con protocolo http o https." },
      { status: 400 },
    );
  }

  if (esHostPrivadoOLocal(parsedUrl.hostname)) {
    return NextResponse.json(
      { error: "Host no permitido por seguridad." },
      { status: 403 },
    );
  }

  try {
    const upstream = await fetch(parsedUrl.toString(), {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT_NAVEGADOR,
        Accept:
          "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        Referer: `${parsedUrl.origin}/`,
      },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        {
          error: `No se pudo descargar la imagen remota (HTTP ${upstream.status}).`,
        },
        { status: upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502 },
      );
    }

    // Verificar host final en caso de redirección
    if (upstream.url) {
      try {
        const finalUrl = new URL(upstream.url);
        if (
          (finalUrl.protocol !== "http:" && finalUrl.protocol !== "https:") ||
          esHostPrivadoOLocal(finalUrl.hostname)
        ) {
          return NextResponse.json(
            { error: "Redirección a host no permitido." },
            { status: 403 },
          );
        }
      } catch {
        // ignore invalid finalUrl
      }
    }

    const contentType = upstream.headers.get("content-type") ?? "image/jpeg";
    if (
      !contentType.toLowerCase().startsWith("image/") &&
      !contentType.toLowerCase().includes("octet-stream")
    ) {
      return NextResponse.json(
        { error: "El enlace no devolvió una imagen válida." },
        { status: 415 },
      );
    }

    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength === 0) {
      return NextResponse.json(
        { error: "La imagen descargada está vacía." },
        { status: 502 },
      );
    }

    // Límite de seguridad 12 MB
    if (buffer.byteLength > 12 * 1024 * 1024) {
      return NextResponse.json(
        { error: "La imagen remota supera el límite máximo permitido." },
        { status: 413 },
      );
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    return NextResponse.json(
      {
        error: isTimeout
          ? "Tiempo de espera agotado al descargar la imagen."
          : "No se pudo conectar con el servidor de la imagen.",
      },
      { status: isTimeout ? 504 : 502 },
    );
  }
}
