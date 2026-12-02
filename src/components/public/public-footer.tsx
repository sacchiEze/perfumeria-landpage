import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { InstagramIcon } from "@/components/public/instagram-icon";
import { Separator } from "@/components/ui/separator";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";
import type { StoreConfig } from "@/types/domain";

interface PublicFooterProps {
  config: StoreConfig;
}

export function PublicFooter({ config }: PublicFooterProps) {
  const whatsappUrl = buildGeneralWhatsAppUrl(config);
  const year = config.updated_at?.slice(0, 4) || "2026";

  return (
    <footer className="border-t border-border bg-surface/65">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2.5">
            <Link
              href="/"
              className="inline-block font-serif text-2xl font-semibold tracking-tight text-foreground"
            >
              {config.nombre_tienda}
            </Link>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Perfumería boutique de fragancias árabes, de diseñador y nicho 100%
              originales.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Navegación
            </p>
            <ul className="space-y-2 text-sm text-foreground/85">
              <li>
                <Link
                  href="/#catalogo"
                  className="transition-colors hover:text-primary"
                >
                  Catálogo completo
                </Link>
              </li>
              <li>
                <Link
                  href="/#como-comprar"
                  className="transition-colors hover:text-primary"
                >
                  Cómo comprar
                </Link>
              </li>
              <li>
                <Link
                  href="/#contacto"
                  className="transition-colors hover:text-primary"
                >
                  Contacto y entregas
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Canales directos
            </p>
            <div className="flex flex-col items-start gap-2.5 text-sm">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-foreground/90 transition-colors hover:text-primary"
              >
                <MessageCircle className="h-4 w-4 text-primary" />
                <span>Atención por WhatsApp</span>
              </a>
              {config.instagram_url && (
                <a
                  href={config.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-foreground/90 transition-colors hover:text-primary"
                >
                  <InstagramIcon className="h-4 w-4 text-accent" />
                  <span>{config.instagram_handle || "Instagram"}</span>
                </a>
              )}
            </div>
          </div>
        </div>

        <Separator className="my-7" />

        <div className="flex flex-col justify-between gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            © {year} {config.nombre_tienda}. Todos los derechos reservados.
          </p>
          <p>Precios expresados en pesos argentinos (ARS).</p>
        </div>
      </div>
    </footer>
  );
}
