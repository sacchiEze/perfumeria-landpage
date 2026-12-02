import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { InstagramIcon } from "@/components/public/instagram-icon";
import { Button } from "@/components/ui/button";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";
import type { StoreConfig } from "@/types/domain";

interface PublicHeaderProps {
  config: StoreConfig;
}

export function PublicHeader({ config }: PublicHeaderProps) {
  const whatsappUrl = buildGeneralWhatsAppUrl(config);

  return (
    <header className="sticky top-0 z-40 border-b border-border/75 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-serif text-xl font-semibold tracking-tight text-foreground transition-colors hover:text-primary sm:text-2xl"
        >
          <span>{config.nombre_tienda}</span>
        </Link>

        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex"
        >
          <Link
            href="/#catalogo"
            className="transition-colors hover:text-foreground"
          >
            Catálogo
          </Link>
          <Link
            href="/#como-comprar"
            className="transition-colors hover:text-foreground"
          >
            Cómo comprar
          </Link>
          <Link
            href="/#contacto"
            className="transition-colors hover:text-foreground"
          >
            Contacto
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {config.instagram_url && (
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="h-9 w-9 text-muted-foreground hover:text-foreground"
            >
              <a
                href={config.instagram_url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram ${config.instagram_handle ?? config.nombre_tienda}`}
              >
                <InstagramIcon className="h-4 w-4" />
              </a>
            </Button>
          )}

          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Consultar por WhatsApp"
            >
              <MessageCircle className="h-3.5 w-3.5 text-primary" />
              <span>WhatsApp</span>
            </a>
          </Button>
        </div>
      </div>
    </header>
  );
}
