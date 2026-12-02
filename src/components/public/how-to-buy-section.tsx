import { CreditCard, MapPin } from "lucide-react";
import type { StoreConfig } from "@/types/domain";

interface HowToBuySectionProps {
  config: StoreConfig;
}

export function HowToBuySection({ config }: HowToBuySectionProps) {
  return (
    <section
      id="como-comprar"
      className="scroll-mt-20 border-t border-border/70 bg-surface/50 py-12 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-xl space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
            Experiencia de compra
          </p>
          <h2 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Cómo comprar
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Simple, transparente y con asesoramiento directo.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {config.como_comprar_items.map((item, idx) => (
            <div
              key={`${item.titulo}-${idx}`}
              className="flex flex-col justify-between rounded-xl border border-border/75 bg-card p-5 sm:p-6"
            >
              <div className="space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface font-serif text-sm font-semibold text-accent">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <h3 className="font-serif text-xl font-semibold text-foreground">
                  {item.titulo}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {item.descripcion}
                </p>
              </div>
            </div>
          ))}
        </div>

        {(config.medios_pago_texto || config.zona_entrega_texto) && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {config.medios_pago_texto && (
              <div className="flex items-start gap-3.5 rounded-xl border border-border/70 bg-card/85 p-4 sm:p-5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-primary">
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    Medios de pago
                  </p>
                  <p className="text-sm leading-relaxed text-foreground">
                    {config.medios_pago_texto}
                  </p>
                </div>
              </div>
            )}

            {config.zona_entrega_texto && (
              <div className="flex items-start gap-3.5 rounded-xl border border-border/70 bg-card/85 p-4 sm:p-5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-accent">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    Entregas y envíos
                  </p>
                  <p className="text-sm leading-relaxed text-foreground">
                    {config.zona_entrega_texto}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
