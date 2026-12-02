"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Sparkles, X } from "lucide-react";
import { AdminProductRow } from "@/components/admin/admin-product-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { AdminProduct } from "@/types/domain";

type FilterKey = "todos" | "en_stock" | "a_pedido" | "sin_stock" | "ocultos";

interface AdminProductListProps {
  initialProducts: AdminProduct[];
}

export function AdminProductList({ initialProducts }: AdminProductListProps) {
  const [products, setProducts] = useState<AdminProduct[]>(initialProducts);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("todos");

  const counts = useMemo(() => {
    let enStock = 0;
    let aPedido = 0;
    let sinStock = 0;
    let ocultos = 0;

    for (const p of products) {
      if (!p.publicado) ocultos += 1;
      if (p.estado_disponibilidad === "en_stock") enStock += 1;
      else if (p.estado_disponibilidad === "a_pedido") aPedido += 1;
      else sinStock += 1;
    }

    return {
      todos: products.length,
      en_stock: enStock,
      a_pedido: aPedido,
      sin_stock: sinStock,
      ocultos,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();

    return products.filter((p) => {
      if (filter === "en_stock" && p.estado_disponibilidad !== "en_stock") return false;
      if (filter === "a_pedido" && p.estado_disponibilidad !== "a_pedido") return false;
      if (filter === "sin_stock" && p.estado_disponibilidad !== "sin_stock") return false;
      if (filter === "ocultos" && p.publicado) return false;

      if (!q) return true;

      const haystack = `${p.marca} ${p.nombre} ${p.concentracion ?? ""} ${p.slug}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [products, query, filter]);

  function handleProductUpdated(updated: AdminProduct) {
    setProducts((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  const filterOptions: { key: FilterKey; label: string; count: number }[] = [
    { key: "todos", label: "Todos", count: counts.todos },
    { key: "en_stock", label: "En stock", count: counts.en_stock },
    { key: "a_pedido", label: "A pedido", count: counts.a_pedido },
    { key: "sin_stock", label: "Sin stock", count: counts.sin_stock },
    { key: "ocultos", label: "Ocultos", count: counts.ocultos },
  ];

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
            Catálogo de perfumes
          </h1>
          <p className="text-sm text-muted-foreground">
            Editá stock, precios en ARS y visibilidad en un toque desde el celular.
          </p>
        </div>

        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link href="/admin/perfumes/nuevo">
            <Plus className="h-4 w-4" />
            Nuevo perfume
          </Link>
        </Button>
      </div>

      {/* Buscador + filtros rápidos */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por marca, nombre o concentración..."
            className="h-11 pl-10 pr-10"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {filterOptions.map((opt) => {
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFilter(opt.key)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-surface hover:text-foreground",
                )}
              >
                <span>{opt.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.2 text-[11px] tabular-nums",
                    active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-surface text-foreground",
                  )}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Listado */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center space-y-3">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-muted-foreground">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              {products.length === 0
                ? "Todavía no cargaste perfumes"
                : "No hay perfumes que coincidan con este filtro"}
            </p>
            <p className="text-sm text-muted-foreground">
              {products.length === 0
                ? "Creá el primer perfume del catálogo con sus fotos optimizadas."
                : "Probá limpiando el buscador o cambiando el filtro seleccionado."}
            </p>
          </div>
          {products.length === 0 ? (
            <Button asChild>
              <Link href="/admin/perfumes/nuevo">
                <Plus className="h-4 w-4" />
                Agregar primer perfume
              </Link>
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setFilter("todos");
              }}
            >
              Ver todos ({products.length})
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredProducts.map((product) => (
            <AdminProductRow
              key={product.id}
              product={product}
              onUpdated={handleProductUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
