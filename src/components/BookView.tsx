"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronDown, Plus } from "lucide-react";
import { Tabs } from "radix-ui";
import { toast } from "sonner";
import { createBookEntry, deleteBookEntry, giveBookEntry, updateBookEntry, type BookInput } from "@/app/actions/book";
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

export function BookView({ entries, characters }: { entries: Entry[]; characters: { id: string; name: string }[] }) {
  const [tab, setTab] = useState<BookCategory>("potion");
  const [query, setQuery] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
  // "new" or the id being edited; null = reading
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(
      (e) => e.category === tab && (!q || e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q)),
    );
  }, [entries, tab, query]);
  const cur = list.find((e) => e.id === selId) ?? list[0] ?? null;

  function pickTab(c: BookCategory) {
    setTab(c);
    setSelId(null);
    setEditing(null);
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
        if (editing === "new") setSelId(await createBookEntry(data));
        else if (editing) await updateBookEntry(editing, data);
        setEditing(null);
      } catch {
        toast.error("Enregistrement impossible");
      }
    });
  }

  function remove(id: string) {
    start(async () => {
      await deleteBookEntry(id);
      setEditing(null);
      setSelId(null);
      toast.success("Entrée supprimée");
    });
  }

  const editEntry = editing && editing !== "new" ? entries.find((e) => e.id === editing) : undefined;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-cairn text-4xl leading-none sm:text-5xl">Livre du MJ</h1>
        <Button type="button" onClick={() => setEditing("new")} disabled={editing === "new"}>
          <Plus /> Nouvelle entrée
        </Button>
      </div>

      <Tabs.Root value={tab} onValueChange={(v) => pickTab(v as BookCategory)} className="space-y-5">
      <Tabs.List aria-label="Catégories" className="flex flex-wrap gap-1.5 border-b border-line pb-2">
        {BOOK_CATEGORIES.map((c) => (
          <Tabs.Trigger
            key={c}
            value={c}
            className="group flex h-10 items-center gap-2 rounded-full px-4 text-[0.95rem] transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            {CATEGORY_LABEL[c]}
            <span className="text-sm tabular-nums text-muted-foreground group-data-[state=active]:text-primary-foreground/80">
              {entries.filter((e) => e.category === c).length}
            </span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      <Tabs.Content value={tab} className="grid gap-5 outline-none md:grid-cols-[17rem_1fr]">
        <div className="space-y-2">
          <Label htmlFor="livre-cherche" className="sr-only">
            Chercher
          </Label>
          <Input id="livre-cherche" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher dans le livre" className="h-10" />
          {list.length === 0 ? (
            <p className="px-1 py-3 text-sm text-muted-foreground">
              {query ? "Rien ne correspond." : `Aucune entrée. « Nouvelle entrée » pour écrire la première.`}
            </p>
          ) : (
            <ul className="divide-y divide-line/60 rounded-lg border border-line">
              {list.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelId(e.id);
                      setEditing(null);
                                      }}
                    aria-current={cur?.id === e.id && !editing}
                    className={cn(
                      "flex w-full flex-col items-start px-3 py-2 text-left transition-colors hover:bg-accent",
                      cur?.id === e.id && !editing && "bg-primary/10",
                    )}
                  >
                    <span className="line-clamp-2 font-medium break-words">{e.name}</span>
                    {hint(e) && <span className="line-clamp-1 text-sm text-muted-foreground">{hint(e)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {editing ? (
          <EntryForm
            key={editing}
            category={editEntry ? (editEntry.category as BookCategory) : tab}
            entry={editEntry}
            pending={pending}
            onSave={save}
            onCancel={() => setEditing(null)}
            onDelete={editEntry ? () => remove(editEntry.id) : undefined}
          />
        ) : cur ? (
          <article className="space-y-4 rounded-xl border border-line bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={smallLabel}>{SINGULAR[cur.category as BookCategory]}</p>
                <h2 className="font-cairn text-3xl leading-tight break-words">{cur.name}</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(cur.id)}>
                  Modifier
                </Button>
                {cur.category === "creature" ? (
                  <Button asChild>
                    <Link href={`/mj/combat?ajout=${cur.id}`}>Ajouter au combat</Link>
                  </Button>
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" disabled={pending}>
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
            </div>

            {cur.category === "creature" && (
              <>
                <dl className="grid grid-cols-5 gap-2">
                  {STATS.map(([k, l]) => (
                    <div key={k} className="rounded-lg border border-line px-2 py-1.5 text-center">
                      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{l}</dt>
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
            {GIVE_NOTE[cur.category as BookCategory] && (
              <p className="border-t border-line/70 pt-3 text-sm text-muted-foreground">{GIVE_NOTE[cur.category as BookCategory]}</p>
            )}
          </article>
        ) : null}
      </Tabs.Content>
      </Tabs.Root>
    </>
  );
}

function num(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/** New entry or edit, in the right panel. Fields follow the tab; only the name is required. */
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
    <form onSubmit={submit} aria-label={entry ? `Modifier ${entry.name}` : "Nouvelle entrée"} className="space-y-4 rounded-xl border border-line bg-card p-5">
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
          <div className="grid grid-cols-5 gap-2">
            {STATS.map(([k, l]) => (
              <div key={k} className={lineClass}>
                <Label htmlFor={`nv-${k}`} className={smallLabel}>
                  {l}
                </Label>
                <Input id={`nv-${k}`} name={k} inputMode="numeric" defaultValue={entry?.[k] ?? ""} className="h-11 text-center" />
              </div>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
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
