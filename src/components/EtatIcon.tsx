import { cn } from "@/lib/utils";

export const ETAT_LABEL: Record<string, string> = { endommagee: "Endommagée", cassee: "Cassée" };

/** Crack for a damaged item, broken blade for a broken one. Shapes differ, not only colours. */
export function EtatGlyph({ etat, className }: { etat: string; className?: string }) {
  if (etat !== "endommagee" && etat !== "cassee") return null;
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-4 shrink-0", className)}>
      {etat === "endommagee" ? (
        <path d="M14 2 9.5 9.5l5 3L10 22" />
      ) : (
        <>
          <path d="M3 21l6-6M7 13l4 4" />
          <path d="M14 10l7-7" />
          <path d="M12.5 6.5 14 4M17.5 11.5 20 10" />
        </>
      )}
    </svg>
  );
}

const TONE: Record<string, string> = {
  endommagee: "bg-[#b07a1e]/20 text-[#7a5410]",
  cassee: "bg-primary text-primary-foreground",
};

/** Round icon alone: for tight rows (inventory line on a phone). */
export function EtatDot({ etat }: { etat: string }) {
  if (!ETAT_LABEL[etat]) return null;
  return (
    <span role="img" aria-label={ETAT_LABEL[etat]} title={ETAT_LABEL[etat]} className={cn("flex size-6 shrink-0 items-center justify-center rounded-full", TONE[etat])}>
      <EtatGlyph etat={etat} className="size-3.5" />
    </span>
  );
}

/** Icon and word: where there is room (MJ page). */
export function EtatBadge({ etat }: { etat: string }) {
  if (!ETAT_LABEL[etat]) return null;
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 rounded-full pr-2 pl-1.5 text-xs font-semibold", TONE[etat])}>
      <EtatGlyph etat={etat} className="size-3" />
      {ETAT_LABEL[etat]}
    </span>
  );
}
