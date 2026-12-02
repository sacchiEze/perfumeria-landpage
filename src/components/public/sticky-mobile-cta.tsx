"use client";

import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AVAILABILITY_SHORT_LABELS, formatARS } from "@/lib/format";
import { buildProductWhatsAppUrl, getProductCtaLabel } from "@/lib/whatsapp";
import type { PublicProduct, StoreConfig } from "@/types/domain";

interface StickyMobileCtaProps {
  product: PublicProduct;
  config: StoreConfig;
  canonicalUrl?: string;
}

export function StickyMobileCta({
  product,
  config,
  canonicalUrl,
}: StickyMobileCtaProps) {
  const whatsappUrl = buildProductWhatsAppUrl(product, config, canonicalUrl);
  const ctaLabel = getProductCtaLabel(product.estado_disponibilidad);

  const canShowPrice =
    (product.estado_disponibilidad === "en_stock" &&
      product.precio_ars !== null) ||
    (product.estado_disponibilidad === "a_pedido" &&
      product.mostrar_precio_a_pedido &&
      product.precio_ars !== null);

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(23,21,19,0.08)] backdrop-blur-md md:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
            {AVAILABILITY_SHORT_LABELS[product.estado_disponibilidad]}
          </p>

          {product.estado_disponibilidad === "sin_stock" ? (
            <p className="truncate text-xs font-medium text-foreground">
              Consultar reingreso
            </p>
          ) : canShowPrice ? (
            <p className="truncate text-base font-semibold tabular-nums text-foreground">
              {formatARS(product.precio_ars)}
            </p>
          ) : (
            <p className="truncate text-xs font-medium text-[#8A5A2B]">
              Seña 50% · A confirmar
            </p>
          )}
        </div>

        <Button
          asChild
          size="lg"
          variant={
            product.estado_disponibilidad === "en_stock" ? "default" : "dark"
          }
          className="h-11 shrink-0 gap-2 px-5"
        >
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${ctaLabel} - ${product.marca} ${product.nombre}`}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>{ctaLabel}</span>
          </a>
        </Button>
      </div>
    </div>
  );
}
