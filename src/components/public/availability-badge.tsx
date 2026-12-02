import { Badge } from "@/components/ui/badge";
import { AVAILABILITY_LABELS } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AvailabilityStatus } from "@/types/domain";

interface AvailabilityBadgeProps {
  status: AvailabilityStatus;
  compact?: boolean;
  className?: string;
}

const BADGE_CONFIG: Record<
  AvailabilityStatus,
  {
    variant: "stock" | "preorder" | "outofstock";
    dotClassName?: string;
  }
> = {
  en_stock: {
    variant: "stock",
    dotClassName: "bg-[#1D5B43]",
  },
  a_pedido: {
    variant: "preorder",
    dotClassName: "bg-[#8A5A2B]",
  },
  sin_stock: {
    variant: "outofstock",
  },
};

export function AvailabilityBadge({
  status,
  compact = false,
  className,
}: AvailabilityBadgeProps) {
  const { variant, dotClassName } = BADGE_CONFIG[status];

  return (
    <Badge
      variant={variant}
      className={cn(
        compact && "px-2 py-0.5 text-[10px] leading-tight",
        className,
      )}
    >
      {dotClassName && (
        <span
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotClassName)}
        />
      )}
      <span>{AVAILABILITY_LABELS[status]}</span>
    </Badge>
  );
}
