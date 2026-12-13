"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowLeft, ChevronDown, Plus } from "lucide-react";
import { Tabs } from "radix-ui";
import { toast } from "sonner";
import { createBookEntry, deleteBookEntry, giveBookEntry, updateBookEntry, type BookInput } from "@/app/actions/book";
import { useMjPanel } from "@/components/MjPanel";
import { BOOK_CATEGORIES, CATEGORY_LABEL, type BookCategory } from "@/lib/book";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type Entry = {
  id: string;
  category: string;
  name: string;
  description: string;
  pv: number | null;
  armure: number | null;
  force: number | null;
  dex: number | null;
  vol: number | null;
  attaques: string;
  critique: string;
};

const SINGULAR: Record<BookCategory, string> = { potion: "Potion", sort: "Sort", objet: "Objet", creature: "Créature" };
const GIVE_NOTE: Partial<Record<BookCategory, string>> = {
  potion: "Donner l'ajoute dans l'encart Potions du PJ, avec cette description.",
  sort: "Donner ajoute un grimoire dans l'inventaire du PJ (1 ligne).",
  objet: "Donner l'ajoute dans l'inventaire du PJ (1 ligne, réglable ensuite).",
};
const NAME_PH: Record<BookCategory, string> = {
  potion: "Potion de soin",
  sort: "Boule de feu",
  objet: "Corde de 15 m",
  creature: "Loup des cendres",
};
const STATS = [
  ["pv", "PV"],
  ["armure", "Armure"],
  ["force", "FOR"],
  ["dex", "DEX"],
  ["vol", "VOL"],
] as const;

const lineClass = "flex flex-col gap-1.5";
const smallLabel = "text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground";

/** One line of hint under the name in the list: stats for a creature, the start of the text otherwise. */
function hint(e: Entry) {
  if (e.category === "creature") return [e.pv != null && `${e.pv} PV`, e.armure != null && `Armure ${e.armure}`].filter(Boolean).join(" · ");
  return e.description.split("\n")[0];
}

type View = { kind: "list"; back?: boolean } | { kind: "entry"; id: string; from: "livre" | "combat" } | { kind: "form"; id: "new" | string };

