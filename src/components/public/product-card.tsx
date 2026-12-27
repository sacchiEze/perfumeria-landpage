import Image from "next/image";
import Link from "next/link";
import { FlaskConical, MessageCircle, Sparkles } from "lucide-react";
import { AvailabilityBadge } from "@/components/public/availability-badge";
import { PriceDisplay } from "@/components/public/price-display";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { calcDiscountPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { buildProductWhatsAppUrl, getProductCtaLabel } from "@/lib/whatsapp";
import type { PublicProduct, StoreConfig } from "@/types/domain";

interface ProductCardProps {
  product: PublicProduct;
  storeConfig: StoreConfig;
  priority?: boolean;
}

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "";

export function ProductCard({
  product,
  storeConfig,
  priority = false,
}: ProductCardProps) {
  const detailHref = `/perfume/${product.slug}`;
  const canonicalUrl = siteUrl ? `${siteUrl}${detailHref}` : undefined;
  const whatsappUrl = buildProductWhatsAppUrl(
    product,
    storeConfig,
    canonicalUrl,
  );
  const ctaLabel = getProductCtaLabel(product.estado_disponibilidad);

  const images = product.imagenes;
  const hasMultipleImages = images.length >= 2;
  const isOutOfStock = product.estado_disponibilidad === "sin_stock";

  const discountPct = calcDiscountPercent(
    product.precio_ars,
    product.precio_anterior_ars,
  );

  const specText = [product.concentracion, `${product.ml} ml`]
    .filter(Boolean)
    .join(" · ");

  const ctaVariant =
    product.estado_disponibilidad === "en_stock"
      ? "default"
      : product.estado_disponibilidad === "a_pedido"
        ? "secondary"
        : "outline";

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border/75 bg-card transition-all duration-300 hover:border-accent/45 hover:shadow-[0_12px_32px_-14px_rgba(23,21,19,0.14)]">
      {/* Contenedor visual 4:5 con slide horizontal en hover para 2+ fotos */}
      <Link
        href={detailHref}
        prefetch={true}
        aria-label={`Ver ${product.marca} ${product.nombre}`}
        className="relative block aspect-[4/5] w-full overflow-hidden border-b border-border/40 bg-white"
      >
        {hasMultipleImages ? (
          <>
            <div
              className={cn(
                "flex h-full w-[200%] transition-transform duration-500 ease-out group-hover:-translate-x-1/2",
                isOutOfStock && "opacity-85",
              )}
            >
              <div className="h-full w-1/2 shrink-0 px-3 pt-14 pb-6 sm:px-5 sm:pt-12 sm:pb-6">
                <div className="relative h-full w-full">
                  <Image
                    src={images[0].public_url}
                    alt={
                      images[0].alt_text || `${product.marca} ${product.nombre}`
                    }
                    fill
                    priority={priority}
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-contain"
                  />
                </div>
              </div>
              <div className="h-full w-1/2 shrink-0 px-3 pt-14 pb-6 sm:px-5 sm:pt-12 sm:pb-6">
                <div className="relative h-full w-full">
                  <Image
                    src={images[1].public_url}
                    alt={
                      images[1].alt_text ||
                      `${product.marca} ${product.nombre} detalle`
                    }
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-contain"
                  />
                </div>
              </div>
            </div>

            {/* Indicadores discretos de 2 imágenes */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-background/80 px-2 py-1 backdrop-blur-xs"
            >
              <span className="h-1.5 w-3 rounded-full bg-foreground transition-all duration-300 group-hover:w-1.5 group-hover:bg-foreground/35" />
              <span className="h-1.5 w-1.5 rounded-full bg-foreground/35 transition-all duration-300 group-hover:w-3 group-hover:bg-foreground" />
            </div>
          </>
        ) : images.length === 1 ? (
          <div
            className={cn(
              "h-full w-full px-3 pt-14 pb-3 sm:px-5 sm:pt-12 sm:pb-4",
              isOutOfStock && "opacity-85",
            )}
          >
            <div className="relative h-full w-full">
              <Image
                src={images[0].public_url}
                alt={images[0].alt_text || `${product.marca} ${product.nombre}`}
                fill
                priority={priority}
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-contain transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            </div>
          </div>
        ) : (
          <div
            className={cn(
              "flex h-full w-full flex-col items-center justify-center gap-2 bg-surface px-4 text-center text-muted-foreground",
              isOutOfStock && "opacity-85",
            )}
          >
            <Sparkles className="h-6 w-6 text-accent/70" />
            <span className="font-serif text-base font-medium tracking-wide text-foreground/75">
              {product.marca}
            </span>
          </div>
        )}

        {/* Badges superiores */}
        <div className="pointer-events-none absolute top-2 left-2 right-2 z-10 flex flex-wrap items-start gap-1">
          <AvailabilityBadge
            status={product.estado_disponibilidad}
            compact
            className="shadow-xs backdrop-blur-xs"
          />
          {product.tiene_muestra && (
            <Badge
              variant="gold"
              className="px-2 py-0.5 text-[10px] font-medium shadow-xs backdrop-blur-xs"
            >
              <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Muestra disponible</span>
            </Badge>
          )}
          {discountPct !== null && (
            <Badge
              variant="gold"
              className="px-2 py-0.5 text-[10px] font-semibold shadow-xs"
            >
              -{discountPct}% OFF
            </Badge>
          )}
        </div>
      </Link>

      {/* Información del perfume */}
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {product.marca}
        </p>

        <Link
          href={detailHref}
          prefetch={true}
          className="mt-1 font-serif text-lg font-semibold leading-snug text-foreground line-clamp-2 transition-colors hover:text-primary sm:text-[1.22rem]"
        >
          {product.nombre}
        </Link>

        <p className="mt-1 text-xs text-muted-foreground">{specText}</p>

        <div className="mt-auto pt-3">
          <div className="border-t border-border/55 pt-2.5">
            <PriceDisplay product={product} size="card" />
          </div>

          <Button
            asChild
            variant={ctaVariant}
            size="sm"
            className="mt-3 w-full text-xs sm:h-9 sm:text-[13px]"
          >
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${ctaLabel} - ${product.marca} ${product.nombre}`}
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{ctaLabel}</span>
            </a>
          </Button>
        </div>
      </div>
    </article>
  );
}
