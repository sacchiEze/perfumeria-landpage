import { MapPin, MessageCircle } from "lucide-react";
import { InstagramIcon } from "@/components/public/instagram-icon";
import { Button } from "@/components/ui/button";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";
import type { StoreConfig } from "@/types/domain";

interface ContactSectionProps {
  config: StoreConfig;
}

export function ContactSection({ config }: ContactSectionProps) {
  const whatsappUrl = buildGeneralWhatsAppUrl(config);

  return (
    <section
      id="contacto"
      className="scroll-mt-20 border-t border-border/70 bg-background py-12 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-10 lg:p-12">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                Asesoramiento personalizado
              </p>
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                ¿Buscás una fragancia en particular?
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Escribinos directo por WhatsApp para consultar disponibilidad,
                pedir recomendaciones según tus notas favoritas o encargar un
                perfume que no veas en el catálogo.
              </p>

              {config.zona_entrega_texto && (
                <p className="inline-flex items-center gap-2 pt-1 text-xs text-muted-foreground sm:text-sm">
                  <MapPin className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{config.zona_entrega_texto}</span>
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
              <Button asChild size="lg" className="gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Escribir por WhatsApp</span>
                </a>
              </Button>

              {config.instagram_url && (
                <Button asChild variant="outline" size="lg" className="gap-2">
                  <a
                    href={config.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <InstagramIcon className="h-4 w-4 text-accent" aria-hidden="true" />
                    <span>{config.instagram_handle || "Instagram"}</span>
                  </a>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
