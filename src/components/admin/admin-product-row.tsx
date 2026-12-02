"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  ImageOff,
  Loader2,
  Pencil,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  quickUpdatePriceAction,
  quickUpdateStatusAction,
  togglePublishAction,
} from "@/lib/actions/admin/product-actions";
import {
  AVAILABILITY_SHORT_LABELS,
  CATEGORY_LABELS,
  formatARS,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminProduct, AvailabilityStatus } from "@/types/domain";

interface AdminProductRowProps {
  product: AdminProduct;
  onUpdated: (updated: AdminProduct) => void;
}

const STATUS_TRIGGER_CLASSES: Record<AvailabilityStatus, string> = {
  en_stock: "border-[#1D5B43]/30 bg-[#EBF4F0] text-[#1D5B43]",
  a_pedido: "border-[#8A5A2B]/30 bg-[#FBF3E8] text-[#8A5A2B]",
  sin_stock: "border-border bg-[#ECEAE6] text-[#5B5651]",
};

export function AdminProductRow({ product, onUpdated }: AdminProductRowProps) {
  const [isPendingStatus, startStatusTransition] = useTransition();
  const [isPendingPublish, startPublishTransition] = useTransition();
  const [isPendingPrice, startPriceTransition] = useTransition();

  const [pricePopoverOpen, setPricePopoverOpen] = useState(false);
  const [pendingEnStock, setPendingEnStock] = useState(false);
  const [pendingPublishOnPrice, setPendingPublishOnPrice] = useState(false);
  const [priceInput, setPriceInput] = useState<string>(
    product.precio_ars !== null ? String(Math.round(product.precio_ars)) : "",
  );

  const coverImage =
    product.imagenes.find((img) => img.es_portada) ?? product.imagenes[0] ?? null;

  function openPriceEditor(options?: {
    activateEnStock?: boolean;
    activatePublish?: boolean;
  }) {
    setPendingEnStock(Boolean(options?.activateEnStock));
    setPendingPublishOnPrice(Boolean(options?.activatePublish));
    setPriceInput(
      product.precio_ars !== null ? String(Math.round(product.precio_ars)) : "",
    );
    setPricePopoverOpen(true);
  }

  function handlePopoverOpenChange(open: boolean) {
    setPricePopoverOpen(open);
    if (!open) {
      setPendingEnStock(false);
      setPendingPublishOnPrice(false);
    } else {
      setPriceInput(
        product.precio_ars !== null ? String(Math.round(product.precio_ars)) : "",
      );
    }
  }

  function handleStatusChange(nextStatus: AvailabilityStatus) {
    if (nextStatus === product.estado_disponibilidad) return;

    startStatusTransition(async () => {
      const res = await quickUpdateStatusAction({
        id: product.id,
        estado_disponibilidad: nextStatus,
      });

      if (!res.ok) {
        if (res.needsPrice) {
          toast.info("Ingresá el precio en ARS para activar En stock.");
          openPriceEditor({ activateEnStock: true });
          return;
        }
        toast.error(res.error);
        return;
      }

      onUpdated({
        ...product,
        estado_disponibilidad: res.estado_disponibilidad,
        precio_ars: res.precio_ars,
        precio_anterior_ars: res.precio_anterior_ars,
      });
      toast.success(
        `Estado actualizado a ${AVAILABILITY_SHORT_LABELS[res.estado_disponibilidad]}`,
      );
    });
  }

  function handlePublishToggle(checked: boolean) {
    startPublishTransition(async () => {
      const res = await togglePublishAction({
        id: product.id,
        publicado: checked,
      });

      if (!res.ok) {
        if (res.needsPrice) {
          toast.info("Cargá el precio primero para poder publicarlo.");
          openPriceEditor({ activatePublish: true });
          return;
        }
        toast.error(res.error);
        return;
      }

      onUpdated({
        ...product,
        publicado: res.publicado,
      });
      toast.success(res.publicado ? "Perfume publicado" : "Perfume ocultado");
    });
  }

  function handlePriceSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = priceInput.trim();
    const parsed = trimmed === "" ? null : Number(trimmed);

    if (parsed !== null && (!Number.isFinite(parsed) || parsed <= 0)) {
      toast.error("Ingresá un precio válido mayor a 0.");
      return;
    }

    if ((pendingEnStock || pendingPublishOnPrice) && parsed === null) {
      toast.error("Ingresá un precio en ARS para continuar.");
      return;
    }

    startPriceTransition(async () => {
      if (pendingEnStock) {
        const res = await quickUpdateStatusAction({
          id: product.id,
          estado_disponibilidad: "en_stock",
          precio_ars: parsed,
        });

        if (!res.ok) {
          toast.error(res.error);
          return;
        }

        onUpdated({
          ...product,
          estado_disponibilidad: res.estado_disponibilidad,
          precio_ars: res.precio_ars,
          precio_anterior_ars: res.precio_anterior_ars,
        });
        setPricePopoverOpen(false);
        setPendingEnStock(false);
        toast.success("Estado 'En stock' y precio guardados");
        return;
      }

      const priceRes = await quickUpdatePriceAction({
        id: product.id,
        precio_ars: parsed,
      });

      if (!priceRes.ok) {
        toast.error(priceRes.error);
        return;
      }

      let nextPublicado = product.publicado;
      if (pendingPublishOnPrice) {
        const pubRes = await togglePublishAction({
          id: product.id,
          publicado: true,
        });
        if (!pubRes.ok) {
          toast.error(pubRes.error);
        } else {
          nextPublicado = pubRes.publicado;
        }
      }

      onUpdated({
        ...product,
        precio_ars: priceRes.precio_ars,
        precio_anterior_ars: priceRes.precio_anterior_ars,
        publicado: nextPublicado,
      });

      setPricePopoverOpen(false);
      setPendingPublishOnPrice(false);
      toast.success(
        pendingPublishOnPrice
          ? "Precio guardado y perfume publicado"
          : priceRes.precio_ars === null
            ? "Precio eliminado"
            : "Precio actualizado",
      );
    });
  }

  function handleClearPrice() {
    startPriceTransition(async () => {
      const res = await quickUpdatePriceAction({
        id: product.id,
        precio_ars: null,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      onUpdated({
        ...product,
        precio_ars: null,
        precio_anterior_ars: null,
      });
      setPriceInput("");
      setPricePopoverOpen(false);
      toast.success("Precio eliminado");
    });
  }

  const canClearPrice =
    !pendingEnStock &&
    !pendingPublishOnPrice &&
    !(product.publicado && product.estado_disponibilidad === "en_stock") &&
    product.precio_ars !== null;

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-3.5 sm:p-4 transition-colors",
        !product.publicado && "bg-card/75 border-dashed",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Identidad del perfume */}
        <div className="flex items-start gap-3 min-w-0">
          <Link
            href={`/admin/perfumes/${product.id}`}
            className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-surface"
          >
            {coverImage ? (
              <Image
                src={coverImage.public_url}
                alt={`${product.marca} ${product.nombre}`}
                fill
                sizes="64px"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                <ImageOff className="h-4 w-4" />
              </div>
            )}
          </Link>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {product.marca}
              </span>
              <span className="text-muted-foreground/40">·</span>
              <span className="text-[11px] text-muted-foreground">
                {CATEGORY_LABELS[product.categoria]}
              </span>
              {product.destacado && (
                <Badge variant="gold" className="px-2 py-0 text-[10px]">
                  <Sparkles className="h-2.5 w-2.5" />
                  Destacado
                </Badge>
              )}
              {!product.publicado && (
                <Badge variant="outline" className="px-2 py-0 text-[10px] text-muted-foreground">
                  Oculto
                </Badge>
              )}
            </div>

            <Link
              href={`/admin/perfumes/${product.id}`}
              className="block truncate font-serif text-lg font-semibold leading-tight text-foreground hover:text-primary transition-colors"
            >
              {product.nombre}
            </Link>

            <p className="text-xs text-muted-foreground">
              {[product.concentracion, `${product.ml} ml`].filter(Boolean).join(" · ")}
              {product.imagenes.length === 0 && (
                <span className="ml-2 text-amber-700">· Sin fotos</span>
              )}
            </p>
          </div>
        </div>

        {/* Acciones inline en 1 toque */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/60 pt-3 sm:border-t-0 sm:pt-0 sm:justify-end">
          {/* 1. Estado rápido */}
          <div className="w-[126px]">
            <Select
              value={product.estado_disponibilidad}
              onValueChange={(val) => handleStatusChange(val as AvailabilityStatus)}
              disabled={isPendingStatus}
            >
              <SelectTrigger
                aria-label={`Estado de ${product.nombre}`}
                className={cn(
                  "h-9 text-xs font-medium",
                  STATUS_TRIGGER_CLASSES[product.estado_disponibilidad],
                )}
              >
                {isPendingStatus ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Guardando
                  </span>
                ) : (
                  <SelectValue />
                )}
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en_stock">En stock</SelectItem>
                <SelectItem value="a_pedido">A pedido</SelectItem>
                <SelectItem value="sin_stock">Sin stock</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* 2. Precio rápido en 1 toque */}
          <Popover open={pricePopoverOpen} onOpenChange={handlePopoverOpenChange}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 min-w-[104px] justify-between gap-1.5 px-3 font-medium tabular-nums"
              >
                <span>
                  {product.precio_ars !== null
                    ? formatARS(product.precio_ars)
                    : "Sin precio"}
                </span>
                <Pencil className="h-3 w-3 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72">
              <form onSubmit={handlePriceSubmit} className="space-y-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {pendingEnStock
                      ? "Precio para activar En stock"
                      : pendingPublishOnPrice
                        ? "Precio para publicar"
                        : "Editar precio rápido (ARS)"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {product.marca} {product.nombre}
                  </p>
                </div>

                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                    $
                  </span>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step="1"
                    autoFocus
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    placeholder="Ej: 85000"
                    className="pl-7 tabular-nums"
                    disabled={isPendingPrice}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  {canClearPrice ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClearPrice}
                      disabled={isPendingPrice}
                      className="text-xs text-muted-foreground hover:text-destructive px-2"
                    >
                      Quitar precio
                    </Button>
                  ) : (
                    <span />
                  )}

                  <Button
                    type="submit"
                    size="sm"
                    disabled={isPendingPrice}
                    className="min-w-[96px]"
                  >
                    {isPendingPrice ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Guardando
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Guardar
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </PopoverContent>
          </Popover>

          {/* 3. Publicado / Oculto */}
          <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-surface/50 px-2.5 py-1.5">
            <Switch
              aria-label={`Publicar ${product.nombre}`}
              checked={product.publicado}
              onCheckedChange={handlePublishToggle}
              disabled={isPendingPublish}
            />
            <span className="text-xs font-medium text-muted-foreground min-w-[56px]">
              {product.publicado ? "Publicado" : "Oculto"}
            </span>
          </div>

          {/* 4. Editar ficha y ver público */}
          <div className="flex items-center gap-1.5">
            {product.publicado && (
              <Button
                variant="ghost"
                size="icon"
                asChild
                title="Ver ficha pública"
                className="h-9 w-9 text-muted-foreground"
              >
                <Link
                  href={`/perfume/${product.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </Button>
            )}
            <Button variant="secondary" size="sm" asChild className="h-9">
              <Link href={`/admin/perfumes/${product.id}`}>
                <Pencil className="h-3.5 w-3.5" />
                Editar
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
