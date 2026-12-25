"use client";

import * as React from "react";
import {
  Check,
  FlaskConical,
  MessageCircle,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { ProductCard } from "@/components/public/product-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import {
  CATEGORY_LABELS,
  GENDER_LABELS,
  calcDiscountPercent,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";
import {
  CATEGORY_VALUES,
  GENDER_VALUES,
  type PerfumeCategory,
  type PerfumeGender,
  type PublicProduct,
  type StoreConfig,
} from "@/types/domain";

interface CatalogExplorerProps {
  products: PublicProduct[];
  storeConfig: StoreConfig;
}

type SortOption =
  | "featured"
  | "price_asc"
  | "price_desc"
  | "name_asc"
  | "discount_desc";

const SORT_LABELS: Record<SortOption, string> = {
  featured: "Destacados",
  price_asc: "Precio: menor a mayor",
  price_desc: "Precio: mayor a menor",
  name_asc: "Nombre A-Z",
  discount_desc: "Mayor descuento",
};

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchesSearch(product: PublicProduct, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;

  const searchableParts = [
    product.marca,
    product.nombre,
    product.concentracion ?? "",
    CATEGORY_LABELS[product.categoria],
    GENDER_LABELS[product.genero],
    ...product.notas_olfativas.salida,
    ...product.notas_olfativas.corazon,
    ...product.notas_olfativas.fondo,
  ];

  const haystack = normalizeText(searchableParts.join(" "));
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}

function toggleValue<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

interface FilterOptionButtonProps {
  label: string;
  count: number;
  selected: boolean;
  onClick: () => void;
}

function FilterOptionButton({
  label,
  count,
  selected,
  onClick,
}: FilterOptionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
        selected
          ? "bg-primary/10 font-medium text-primary"
          : "text-foreground/85 hover:bg-surface",
      )}
    >
      <span className="flex items-center gap-2.5 truncate">
        <span
          aria-hidden="true"
          className={cn(
            "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
            selected
              ? "border-primary bg-primary text-primary-foreground"
              : "border-input bg-card",
          )}
        >
          {selected && <Check className="h-3 w-3 stroke-[2.5]" />}
        </span>
        <span className="truncate">{label}</span>
      </span>
      <span className="ml-2 shrink-0 text-xs tabular-nums text-muted-foreground">
        {count}
      </span>
    </button>
  );
}

