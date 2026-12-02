import { Flame, Heart, Wind } from "lucide-react";
import type { OlfactoryNotes } from "@/types/domain";

interface OlfactoryNotesSectionProps {
  notes: OlfactoryNotes;
}

const PYRAMID_TIERS = [
  {
    key: "salida" as const,
    label: "Notas de Salida",
    subtitle: "Primer impacto",
    Icon: Wind,
  },
  {
    key: "corazon" as const,
    label: "Notas de Corazón",
    subtitle: "Carácter central",
    Icon: Heart,
  },
  {
    key: "fondo" as const,
    label: "Notas de Fondo",
    subtitle: "Estela y fijación",
    Icon: Flame,
  },
];

export function OlfactoryNotesSection({ notes }: OlfactoryNotesSectionProps) {
  const hasAnyNotes =
    notes.salida.length > 0 ||
    notes.corazon.length > 0 ||
    notes.fondo.length > 0;

  if (!hasAnyNotes) {
    return null;
  }

  return (
    <div className="space-y-3 rounded-2xl border border-border/75 bg-card p-5">
      <div className="space-y-0.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
          Pirámide olfativa
        </p>
        <h2 className="font-serif text-xl font-semibold text-foreground">
          Composición aromática
        </h2>
      </div>

      <div className="divide-y divide-border/60">
        {PYRAMID_TIERS.map(({ key, label, subtitle, Icon }) => {
          const tierNotes = notes[key];
          if (tierNotes.length === 0) return null;

          return (
            <div key={key} className="py-3.5 first:pt-2 last:pb-0">
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface text-accent">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
                  {label}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  · {subtitle}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 pl-8">
                {tierNotes.map((note) => (
                  <span
                    key={note}
                    className="inline-flex items-center rounded-full border border-border/75 bg-surface/80 px-2.5 py-1 text-xs font-medium text-foreground/90"
                  >
                    {note}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