/** The MJ's book in the side panel: one column, the list then an entry or the form in its place. */
export function BookPanel({ entries, characters }: { entries: Entry[]; characters: { id: string; name: string }[] }) {
  const { entryRequest, clearEntryRequest, addToFight, setTab } = useMjPanel();
  const [tab, setCat] = useState<BookCategory>("potion");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>({ kind: "list" });
  const [pending, start] = useTransition();

  // A creature clicked in the combat: its entry, with a way back to the combat
  useEffect(() => {
    if (!entryRequest) return;
    const e = entries.find((x) => x.id === entryRequest);
    if (e) {
      setCat(e.category as BookCategory);
      setView({ kind: "entry", id: e.id, from: "combat" });
    }
    clearEntryRequest();
  }, [entryRequest, entries, clearEntryRequest]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(
      (e) => e.category === tab && (!q || e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q)),
    );
  }, [entries, tab, query]);

  const cur = view.kind === "entry" ? entries.find((e) => e.id === view.id) ?? null : null;
  const editEntry = view.kind === "form" && view.id !== "new" ? entries.find((e) => e.id === view.id) : undefined;

  function pickTab(c: BookCategory) {
    setCat(c);
    setView({ kind: "list" });
  }

  function back() {
    if (view.kind === "entry" && view.from === "combat") {
      setView({ kind: "list" });
      setTab("combat");
    } else setView({ kind: "list", back: true });
  }

  function give(characterId: string) {
    if (!cur) return;
    start(async () => {
      const r = await giveBookEntry(cur.id, characterId);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  }

  function save(data: BookInput) {
    start(async () => {
      try {
        if (view.kind !== "form") return;
        let id = view.id;
        if (id === "new") id = await createBookEntry(data);
        else await updateBookEntry(id, data);
        setView({ kind: "entry", id, from: "livre" });
      } catch {
        toast.error("Enregistrement impossible");
      }
    });
  }

  function remove(id: string) {
    start(async () => {
      await deleteBookEntry(id);
      setView({ kind: "list", back: true });
      toast.success("Entrée supprimée");
    });
  }

  if (view.kind === "form") {
    return (
      <EntryForm
        key={view.id}
        category={editEntry ? (editEntry.category as BookCategory) : tab}
        entry={editEntry}
        pending={pending}
        onSave={save}
        onCancel={() => setView(editEntry ? { kind: "entry", id: editEntry.id, from: "livre" } : { kind: "list", back: true })}
        onDelete={editEntry ? () => remove(editEntry.id) : undefined}
      />
    );
  }

  if (cur) {
    const from = view.kind === "entry" ? view.from : "livre";
    return (
      <article className="panel-forward space-y-4">
        <Button type="button" variant="ghost" className="-ml-2 h-9 px-2" onClick={back}>
          <ArrowLeft /> {from === "combat" ? "Retour au combat" : CATEGORY_LABEL[cur.category as BookCategory]}
        </Button>
        <div className="min-w-0">
          <p className={smallLabel}>{SINGULAR[cur.category as BookCategory]}</p>
          <h2 className="font-cairn text-3xl leading-tight break-words">{cur.name}</h2>
        </div>

        {cur.category === "creature" && (
          <>
            <dl className="grid grid-cols-5 gap-1.5">
              {STATS.map(([k, l]) => (
                <div key={k} className="rounded-lg border border-line px-1 py-1.5 text-center">
                  <dt className="text-[0.7rem] uppercase tracking-wide text-muted-foreground">{l}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{cur[k] ?? "—"}</dd>
                </div>
              ))}
            </dl>
            {cur.attaques && (
              <p>
                <strong className="font-semibold">Attaques :</strong> {cur.attaques}
              </p>
            )}
            {cur.critique && (
              <p>
                <strong className="font-semibold">Critique :</strong> {cur.critique}
              </p>
            )}
          </>
        )}
        {cur.description ? <p className="whitespace-pre-wrap">{cur.description}</p> : <p className="text-muted-foreground">Pas de description.</p>}

        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11" onClick={() => setView({ kind: "form", id: cur.id })}>
            Modifier
          </Button>
          {cur.category === "creature" ? (
            <Button type="button" className="h-11 flex-1" onClick={() => addToFight({ id: cur.id, name: cur.name, pv: cur.pv, attaques: cur.attaques })}>
              Ajouter au combat
            </Button>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" className="h-11 flex-1" disabled={pending}>
                  Donner à… <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-w-72 min-w-48">
                {characters.map((p) => (
                  <DropdownMenuItem key={p.id} onSelect={() => give(p.id)} className="py-2 text-base">
                    <span className="truncate" title={p.name}>
                      {p.name || "Sans nom"}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {GIVE_NOTE[cur.category as BookCategory] && (
          <p className="border-t border-line/70 pt-3 text-sm text-muted-foreground">{GIVE_NOTE[cur.category as BookCategory]}</p>
        )}
      </article>
    );
  }

  return (
    <Tabs.Root value={tab} onValueChange={(v) => pickTab(v as BookCategory)} className={cn("space-y-3", view.kind === "list" && view.back && "panel-back")}>
      <Tabs.List aria-label="Catégories" className="grid grid-cols-4 gap-1">
        {BOOK_CATEGORIES.map((c) => (
          <Tabs.Trigger
            key={c}
            value={c}
            className="group flex h-10 min-w-0 items-center justify-center gap-1 rounded-lg border border-line px-1 text-[0.9rem] transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <span className="truncate">{CATEGORY_LABEL[c]}</span>
            <span className="text-xs tabular-nums text-muted-foreground group-data-[state=active]:text-primary-foreground/80">
              {entries.filter((e) => e.category === c).length}
            </span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      <div className="flex gap-2">
        <Label htmlFor="livre-cherche" className="sr-only">
          Chercher
        </Label>
        <Input id="livre-cherche" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher dans le livre" className="h-11 min-w-0 flex-1" />
        <Button type="button" size="icon" className="size-11" aria-label="Nouvelle entrée" title="Nouvelle entrée" onClick={() => setView({ kind: "form", id: "new" })}>
          <Plus className="size-5" />
        </Button>
      </div>

      <Tabs.Content value={tab} className="outline-none">
        {list.length === 0 ? (
          <p className="px-1 py-3 text-sm text-muted-foreground">
            {query ? "Rien ne correspond." : "Aucune entrée. Le « + » écrit la première."}
          </p>
        ) : (
          <ul className="divide-y divide-line/60 overflow-hidden rounded-lg border border-line bg-background/50">
            {list.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setView({ kind: "entry", id: e.id, from: "livre" })}
                  className="flex min-h-13 w-full flex-col items-start justify-center px-3.5 py-2 text-left transition-colors hover:bg-accent"
                >
                  <span className="line-clamp-2 font-medium break-words">{e.name}</span>
                  {hint(e) && <span className="line-clamp-1 text-sm text-muted-foreground">{hint(e)}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Tabs.Content>
    </Tabs.Root>
  );
}

function num(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/** New entry or edit, in place of the list. Fields follow the tab; only the name is required. */
function EntryForm({
  category,
  entry,
  pending,
  onSave,
  onCancel,
  onDelete,
}: {
  category: BookCategory;
  entry?: Entry;
  pending: boolean;
  onSave: (data: BookInput) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const creature = category === "creature";
  const [confirm, setConfirm] = useState(false);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const data: BookInput = { category, name: String(f.get("name") ?? ""), description: String(f.get("description") ?? "") };
    if (creature) {
      for (const [k] of STATS) data[k] = num(f.get(k));
      data.attaques = String(f.get("attaques") ?? "");
      data.critique = String(f.get("critique") ?? "");
    }
    onSave(data);
  }

  return (
    <form onSubmit={submit} aria-label={entry ? `Modifier ${entry.name}` : "Nouvelle entrée"} className="panel-forward space-y-4">
      <p className={smallLabel}>
        {entry ? "Modifier" : "Nouvelle entrée"} · {SINGULAR[category]}
      </p>
      <div className={lineClass}>
        <Label htmlFor="nv-nom" className={smallLabel}>
          Nom
        </Label>
        <Input id="nv-nom" name="name" required autoFocus defaultValue={entry?.name} placeholder={NAME_PH[category]} className="h-11" />
      </div>
      {creature && (
        <>
          <div className="grid grid-cols-5 gap-1.5">
            {STATS.map(([k, l]) => (
              <div key={k} className={lineClass}>
                <Label htmlFor={`nv-${k}`} className={smallLabel}>
                  {l}
                </Label>
                <Input id={`nv-${k}`} name={k} inputMode="numeric" defaultValue={entry?.[k] ?? ""} className="h-11 text-center" />
              </div>
            ))}
          </div>
          <div className="grid gap-3">
            <div className={lineClass}>
              <Label htmlFor="nv-atk" className={smallLabel}>
                Attaques
              </Label>
              <Input id="nv-atk" name="attaques" defaultValue={entry?.attaques} placeholder="Griffes (d6)" className="h-11" />
            </div>
            <div className={lineClass}>
              <Label htmlFor="nv-crit" className={smallLabel}>
                Critique
              </Label>
              <Input id="nv-crit" name="critique" defaultValue={entry?.critique} placeholder="Effet quand la FOR de la cible tombe" className="h-11" />
            </div>
          </div>
        </>
      )}
      <div className={lineClass}>
        <Label htmlFor="nv-desc" className={smallLabel}>
          Description
        </Label>
        <Textarea id="nv-desc" name="description" rows={5} defaultValue={entry?.description} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          Enregistrer
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Annuler
        </Button>
        {onDelete && (
          <Button type="button" variant="ghost" className="ml-auto text-destructive" onClick={() => (confirm ? onDelete() : setConfirm(true))} disabled={pending}>
            {confirm ? "Confirmer la suppression" : "Supprimer"}
          </Button>
        )}
      </div>
    </form>
  );
}
