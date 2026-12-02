import { Badge } from "@/components/ui/badge";
import { calcDiscountPercent, formatARS } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PublicProduct } from "@/types/domain";

interface PriceDisplayProps {
  product: Pick<
    PublicProduct,
    | "precio_ars"
    | "precio_anterior_ars"
    | "mostrar_precio_a_pedido"
    | "estado_disponibilidad"
  >;
  mediosPagoTexto?: string | null;
  showPaymentInfo?: boolean;
  size?: "card" | "detail";
  className?: string;
}

export function PriceDisplay({
  product,
  mediosPagoTexto,
  showPaymentInfo = false,
  size = "card",
  className,
}: PriceDisplayProps) {
  const {
    estado_disponibilidad,
    precio_ars,
    precio_anterior_ars,
    mostrar_precio_a_pedido,
  } = product;

  if (estado_disponibilidad === "sin_stock") {
    return (
      <div className={cn("space-y-1", className)}>
        <p
          className={cn(
            "text-muted-foreground leading-snug",
            size === "detail" ? "text-sm sm:text-base" : "text-xs",
          )}
        >
          Consultá reingreso o alternativas similares
        </p>
      </div>
    );
  }

  if (estado_disponibilidad === "a_pedido") {
    const canShowPrice = mostrar_precio_a_pedido && precio_ars !== null;

    if (!canShowPrice) {
      return (
        <div className={cn("space-y-1", className)}>
          <p
            className={cn(
              "font-medium text-[#8A5A2B] leading-snug",
              size === "detail" ? "text-base sm:text-lg" : "text-xs sm:text-[13px]",
            )}
          >
            Precio a confirmar · Reserva con seña 50%
          </p>
        </div>
      );
    }

    const discountPct = calcDiscountPercent(precio_ars, precio_anterior_ars);

    return (
      <div className={cn("space-y-1", className)}>
        <div className="flex flex-wrap items-baseline gap-2">
          <span
            className={cn(
              "tabular-nums font-semibold tracking-tight text-foreground",
              size === "detail" ? "text-3xl sm:text-4xl" : "text-base sm:text-lg",
            )}
          >
            {formatARS(precio_ars)}
          </span>
          {precio_anterior_ars !== null && discountPct !== null && (
            <>
              <span
                className={cn(
                  "tabular-nums text-muted-foreground line-through",
                  size === "detail" ? "text-base" : "text-xs",
                )}
              >
                {formatARS(precio_anterior_ars)}
              </span>
              <Badge variant="gold" className="px-2 py-0.5 text-[10px] font-semibold">
                -{discountPct}%
              </Badge>
            </>
          )}
        </div>
        <p
          className={cn(
            "font-medium text-[#8A5A2B]",
            size === "detail" ? "text-sm" : "text-[11px]",
          )}
        >
          Reserva con seña del 50%
        </p>
        {showPaymentInfo && mediosPagoTexto && (
          <p className="text-xs text-muted-foreground leading-relaxed">
            {mediosPagoTexto}
          </p>
        )}
      </div>
    );
  }

  // estado_disponibilidad === "en_stock"
  const discountPct = calcDiscountPercent(precio_ars, precio_anterior_ars);

  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex flex-wrap items-baseline gap-2">
        {precio_ars !== null ? (
          <span
            className={cn(
              "tabular-nums font-semibold tracking-tight text-foreground",
              size === "detail" ? "text-3xl sm:text-4xl" : "text-base sm:text-lg",
            )}
          >
            {formatARS(precio_ars)}
          </span>
        ) : (
          <span
            className={cn(
              "font-medium text-muted-foreground",
              size === "detail" ? "text-base" : "text-xs",
            )}
          >
            Consultar precio
          </span>
        )}
        {precio_anterior_ars !== null && discountPct !== null && (
          <>
            <span
              className={cn(
                "tabular-nums text-muted-foreground line-through",
                size === "detail" ? "text-base" : "text-xs",
              )}
            >
              {formatARS(precio_anterior_ars)}
            </span>
            <Badge variant="stock" className="px-2 py-0.5 text-[10px] font-semibold">
              -{discountPct}%
            </Badge>
          </>
        )}
      </div>
      {showPaymentInfo && mediosPagoTexto && (
        <p className="text-xs text-muted-foreground leading-relaxed">
          {mediosPagoTexto}
        </p>
      )}
    </div>
  );
}
