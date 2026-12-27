"use client";

import * as React from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/types/domain";

interface ProductGalleryProps {
  images: ProductImage[];
  productName: string;
  brand: string;
  isOutOfStock?: boolean;
}

export function ProductGallery({
  images,
  productName,
  brand,
  isOutOfStock = false,
}: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const touchStartX = React.useRef<number | null>(null);

  const safeIndex = images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0;
  const currentImage = images[safeIndex];

  const handlePrev = () => {
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNext = () => {
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.changedTouches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || images.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
    touchStartX.current = null;
  };

  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-border/75 bg-surface px-6 text-center text-muted-foreground">
        <Sparkles className="h-8 w-8 text-accent/70" aria-hidden="true" />
        <span className="font-serif text-xl font-medium text-foreground/80">
          {brand} {productName}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Imagen principal */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="group relative aspect-square w-full overflow-hidden rounded-2xl border border-border/75 bg-white sm:aspect-[4/5]"
      >
        <div className="h-full w-full p-4 sm:p-6">
          <div className="relative h-full w-full">
            <Image
              src={currentImage.public_url}
              alt={
                currentImage.alt_text || `${brand} ${productName} - imagen ${safeIndex + 1}`
              }
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 48vw"
              className={cn(
                "object-contain transition-opacity duration-300",
                isOutOfStock && "opacity-85",
              )}
            />
          </div>
        </div>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Imagen anterior"
              className="absolute top-1/2 left-3 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border/60 bg-background/85 text-foreground shadow-sm backdrop-blur-xs transition-all hover:bg-background lg:opacity-0 lg:group-hover:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Imagen siguiente"
              className="absolute top-1/2 right-3 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border/60 bg-background/85 text-foreground shadow-sm backdrop-blur-xs transition-all hover:bg-background lg:opacity-0 lg:group-hover:opacity-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <div className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-background/85 px-2.5 py-1 text-[11px] font-medium tabular-nums text-foreground backdrop-blur-xs">
              {safeIndex + 1} / {images.length}
            </div>
          </>
        )}
      </div>

      {/* Miniaturas */}
      {images.length > 1 && (
        <div
          role="tablist"
          aria-label="Miniaturas del perfume"
          className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1"
        >
          {images.map((img, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={img.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-label={`Ver imagen ${idx + 1} de ${brand} ${productName}`}
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "relative aspect-[4/5] w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border bg-white p-1 transition-all sm:w-20",
                  isSelected
                    ? "border-accent ring-2 ring-accent/40"
                    : "border-border/70 opacity-75 hover:opacity-100",
                )}
              >
                <div className="relative h-full w-full">
                  <Image
                    src={img.public_url}
                    alt={img.alt_text || `${brand} ${productName} miniatura ${idx + 1}`}
                    fill
                    sizes="80px"
                    className="object-contain"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
