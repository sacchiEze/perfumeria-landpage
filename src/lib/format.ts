import type { AvailabilityStatus, PerfumeCategory, PerfumeGender } from "@/types/domain";

const arsFormatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export function formatARS(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "";
  }
  return arsFormatter.format(Math.round(amount));
}

export function calcDiscountPercent(
  current: number | null | undefined,
  previous: number | null | undefined,
): number | null {
  if (
    current === null ||
    current === undefined ||
    previous === null ||
    previous === undefined ||
    previous <= current ||
    previous <= 0
  ) {
    return null;
  }
  const pct = Math.round(((previous - current) / previous) * 100);
  return pct >= 1 ? pct : null;
}

export const CATEGORY_LABELS: Record<PerfumeCategory, string> = {
  arabe: "Árabes",
  disenador: "Diseñador",
  nicho: "Nicho",
  otro: "Otros",
};

export const GENDER_LABELS: Record<PerfumeGender, string> = {
  femenino: "Femenino",
  masculino: "Masculino",
  unisex: "Unisex",
};

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  en_stock: "Entrega inmediata",
  a_pedido: "Por pedido (seña 50%)",
  sin_stock: "Sin stock",
};

export const AVAILABILITY_SHORT_LABELS: Record<AvailabilityStatus, string> = {
  en_stock: "En stock",
  a_pedido: "A pedido",
  sin_stock: "Sin stock",
};

export const CONCENTRATION_OPTIONS = [
  "EDP",
  "EDT",
  "Parfum",
  "Extrait de Parfum",
  "Elixir",
  "EDC",
  "Body Mist",
] as const;
