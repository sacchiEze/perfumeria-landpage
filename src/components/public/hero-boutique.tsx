import { ArrowDown, FlaskConical, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";
import type { StoreConfig } from "@/types/domain";

interface HeroBoutiqueProps {
  config: StoreConfig;
}

export function HeroBoutique({ config }: HeroBoutiqueProps) {
  const whatsappUrl = buildGeneralWhatsAppUrl(config);

  return (
    <section className="relative overflow-hidden border-b border-border/65 bg-gradient-to-b from-surface/85 via-background to-background">
      {/* Detalle sutil editorial de fondo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-accent/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:py-14">
        <div className="max-w-2xl space-y-4 sm:space-y-5">
          {config.hero_badge && (
            <Badge
              variant="gold"
              className="gap-1.5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>{config.hero_badge}</span>
            </Badge>
          )}

          <h1 className="font-serif text-[2.15rem] font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem]">
            {config.hero_titulo}
          </h1>

          {config.hero_subtitulo && (
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {config.hero_subtitulo}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg" className="gap-2">
              <a href="#catalogo">
                <span>{config.hero_cta_texto || "Explorar catálogo"}</span>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
            </Button>

            <Button asChild variant="outline" size="lg" className="gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Consultar por WhatsApp</span>
              </a>
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              100% Originales
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Entrega inmediata y por encargo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FlaskConical className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Muestras para probar personalmente
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
