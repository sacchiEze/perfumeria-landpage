import { ImageResponse } from "next/og";
import { AVAILABILITY_LABELS, formatARS } from "@/lib/format";
import {
  getPublicProductBySlug,
  getStoreConfig,
} from "@/lib/queries/public-catalog";

export const alt = "Ficha de fragancia";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const SUPPORTED_OG_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
]);

/**
 * Satori (next/og) no soporta imágenes WebP y falla si recibe una.
 * Validamos extensión y Content-Type antes de embeber la imagen como data URI.
 */
async function resolveSafeSatoriImage(
  url: string | undefined,
): Promise<string | null> {
  if (!url) return null;

  const pathWithoutQuery = url.split("?")[0]?.toLowerCase() ?? "";
  if (pathWithoutQuery.endsWith(".webp")) {
    return null;
  }

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "image/png, image/jpeg, image/gif;q=0.9",
      },
      signal: AbortSignal.timeout(4000),
    });

    if (!response.ok) return null;

    const rawContentType =
      response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ??
      "";

    if (!rawContentType || rawContentType.includes("webp")) {
      return null;
    }

    if (!SUPPORTED_OG_MIME_TYPES.has(rawContentType)) {
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return `data:${rawContentType};base64,${base64}`;
  } catch {
    return null;
  }
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, config] = await Promise.all([
    getPublicProductBySlug(slug),
    getStoreConfig(),
  ]);

  if (!product) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#FAF8F5",
            color: "#171513",
            padding: "64px",
            border: "1px solid #E5DFD7",
          }}
        >
          <div
            style={{
              fontSize: 22,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#9A7848",
              fontWeight: 600,
            }}
          >
            {config.nombre_tienda}
          </div>
          <div style={{ fontSize: 56, fontWeight: 600, lineHeight: 1.1 }}>
            {config.hero_titulo}
          </div>
          <div style={{ fontSize: 24, color: "#6B645C" }}>
            Perfumería Boutique · Fragancias 100% Originales
          </div>
        </div>
      ),
      { ...size },
    );
  }

  const coverUrl = product.imagenes[0]?.public_url;
  const safeImageSrc = await resolveSafeSatoriImage(coverUrl);

  const canShowPrice =
    product.precio_ars !== null &&
    (product.estado_disponibilidad === "en_stock" ||
      (product.estado_disponibilidad === "a_pedido" &&
        product.mostrar_precio_a_pedido));

  const priceLine = canShowPrice
    ? formatARS(product.precio_ars)
    : product.estado_disponibilidad === "a_pedido"
      ? "Precio a confirmar · Seña 50%"
      : "Consultar reingreso";

  const statusLabel = AVAILABILITY_LABELS[product.estado_disponibilidad];
  const statusColor =
    product.estado_disponibilidad === "en_stock"
      ? "#1D5B43"
      : product.estado_disponibilidad === "a_pedido"
        ? "#8A5A2B"
        : "#6E6A66";
  const statusBg =
    product.estado_disponibilidad === "en_stock"
      ? "#EBF4F0"
      : product.estado_disponibilidad === "a_pedido"
        ? "#FBF3E8"
        : "#ECEAE6";

  const specText = [product.concentracion, `${product.ml} ml`]
    .filter(Boolean)
    .join(" · ");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#FAF8F5",
          color: "#171513",
          padding: "48px",
          gap: "44px",
        }}
      >
        {safeImageSrc && (
          <div
            style={{
              width: "410px",
              height: "534px",
              display: "flex",
              borderRadius: "20px",
              overflow: "hidden",
              backgroundColor: "#FFFFFF",
              padding: "16px",
              border: "1px solid #E5DFD7",
              flexShrink: 0,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeImageSrc}
              alt={`${product.marca} ${product.nombre}`}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
              }}
            />
          </div>
        )}

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: safeImageSrc ? "12px 0" : "24px",
            border: safeImageSrc ? "none" : "1px solid #E5DFD7",
            borderRadius: safeImageSrc ? "0px" : "24px",
            backgroundColor: safeImageSrc ? "transparent" : "#FFFFFF",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span
                style={{
                  fontSize: 20,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  color: "#9A7848",
                  fontWeight: 600,
                }}
              >
                {config.nombre_tienda}
              </span>

              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  backgroundColor: statusBg,
                  color: statusColor,
                  padding: "8px 18px",
                  borderRadius: "999px",
                  fontSize: 18,
                  fontWeight: 600,
                }}
              >
                {statusLabel}
              </span>
            </div>

            <div
              style={{
                marginTop: "12px",
                fontSize: 22,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: "#6B645C",
                fontWeight: 600,
              }}
            >
              {product.marca}
            </div>

            <div
              style={{
                fontSize: safeImageSrc ? 54 : 64,
                fontWeight: 700,
                lineHeight: 1.08,
                color: "#171513",
              }}
            >
              {product.nombre}
            </div>

            <div
              style={{
                fontSize: 26,
                color: "#6B645C",
              }}
            >
              {specText}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
              borderTop: "1px solid #E5DFD7",
              paddingTop: "24px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span
                style={{
                  fontSize: canShowPrice ? 48 : 30,
                  fontWeight: 700,
                  color: canShowPrice ? "#171513" : statusColor,
                }}
              >
                {priceLine}
              </span>
            </div>

            <div
              style={{
                fontSize: 20,
                color: "#1D5B43",
                fontWeight: 600,
              }}
            >
              Pedilo por WhatsApp →
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