interface FilterSidebarBodyProps {
  switchId: string;
  sampleSwitchId: string;
  onlyInStock: boolean;
  onOnlyInStockChange: (val: boolean) => void;
  inStockCount: number;
  onlyWithSample: boolean;
  onOnlyWithSampleChange: (val: boolean) => void;
  sampleCount: number;
  selectedCategories: PerfumeCategory[];
  onToggleCategory: (cat: PerfumeCategory) => void;
  categoryCounts: Record<PerfumeCategory, number>;
  selectedGenders: PerfumeGender[];
  onToggleGender: (gender: PerfumeGender) => void;
  genderCounts: Record<PerfumeGender, number>;
  sortedBrands: string[];
  selectedBrands: string[];
  onToggleBrand: (brand: string) => void;
  brandCounts: Record<string, number>;
  brandQuery: string;
  onBrandQueryChange: (val: string) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

function FilterSidebarBody({
  switchId,
  sampleSwitchId,
  onlyInStock,
  onOnlyInStockChange,
  inStockCount,
  onlyWithSample,
  onOnlyWithSampleChange,
  sampleCount,
  selectedCategories,
  onToggleCategory,
  categoryCounts,
  selectedGenders,
  onToggleGender,
  genderCounts,
  sortedBrands,
  selectedBrands,
  onToggleBrand,
  brandCounts,
  brandQuery,
  onBrandQueryChange,
  hasActiveFilters,
  onClearFilters,
}: FilterSidebarBodyProps) {
  const normalizedBrandQuery = normalizeText(brandQuery);
  const visibleBrands = sortedBrands.filter((brand) =>
    normalizeText(brand).includes(normalizedBrandQuery),
  );

  return (
    <div className="space-y-5">
      {/* Switch destacado: Solo disponibles ahora */}
      <div
        className={cn(
          "rounded-xl border p-3.5 transition-colors",
          onlyInStock
            ? "border-primary/40 bg-[#EBF4F0]"
            : "border-border bg-surface/65",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <Label
              htmlFor={switchId}
              className="cursor-pointer text-xs font-semibold normal-case tracking-normal text-foreground"
            >
              Solo disponibles ahora
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Entrega inmediata ({inStockCount})
            </p>
          </div>
          <Switch
            id={switchId}
            checked={onlyInStock}
            onCheckedChange={onOnlyInStockChange}
          />
        </div>
      </div>

      {/* Switch destacado: Con muestra para probar */}
      <div
        className={cn(
          "rounded-xl border p-3.5 transition-colors",
          onlyWithSample
            ? "border-accent/45 bg-[#FAF3E8]"
            : "border-border bg-surface/65",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <Label
              htmlFor={sampleSwitchId}
              className="cursor-pointer text-xs font-semibold normal-case tracking-normal text-foreground"
            >
              Con muestra para probar
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Para oler personalmente ({sampleCount})
            </p>
          </div>
          <Switch
            id={sampleSwitchId}
            checked={onlyWithSample}
            onCheckedChange={onOnlyWithSampleChange}
          />
        </div>
      </div>

      {/* Categoría */}
      <div className="space-y-2">
        <p className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Categoría
        </p>
        <div className="space-y-0.5">
          {CATEGORY_VALUES.map((cat) => (
            <FilterOptionButton
              key={cat}
              label={CATEGORY_LABELS[cat]}
              count={categoryCounts[cat]}
              selected={selectedCategories.includes(cat)}
              onClick={() => onToggleCategory(cat)}
            />
          ))}
        </div>
      </div>

      <Separator />

      {/* Género */}
      <div className="space-y-2">
        <p className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Género
        </p>
        <div className="space-y-0.5">
          {GENDER_VALUES.map((gender) => (
            <FilterOptionButton
              key={gender}
              label={GENDER_LABELS[gender]}
              count={genderCounts[gender]}
              selected={selectedGenders.includes(gender)}
              onClick={() => onToggleGender(gender)}
            />
          ))}
        </div>
      </div>

      {sortedBrands.length > 0 && (
        <>
          <Separator />

          {/* Marcas */}
          <div className="space-y-2.5">
            <p className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Marcas
            </p>

            {sortedBrands.length > 6 && (
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={brandQuery}
                  onChange={(e) => onBrandQueryChange(e.target.value)}
                  placeholder="Buscar marca..."
                  aria-label="Buscar marca"
                  className="h-8 pl-8 text-xs"
                />
              </div>
            )}

            <div className="max-h-56 space-y-0.5 overflow-y-auto pr-1">
              {visibleBrands.length > 0 ? (
                visibleBrands.map((brand) => (
                  <FilterOptionButton
                    key={brand}
                    label={brand}
                    count={brandCounts[brand] ?? 0}
                    selected={selectedBrands.includes(brand)}
                    onClick={() => onToggleBrand(brand)}
                  />
                ))
              ) : (
                <p className="px-2 py-2 text-xs text-muted-foreground">
                  Sin marcas coincidentes
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {hasActiveFilters && (
        <>
          <Separator />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClearFilters}
            className="w-full"
          >
            Limpiar filtros
          </Button>
        </>
      )}
    </div>
  );
}

export function CatalogExplorer({
  products,
  storeConfig,
}: CatalogExplorerProps) {
  const [search, setSearch] = React.useState("");
  const [onlyInStock, setOnlyInStock] = React.useState(false);
  const [onlyWithSample, setOnlyWithSample] = React.useState(false);
  const [selectedCategories, setSelectedCategories] = React.useState<
    PerfumeCategory[]
  >([]);
  const [selectedGenders, setSelectedGenders] = React.useState<PerfumeGender[]>(
    [],
  );
  const [selectedBrands, setSelectedBrands] = React.useState<string[]>([]);
  const [brandQuery, setBrandQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortOption>("featured");
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);

  const desktopSwitchId = React.useId();
  const desktopSampleSwitchId = React.useId();
  const mobileSheetSwitchId = React.useId();
  const mobileSheetSampleSwitchId = React.useId();
  const mobileBarSwitchId = React.useId();
  const mobileBarSampleSwitchId = React.useId();

  const normalizedQuery = React.useMemo(() => normalizeText(search), [search]);

  const sortedBrands = React.useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.marca)));
    return unique.sort((a, b) => a.localeCompare(b, "es"));
  }, [products]);

  const baseMatches = React.useMemo(() => {
    return products.filter((p) => {
      if (onlyInStock && p.estado_disponibilidad !== "en_stock") return false;
      if (onlyWithSample && !p.tiene_muestra) return false;
      if (!matchesSearch(p, normalizedQuery)) return false;
      return true;
    });
  }, [products, onlyInStock, onlyWithSample, normalizedQuery]);

  const inStockCount = React.useMemo(
    () =>
      products.filter(
        (p) =>
          p.estado_disponibilidad === "en_stock" &&
          matchesSearch(p, normalizedQuery),
      ).length,
    [products, normalizedQuery],
  );

  const sampleCount = React.useMemo(
    () =>
      products.filter(
        (p) => p.tiene_muestra && matchesSearch(p, normalizedQuery),
      ).length,
    [products, normalizedQuery],
  );

  // Conteos facetados (aplicando los otros filtros activos)
  const categoryCounts = React.useMemo(() => {
    const counts: Record<PerfumeCategory, number> = {
      arabe: 0,
      disenador: 0,
      nicho: 0,
      otro: 0,
    };
    for (const p of baseMatches) {
      if (
        selectedGenders.length > 0 &&
        !selectedGenders.includes(p.genero)
      ) {
        continue;
      }
      if (selectedBrands.length > 0 && !selectedBrands.includes(p.marca)) {
        continue;
      }
      counts[p.categoria] += 1;
    }
    return counts;
  }, [baseMatches, selectedGenders, selectedBrands]);

  const genderCounts = React.useMemo(() => {
    const counts: Record<PerfumeGender, number> = {
      femenino: 0,
      masculino: 0,
      unisex: 0,
    };
    for (const p of baseMatches) {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(p.categoria)
      ) {
        continue;
      }
      if (selectedBrands.length > 0 && !selectedBrands.includes(p.marca)) {
        continue;
      }
      counts[p.genero] += 1;
    }
    return counts;
  }, [baseMatches, selectedCategories, selectedBrands]);

  const brandCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const brand of sortedBrands) {
      counts[brand] = 0;
    }
    for (const p of baseMatches) {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(p.categoria)
      ) {
        continue;
      }
      if (
        selectedGenders.length > 0 &&
        !selectedGenders.includes(p.genero)
      ) {
        continue;
      }
      counts[p.marca] = (counts[p.marca] ?? 0) + 1;
    }
    return counts;
  }, [baseMatches, sortedBrands, selectedCategories, selectedGenders]);

  const filteredProducts = React.useMemo(() => {
    const filtered = baseMatches.filter((p) => {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(p.categoria)
      ) {
        return false;
      }
      if (
        selectedGenders.length > 0 &&
        !selectedGenders.includes(p.genero)
      ) {
        return false;
      }
      if (selectedBrands.length > 0 && !selectedBrands.includes(p.marca)) {
        return false;
      }
      return true;
    });

    if (sortBy === "featured") {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      if (sortBy === "name_asc") {
        return `${a.marca} ${a.nombre}`.localeCompare(
          `${b.marca} ${b.nombre}`,
          "es",
        );
      }

      if (sortBy === "price_asc") {
        if (a.precio_ars === null && b.precio_ars === null) return 0;
        if (a.precio_ars === null) return 1;
        if (b.precio_ars === null) return -1;
        return a.precio_ars - b.precio_ars;
      }

      if (sortBy === "price_desc") {
        if (a.precio_ars === null && b.precio_ars === null) return 0;
        if (a.precio_ars === null) return 1;
        if (b.precio_ars === null) return -1;
        return b.precio_ars - a.precio_ars;
      }

      // discount_desc
      const discA =
        calcDiscountPercent(a.precio_ars, a.precio_anterior_ars) ?? 0;
      const discB =
        calcDiscountPercent(b.precio_ars, b.precio_anterior_ars) ?? 0;
      return discB - discA;
    });
  }, [
    baseMatches,
    selectedCategories,
    selectedGenders,
    selectedBrands,
    sortBy,
  ]);

  const activeFilterCount =
    (onlyInStock ? 1 : 0) +
    (onlyWithSample ? 1 : 0) +
    selectedCategories.length +
    selectedGenders.length +
    selectedBrands.length;

  const hasActiveFilters = activeFilterCount > 0 || normalizedQuery.length > 0;

  const clearFilters = () => {
    setSearch("");
    setOnlyInStock(false);
    setOnlyWithSample(false);
    setSelectedCategories([]);
    setSelectedGenders([]);
    setSelectedBrands([]);
    setBrandQuery("");
  };

  const whatsappGeneralUrl = buildGeneralWhatsAppUrl(storeConfig);

  return (
    <section
      id="catalogo"
      className="scroll-mt-16 py-6 sm:py-10 lg:py-12"
      aria-label="Catálogo de fragancias"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Encabezado de sección */}
        <div className="mb-4 flex flex-col justify-between gap-2 sm:mb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              Colección curada
            </p>
            <h2 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Fragancias
            </h2>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Probá nuestras muestras personalmente antes de encargar · Consultá por WhatsApp en 1 toque
          </p>
        </div>

        {sampleCount > 0 && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-accent/35 bg-[#FAF3E8]/80 px-4 py-3 text-xs leading-relaxed text-[#5F4624] sm:items-center sm:text-sm">
            <FlaskConical
              className="mt-0.5 h-4 w-4 shrink-0 text-accent sm:mt-0"
              aria-hidden="true"
            />
            <p>
              <span className="font-semibold text-foreground">
                ¿Querés olerlos antes de encargar?
              </span>{" "}
              Todos los perfumes marcados con{" "}
              <span className="font-semibold">&ldquo;Muestra disponible&rdquo;</span>{" "}
              los tenemos en muestra para que los pruebes personalmente.
            </p>
          </div>
        )}

        {/* Barra sticky Mobile */}
        <div className="sticky top-14 z-30 -mx-4 mb-5 space-y-2.5 border-y border-border/70 bg-background/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar perfume, marca o notas..."
                aria-label="Buscar fragancias"
                className="h-10 pl-9 pr-8 text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Borrar búsqueda"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 shrink-0 gap-1.5 px-3"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>Filtros</span>
                  {activeFilterCount > 0 && (
                    <Badge
                      variant="default"
                      className="ml-0.5 h-5 min-w-5 justify-center px-1.5 text-[10px]"
                    >
                      {activeFilterCount}
                    </Badge>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom">
                <SheetHeader className="mb-4">
                  <SheetTitle className="font-serif text-2xl">
                    Filtrar fragancias
                  </SheetTitle>
                </SheetHeader>

                <FilterSidebarBody
                  switchId={mobileSheetSwitchId}
                  sampleSwitchId={mobileSheetSampleSwitchId}
                  onlyInStock={onlyInStock}
                  onOnlyInStockChange={setOnlyInStock}
                  inStockCount={inStockCount}
                  onlyWithSample={onlyWithSample}
                  onOnlyWithSampleChange={setOnlyWithSample}
                  sampleCount={sampleCount}
                  selectedCategories={selectedCategories}
                  onToggleCategory={(cat) =>
                    setSelectedCategories((prev) => toggleValue(prev, cat))
                  }
                  categoryCounts={categoryCounts}
                  selectedGenders={selectedGenders}
                  onToggleGender={(gender) =>
                    setSelectedGenders((prev) => toggleValue(prev, gender))
                  }
                  genderCounts={genderCounts}
                  sortedBrands={sortedBrands}
                  selectedBrands={selectedBrands}
                  onToggleBrand={(brand) =>
                    setSelectedBrands((prev) => toggleValue(prev, brand))
                  }
                  brandCounts={brandCounts}
                  brandQuery={brandQuery}
                  onBrandQueryChange={setBrandQuery}
                  hasActiveFilters={hasActiveFilters}
                  onClearFilters={clearFilters}
                />

                <div className="mt-5 pt-3 border-t border-border">
                  <Button
                    type="button"
                    className="w-full"
                    size="lg"
                    onClick={() => setMobileFiltersOpen(false)}
                  >
                    Ver {filteredProducts.length}{" "}
                    {filteredProducts.length === 1 ? "fragancia" : "fragancias"}
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          {/* Fila scrollable horizontal mobile: Switch disponibilidad + Categorías */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            <label
              htmlFor={mobileBarSwitchId}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                onlyInStock
                  ? "border-primary/40 bg-[#EBF4F0] text-[#1D5B43]"
                  : "border-border bg-card text-foreground",
              )}
            >
              <Switch
                id={mobileBarSwitchId}
                checked={onlyInStock}
                onCheckedChange={setOnlyInStock}
                className="h-4 w-7 [&>span]:h-3 [&>span]:w-3 data-[state=checked]:[&>span]:translate-x-3"
              />
              <span>Solo disponibles</span>
            </label>

            <label
              htmlFor={mobileBarSampleSwitchId}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                onlyWithSample
                  ? "border-accent/45 bg-[#FAF3E8] text-[#7D5E33]"
                  : "border-border bg-card text-foreground",
              )}
            >
              <Switch
                id={mobileBarSampleSwitchId}
                checked={onlyWithSample}
                onCheckedChange={setOnlyWithSample}
                className="h-4 w-7 [&>span]:h-3 [&>span]:w-3 data-[state=checked]:[&>span]:translate-x-3"
              />
              <span>Con muestra para probar</span>
            </label>

            {CATEGORY_VALUES.map((cat) => {
              const active = selectedCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setSelectedCategories((prev) => toggleValue(prev, cat))
                  }
                  aria-pressed={active}
                  className={cn(
                    "shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-card text-foreground/85 hover:bg-surface",
                  )}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Layout Desktop Sidebar + Grilla */}
        <div className="lg:grid lg:grid-cols-[256px_1fr] lg:items-start lg:gap-8">
          {/* Sidebar Desktop Sticky */}
          <aside className="hidden lg:sticky lg:top-20 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">
            <FilterSidebarBody
              switchId={desktopSwitchId}
              sampleSwitchId={desktopSampleSwitchId}
              onlyInStock={onlyInStock}
              onOnlyInStockChange={setOnlyInStock}
              inStockCount={inStockCount}
              onlyWithSample={onlyWithSample}
              onOnlyWithSampleChange={setOnlyWithSample}
              sampleCount={sampleCount}
              selectedCategories={selectedCategories}
              onToggleCategory={(cat) =>
                setSelectedCategories((prev) => toggleValue(prev, cat))
              }
              categoryCounts={categoryCounts}
              selectedGenders={selectedGenders}
              onToggleGender={(gender) =>
                setSelectedGenders((prev) => toggleValue(prev, gender))
              }
              genderCounts={genderCounts}
              sortedBrands={sortedBrands}
              selectedBrands={selectedBrands}
              onToggleBrand={(brand) =>
                setSelectedBrands((prev) => toggleValue(prev, brand))
              }
              brandCounts={brandCounts}
              brandQuery={brandQuery}
              onBrandQueryChange={setBrandQuery}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={clearFilters}
            />
          </aside>

          {/* Contenido Principal: Barra superior + Chips activos + Grilla */}
          <div className="min-w-0 space-y-4">
            {/* Barra superior Desktop y contador/ordenamiento global */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative hidden flex-1 sm:max-w-sm lg:block">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nombre, marca, notas..."
                  aria-label="Buscar en el catálogo"
                  className="pl-9 pr-8"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Borrar búsqueda"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 sm:ml-auto">
                <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                  Mostrando{" "}
                  <span className="tabular-nums font-semibold text-foreground">
                    {filteredProducts.length}
                  </span>{" "}
                  {filteredProducts.length === 1 ? "fragancia" : "fragancias"}
                </p>

                <div className="w-48 sm:w-52">
                  <Select
                    value={sortBy}
                    onValueChange={(value) => setSortBy(value as SortOption)}
                  >
                    <SelectTrigger aria-label="Ordenar fragancias" className="h-9 text-xs sm:text-sm">
                      <SelectValue placeholder="Ordenar por" />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(SORT_LABELS) as SortOption[]).map((key) => (
                        <SelectItem key={key} value={key}>
                          {SORT_LABELS[key]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Chips de filtros activos */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-1.5">
                {onlyInStock && (
                  <button
                    type="button"
                    onClick={() => setOnlyInStock(false)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-primary/25 bg-[#EBF4F0] px-2.5 py-1 text-xs font-medium text-[#1D5B43]"
                  >
                    <span>Solo disponibles</span>
                    <X className="h-3 w-3" />
                  </button>
                )}

                {onlyWithSample && (
                  <button
                    type="button"
                    onClick={() => setOnlyWithSample(false)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-accent/35 bg-[#FAF3E8] px-2.5 py-1 text-xs font-medium text-[#7D5E33]"
                  >
                    <span>Con muestra para probar</span>
                    <X className="h-3 w-3" />
                  </button>
                )}

                {selectedCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setSelectedCategories((prev) => toggleValue(prev, cat))
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground"
                  >
                    <span>{CATEGORY_LABELS[cat]}</span>
                    <X className="h-3 w-3 text-muted-foreground" />
                  </button>
                ))}

                {selectedGenders.map((gender) => (
                  <button
                    key={gender}
                    type="button"
                    onClick={() =>
                      setSelectedGenders((prev) => toggleValue(prev, gender))
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground"
                  >
                    <span>{GENDER_LABELS[gender]}</span>
                    <X className="h-3 w-3 text-muted-foreground" />
                  </button>
                ))}

                {selectedBrands.map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() =>
                      setSelectedBrands((prev) => toggleValue(prev, brand))
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground"
                  >
                    <span>{brand}</span>
                    <X className="h-3 w-3 text-muted-foreground" />
                  </button>
                ))}

                {normalizedQuery && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground"
                  >
                    <span>&ldquo;{search.trim()}&rdquo;</span>
                    <X className="h-3 w-3 text-muted-foreground" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={clearFilters}
                  className="ml-1 cursor-pointer text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  Limpiar filtros
                </button>
              </div>
            )}

            {/* Grilla de productos o Estado Vacío */}
            {filteredProducts.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
                {filteredProducts.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    storeConfig={storeConfig}
                    priority={index < 4}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-accent">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-serif text-2xl font-semibold text-foreground">
                  No encontramos fragancias con esos filtros
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Probá limpiar los filtros actuales o consultanos directamente
                  por WhatsApp si buscás un perfume específico para traer por
                  encargo.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {hasActiveFilters && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={clearFilters}
                    >
                      Limpiar filtros
                    </Button>
                  )}
                  <Button asChild className="gap-2">
                    <a
                      href={whatsappGeneralUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Consultar por WhatsApp</span>
                    </a>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
