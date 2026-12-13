"use client";
import { Minus, Plus, X } from "lucide-react";
import type { Item } from "@prisma/client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { addItem, deleteItem, updateItem } from "@/app/actions/characters";
import { totalPotions } from "@/lib/inventory";
import { NO_AUTOFILL } from "@/lib/no-autofill";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * L'encart des potions. Une potion ne prend aucune ligne d'inventaire, mais on
 * veut savoir combien il en reste — le joueur pendant l'échange, le MJ sur sa
 * page. Elle vit donc à part des petits objets, avec sa quantité.
 */
export function PotionsCard({
  characterId,
  potions,
  readOnly = false,
}: {
  characterId: string;
  potions: Item[];
  /** Fiche d'un autre : le nom et la quantité, sans ± ni ajout. */
  readOnly?: boolean;
}) {
  // Quantités en état local : les ± se touchent par rafales, l'écriture part
  // après 400 ms de silence avec la valeur d'arrivée, comme pour les stats.
  const [qty, setQty] = useState<Record<string, number>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const valueOf = (p: Item) => qty[p.id] ?? p.uses ?? 0;

  function change(p: Item, n: number) {
    const v = Math.max(0, n);
    setQty((q) => ({ ...q, [p.id]: v }));
    clearTimeout(timers.current[p.id]);
    timers.current[p.id] = setTimeout(() => {
      updateItem(p.id, { uses: v }).then(
        () => toast.success("Enregistré", { id: "cairn-save", duration: 1400 }),
        () => toast.error("Échec de l'enregistrement", { id: "cairn-save" }),
      );
    }, 400);
  }

  async function onAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get("potionName") ?? "").trim();
    if (!name) return;
    await addItem(characterId, { name, kind: "potion", slots: 0, uses: 1 });
    form.reset();
  }

  // La colonne de la croix n'existe que si une potion est vide : à 320 px, ses
  // 40 px réservés pour rien laissaient 63 px au nom, « Potion de soin » coupé.
  const uneVide = potions.some((p) => valueOf(p) === 0);
  const total = totalPotions(potions.map((p) => ({ kind: "potion", uses: valueOf(p) })));

  return (
    <section aria-labelledby="potions-h" className="rounded-lg border border-line bg-card/60 p-3 sm:p-4">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="potions-h" className="font-cairn text-xl">
          Potions
        </h2>
        <span className="text-sm tabular-nums text-muted-foreground">
          {total} au total · aucune ligne prise
        </span>
      </div>

      {potions.length === 0 ? (
        <p className="py-1 text-sm text-muted-foreground">
          {readOnly ? "Aucune potion." : "Aucune potion. Ajoute-les ici pour que le MJ les voie."}
        </p>
      ) : readOnly ? (
        <ul className="divide-y divide-line/60">
          {potions.map((p) => {
            const v = valueOf(p);
            return (
              <li key={p.id} className="flex min-h-11 items-center gap-1.5 py-1.5">
                <span className={cn("min-w-0 flex-1 break-words leading-tight", v === 0 && "text-muted-foreground")}>
                  {p.name || "Sans nom"}
                </span>
                <span className={cn("w-8 text-center text-lg font-semibold tabular-nums", v === 0 && "text-muted-foreground")}>
                  {v}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="divide-y divide-line/60">
          {potions.map((p) => {
            const v = valueOf(p);
            const nom = p.name || "potion";
            return (
              <li key={p.id} className="flex items-center gap-1.5 py-1.5">
                {/* Le nom passe sur deux lignes plutôt que d'être coupé : une
                    rangée de potion peut grandir, rien n'est aligné sur elle. */}
                <span className={cn("min-w-0 flex-1 break-words leading-tight", v === 0 && "text-muted-foreground")}>
                  {p.name || "Sans nom"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  onClick={() => change(p, v - 1)}
                  disabled={v <= 0}
                  aria-label={`${nom} : une de moins`}
                >
                  <Minus />
                </Button>
                <span
                  className={cn("w-8 text-center text-lg font-semibold tabular-nums", v === 0 && "text-muted-foreground")}
                  aria-live="polite"
                >
                  {v}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  onClick={() => change(p, v + 1)}
                  aria-label={`${nom} : une de plus`}
                >
                  <Plus />
                </Button>
                {/* La croix n'apparaît qu'à 0 : collée au « + », elle se
                    toucherait par erreur au milieu d'une rafale. On vide la
                    fiole, puis on la retire. */}
                {v === 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="size-10 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => deleteItem(p.id)}
                    aria-label={`Retirer ${nom}`}
                  >
                    <X />
                  </Button>
                ) : (
                  uneVide && <span className="size-10 shrink-0" aria-hidden />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!readOnly && (
      <form onSubmit={onAdd} className="mt-2 flex gap-2 border-t border-line/70 pt-3">
        <Input
          {...NO_AUTOFILL}
          name="potionName"
          placeholder="Nouvelle potion"
          aria-label="Nom de la nouvelle potion"
          className="h-11 min-w-0 flex-1"
        />
        <Button type="submit" size="lg" className="h-11 shrink-0">
          <Plus /> Ajouter
        </Button>
      </form>
      )}
    </section>
  );
}
