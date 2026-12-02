import { Sparkles } from "lucide-react";
import type { StoreConfig } from "@/types/domain";

interface AnnouncementBarProps {
  config: StoreConfig;
}

export function AnnouncementBar({ config }: AnnouncementBarProps) {
  if (!config.anuncio_activo || !config.anuncio_superior?.trim()) {
    return null;
  }

  return (
    <div className="bg-foreground text-background border-b border-border/20">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-center text-[11px] font-medium tracking-[0.06em] sm:text-xs">
        <Sparkles className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
        <span>{config.anuncio_superior}</span>
      </div>
    </div>
  );
}
