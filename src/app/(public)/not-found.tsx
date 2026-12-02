import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PublicNotFound() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-accent">
        <Sparkles className="h-5 w-5" aria-hidden="true" />
      </div>

      <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
        404 · Fragancia no encontrada
      </p>

      <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        No encontramos esa fragancia
      </h1>

      <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
        Es posible que el perfume ya no esté publicado o que el enlace haya
        cambiado. Podés explorar el catálogo completo para descubrir nuestras
        fragancias disponibles.
      </p>

      <Button asChild size="lg" className="mt-7 gap-2">
        <Link href="/#catalogo">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Volver al catálogo</span>
        </Link>
      </Button>
    </section>
  );
}
