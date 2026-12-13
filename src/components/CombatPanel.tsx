"use client";
import { useState } from "react";
import { GripVertical, Minus, Plus, X } from "lucide-react";
import { toast } from "sonner";
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { openDice } from "@/components/DiceRoller";
import { type BookCreature, useMjPanel } from "@/components/MjPanel";
import { addCreatures, baseName, type Combatant, type Fight, hurt, isOut, moveTo, newFight, next, parseAttacks, remove } from "@/lib/combat";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const smallLabel = "text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground";

/**
 * The MJ's turn order, in the side panel. The fight lives in this browser only;
 * the characters' PV are read from their sheets, the creatures' PV are set here.
 */
export function CombatPanel({ creatures }: { creatures: BookCreature[] }) {
  const { fight, setFight, openEntry, setTab } = useMjPanel();
  const [pick, setPick] = useState(creatures[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  // A few pixels before a drag starts: a click on a button of the row stays a click
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (!fight) return null;
  const f = fight;
  const current = f.list[f.turn];
  const chosen = creatures.find((c) => c.id === pick);

  function endFight() {
    const before = f;
    setFight(() => newFight(before.list.filter((c) => c.pc).map((c) => ({ id: c.id, name: c.name, pv: c.pv, pvMax: c.max }))));
    toast("Combat terminé.", { action: { label: "Annuler", onClick: () => setFight(() => before) }, duration: 6000 });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const to = f.list.findIndex((c) => c.id === over.id);
    setFight((x) => moveTo(x, String(active.id), to));
  }

  // A fight saved before the link existed finds the creature by its name
  function entryOf(c: Combatant) {
    return c.entryId ?? creatures.find((x) => x.name.trim() === baseName(c.name))?.id;
  }

  return (
    <div className="space-y-4">
      <div>
        <p className={smallLabel}>Round {f.round}</p>
        <p className="mt-0.5 text-lg" aria-live="polite">
          {current && (
            <>
              Au tour de <strong className="font-semibold break-words text-primary">{current.name}</strong>
            </>
          )}
        </p>
      </div>
      <div className="flex gap-2">
        <Button type="button" className="h-12 flex-1 text-base" onClick={() => setFight(next)}>
          Tour suivant →
        </Button>
        <Button type="button" variant="outline" className="h-12" onClick={endFight}>
          Fin du combat
        </Button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={f.list.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <ol className="divide-y divide-line/60 overflow-hidden rounded-xl border border-line bg-card">
            {f.list.map((c, i) => (
              <Row
                key={c.id}
                c={c}
                current={i === f.turn}
                onHurt={(d) => setFight((x) => hurt(x, c.id, d))}
                onRemove={() => setFight((x) => remove(x, c.id))}
                onOpen={() => {
                  const id = entryOf(c);
                  if (id) openEntry(id);
                }}
                canOpen={!!entryOf(c)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>

      <section className="space-y-2 border-t border-line/70 pt-4">
        <h2 className={smallLabel}>Ajouter du bestiaire</h2>
        {creatures.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Le bestiaire est vide. Écris une créature dans le{" "}
            <button type="button" onClick={() => setTab("livre")} className="text-primary underline">
              livre du MJ
            </button>
            , onglet Créatures.
          </p>
        ) : (
          <>
            <Select value={pick} onValueChange={setPick}>
              <SelectTrigger aria-label="Créature du bestiaire" className="h-11 w-full min-w-0 text-base">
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
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5">
                <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Un de moins" className="grid size-11 place-items-center rounded-lg border border-input hover:bg-accent">
                  <Minus className="size-4" />
                </button>
                <span className="w-6 text-center tabular-nums" aria-label={`${qty} à ajouter`}>
                  {qty}
                </span>
                <button type="button" onClick={() => setQty(Math.min(12, qty + 1))} aria-label="Un de plus" className="grid size-11 place-items-center rounded-lg border border-input hover:bg-accent">
                  <Plus className="size-4" />
                </button>
              </span>
              <Button type="button" className="h-11 min-w-0 flex-1" disabled={!chosen} onClick={() => chosen && setFight((x) => addCreatures(x, chosen, qty))}>
                <span className="truncate">
                  Ajouter {qty} × {chosen?.name}
                </span>
              </Button>
            </div>
          </>
        )}
        <p className="text-sm text-muted-foreground">
          Les PJ sont en tête, comme le veut Cairn. La poignée change l&apos;ordre. Un clic sur une attaque ouvre le dé déjà choisi ; sur le nom d&apos;une créature, sa fiche.
        </p>
      </section>
    </div>
  );
}

function Row({
  c,
  current,
  onHurt,
  onRemove,
  onOpen,
  canOpen,
}: {
  c: Combatant;
  current: boolean;
  onHurt: (d: number) => void;
  onRemove: () => void;
  onOpen: () => void;
  canOpen: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: c.id });
  const out = isOut(c);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      aria-current={current ? "step" : undefined}
      className={cn(
        "relative flex items-center gap-2 bg-card py-1.5 pr-2.5 pl-1",
        current && "bg-[color-mix(in_oklab,var(--primary)_10%,var(--card))] shadow-[inset_4px_0_0_var(--primary)]",
        isDragging && "z-10 shadow-lg ring-1 ring-primary/40",
      )}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Déplacer ${c.name}`}
        title="Glisser pour changer l'ordre"
        className="grid h-11 w-7 shrink-0 cursor-grab touch-none place-items-center rounded text-muted-foreground hover:bg-accent active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </button>
      <span className={cn("min-w-0 flex-1", out && "opacity-55")}>
        {c.pc || !canOpen ? (
          <span title={c.name} className={cn("block truncate font-medium", out && "line-through")}>
            {c.name}
          </span>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            title="Voir la fiche dans le Livre"
            className={cn("block max-w-full truncate text-left font-medium underline decoration-line underline-offset-3 hover:decoration-primary", out && "line-through")}
          >
            {c.name}
          </button>
        )}
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          {c.pc ? "PJ" : out ? "Hors combat" : null}
          {!c.pc &&
            parseAttacks(c.attaques).map((a) =>
              a.die ? (
                <button key={a.label} type="button" onClick={() => openDice(a.die!)} title={`Lancer le d${a.die}`} className="max-w-full truncate rounded-full border border-input px-2 py-0.5 text-foreground hover:bg-accent">
                  {a.label}
                </button>
              ) : (
                <span key={a.label}>{a.label}</span>
              ),
            )}
        </span>
      </span>
      {c.pc ? (
        <span className="shrink-0 text-sm tabular-nums">
          PV {c.pv}
          <span className="text-muted-foreground">/{c.max ?? "?"}</span>
        </span>
      ) : (
        <span className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => onHurt(-1)} disabled={out} aria-label={`Retirer un PV à ${c.name}`} className="grid size-9 place-items-center rounded-lg border border-input hover:bg-accent disabled:opacity-40">
            <Minus className="size-4" />
          </button>
          <span className="w-11 text-center tabular-nums">
            {c.pv}/{c.max}
          </span>
          <button type="button" onClick={() => onHurt(1)} aria-label={`Rendre un PV à ${c.name}`} className="grid size-9 place-items-center rounded-lg border border-input hover:bg-accent">
            <Plus className="size-4" />
          </button>
          <button type="button" onClick={onRemove} aria-label={`Retirer ${c.name} du combat`} title="Retirer du combat" className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent">
            <X className="size-4" />
          </button>
        </span>
      )}
    </li>
  );
}
