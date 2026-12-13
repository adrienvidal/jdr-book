"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown, ChevronUp, Minus, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { combatPcs } from "@/app/actions/combat";
import { openDice } from "@/components/DiceRoller";
import { addCreatures, type Creature, type Fight, hurt, isOut, move, newFight, next, parseAttacks, type Pc, remove, syncPcs } from "@/lib/combat";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const KEY = "jdr-combat";
const POLL_MS = 5000;

type BookCreature = Creature & { id: string };

function load(pcs: Pc[]): Fight {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return syncPcs(JSON.parse(saved) as Fight, pcs);
  } catch {
    // a broken save starts a new fight
  }
  return newFight(pcs);
}

/**
 * The MJ's turn order. The fight lives in this browser only: a refresh keeps
 * it, another device does not see it. The characters' PV are read from their
 * sheets every 5 s; the creatures' PV are set here.
 */
export function CombatView({ pcs, creatures, ajout }: { pcs: Pc[]; creatures: BookCreature[]; ajout: string | null }) {
  const router = useRouter();
  const [fight, setFight] = useState<Fight | null>(null);
  const [pick, setPick] = useState(creatures[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const handled = useRef(false);

  // localStorage only exists in the browser: the fight is read after mounting
  useEffect(() => {
    let f = load(pcs);
    const c = ajout && creatures.find((x) => x.id === ajout);
    if (c && !handled.current) {
      handled.current = true;
      f = addCreatures(f, c, 1);
      toast.success(`${c.name} rejoint le combat`);
      router.replace("/mj/combat");
    }
    setFight(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (fight) localStorage.setItem(KEY, JSON.stringify(fight));
  }, [fight]);

  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const fresh = await combatPcs();
        setFight((f) => f && syncPcs(f, fresh));
      } catch {
        // offline for a moment: the next read catches up
      }
    }, POLL_MS);
    return () => clearInterval(t);
  }, []);

  if (!fight) return null;
  const update = (fn: (f: Fight) => Fight) => setFight((f) => f && fn(f));
  const current = fight.list[fight.turn];
  const chosen = creatures.find((c) => c.id === pick);

  function endFight() {
    const before = fight!;
    setFight(newFight(before.list.filter((c) => c.pc).map((c) => ({ id: c.id, name: c.name, pv: c.pv, pvMax: c.max }))));
    toast("Combat terminé.", { action: { label: "Annuler", onClick: () => setFight(before) }, duration: 6000 });
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-cairn text-4xl leading-none sm:text-5xl">Combat</h1>
          <p className="mt-2 text-muted-foreground" aria-live="polite">
            Round {fight.round}
            {current && (
              <>
                {" · au tour de "}
                <strong className="font-semibold break-words text-foreground">{current.name}</strong>
              </>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={endFight}>
            Fin du combat
          </Button>
          <Button type="button" onClick={() => update(next)}>
            Tour suivant →
          </Button>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-[1fr_17rem]">
        <ol className="divide-y divide-line/60 rounded-xl border border-line bg-card">
          {fight.list.map((c, i) => {
            const out = isOut(c);
            return (
              <li
                key={c.id}
                aria-current={i === fight.turn ? "step" : undefined}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5",
                  i === fight.turn && "bg-primary/10 shadow-[inset_4px_0_0_var(--primary)]",
                  out && "opacity-55",
                )}
              >
                <span className="flex flex-col">
                  <button type="button" onClick={() => update((f) => move(f, c.id, -1))} disabled={i === 0} aria-label={`Monter ${c.name}`} className="grid h-5 w-7 place-items-center rounded text-muted-foreground hover:bg-accent disabled:opacity-30">
                    <ChevronUp className="size-4" />
                  </button>
                  <button type="button" onClick={() => update((f) => move(f, c.id, 1))} disabled={i === fight.list.length - 1} aria-label={`Descendre ${c.name}`} className="grid h-5 w-7 place-items-center rounded text-muted-foreground hover:bg-accent disabled:opacity-30">
                    <ChevronDown className="size-4" />
                  </button>
                </span>
                <span className="w-5 text-right text-sm tabular-nums text-muted-foreground">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span title={c.name} className={cn("block truncate font-medium", out && "line-through")}>
                    {c.name}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                    {c.pc ? "PJ" : out ? "Hors combat" : null}
                    {!c.pc &&
                      parseAttacks(c.attaques).map((a) =>
                        a.die ? (
                          <button key={a.label} type="button" onClick={() => openDice(a.die!)} title={`Lancer le d${a.die}`} className="rounded-full border border-input px-2 py-0.5 text-foreground hover:bg-accent">
                            {a.label}
                          </button>
                        ) : (
                          <span key={a.label}>{a.label}</span>
                        ),
                      )}
                  </span>
                </span>
                {c.pc ? (
                  <span className="text-sm tabular-nums">
                    PV {c.pv}
                    <span className="text-muted-foreground">/{c.max ?? "?"} (fiche)</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <span className="text-xs uppercase tracking-wide text-muted-foreground">PV</span>
                    <button type="button" onClick={() => update((f) => hurt(f, c.id, -1))} disabled={out} aria-label={`Retirer un PV à ${c.name}`} className="grid size-9 place-items-center rounded-lg border border-input hover:bg-accent disabled:opacity-40">
                      <Minus className="size-4" />
                    </button>
                    <span className="w-12 text-center tabular-nums">
                      {c.pv}/{c.max}
                    </span>
                    <button type="button" onClick={() => update((f) => hurt(f, c.id, 1))} aria-label={`Rendre un PV à ${c.name}`} className="grid size-9 place-items-center rounded-lg border border-input hover:bg-accent">
                      <Plus className="size-4" />
                    </button>
                    <button type="button" onClick={() => update((f) => remove(f, c.id))} aria-label={`Retirer ${c.name} du combat`} title="Retirer du combat" className="ml-1 grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent">
                      <X className="size-4" />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        <aside className="space-y-3 self-start rounded-xl border border-line bg-card p-4">
          <h2 className="font-cairn text-xl leading-none">Ajouter des créatures</h2>
          {creatures.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Le bestiaire est vide. Écris une créature dans le{" "}
              <Link href="/mj/livre" className="text-primary underline">
                livre du MJ
              </Link>
              , onglet Créatures.
            </p>
          ) : (
            <>
              <label htmlFor="cb-crea" className="block text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">
                Du bestiaire
              </label>
              <Select value={pick} onValueChange={setPick}>
                <SelectTrigger id="cb-crea" className="h-11 w-full min-w-0 text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-w-80">
                  {creatures.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                      {c.pv != null ? ` · ${c.pv} PV` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center justify-between">
                <span className="text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">Combien</span>
                <span className="flex items-center gap-2">
                  <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Un de moins" className="grid size-9 place-items-center rounded-lg border border-input hover:bg-accent">
                    <Minus className="size-4" />
                  </button>
                  <span className="w-6 text-center tabular-nums">{qty}</span>
                  <button type="button" onClick={() => setQty(Math.min(12, qty + 1))} aria-label="Un de plus" className="grid size-9 place-items-center rounded-lg border border-input hover:bg-accent">
                    <Plus className="size-4" />
                  </button>
                </span>
              </div>
              <Button type="button" className="w-full" disabled={!chosen} onClick={() => chosen && update((f) => addCreatures(f, chosen, qty))}>
                <span className="truncate">
                  Ajouter {qty} × {chosen?.name}
                </span>
              </Button>
            </>
          )}
          <p className="text-sm text-muted-foreground">
            Elles arrivent en fin de liste, numérotées. Les PJ sont en tête, comme le veut Cairn. ▲▼ pour changer l&apos;ordre. Un clic sur une attaque ouvre le dé déjà choisi.
          </p>
        </aside>
      </div>
    </>
  );
}
