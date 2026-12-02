"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, LogOut, Package, Plus, Settings, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AdminNavProps {
  email: string | null;
}

export function AdminNav({ email }: AdminNavProps) {
  const pathname = usePathname();

  const isProductsActive =
    pathname === "/admin" ||
    (pathname.startsWith("/admin/perfumes/") && pathname !== "/admin/perfumes/nuevo");
  const isNewActive = pathname === "/admin/perfumes/nuevo";
  const isConfigActive = pathname.startsWith("/admin/configuracion");

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin"
              className="flex items-center gap-2 font-serif text-xl font-semibold tracking-tight text-foreground"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="truncate">Maison Admin</span>
            </Link>
            {email && (
              <span className="hidden md:inline-block truncate max-w-[200px] rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground border border-border/60">
                {email}
              </span>
            )}
          </div>

          <nav className="hidden sm:flex items-center gap-1">
            <Link
              href="/admin"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                isProductsActive
                  ? "bg-surface text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-surface/60",
              )}
            >
              <Package className="h-4 w-4" />
              Perfumes
            </Link>

            <Link
              href="/admin/perfumes/nuevo"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                isNewActive
                  ? "bg-primary text-primary-foreground"
                  : "text-primary hover:bg-primary/10",
              )}
            >
              <Plus className="h-4 w-4" />
              Nuevo
            </Link>

            <Link
              href="/admin/configuracion"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                isConfigActive
                  ? "bg-surface text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-surface/60",
              )}
            >
              <Settings className="h-4 w-4" />
              Tienda
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/" target="_blank" rel="noopener noreferrer">
                Ver sitio
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </Button>

            <form action="/auth/signout" method="post">
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                <span>Salir</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      {/* Navegación inferior táctil exclusiva móvil */}
      <nav
        aria-label="Navegación móvil de administración"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-card/95 backdrop-blur sm:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <Link
          href="/admin"
          className={cn(
            "flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
            isProductsActive ? "text-primary" : "text-muted-foreground",
          )}
        >
          <Package className="h-5 w-5" />
          <span>Perfumes</span>
        </Link>

        <Link
          href="/admin/perfumes/nuevo"
          className={cn(
            "flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
            isNewActive ? "text-primary" : "text-muted-foreground",
          )}
        >
          <Plus className="h-5 w-5" />
          <span>+ Nuevo</span>
        </Link>

        <Link
          href="/admin/configuracion"
          className={cn(
            "flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
            isConfigActive ? "text-primary" : "text-muted-foreground",
          )}
        >
          <Settings className="h-5 w-5" />
          <span>Tienda</span>
        </Link>

        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground"
        >
          <ExternalLink className="h-5 w-5" />
          <span>Ver sitio</span>
        </Link>
      </nav>
    </>
  );
}
