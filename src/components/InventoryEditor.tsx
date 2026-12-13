"use client";
import { Minus, Plus, Trash2, X } from "lucide-react";
import type { Item } from "@prisma/client";
import { addItem, deleteItem, updateItem } from "@/app/actions/characters";
import {
  BONUS_MAX,
  BONUS_MIN,
  ETATS,
  formatAttaque,
  hasEtat,
  inventoryLines,
  isRationName,
  RATION_REPAS,
  isFull,
  MAX_SLOTS,
  maxFatigue,
  pettyItems,
  slottedItems,
  usedSlots,
} from "@/lib/inventory";
import { NO_AUTOFILL } from "@/lib/no-autofill";
import { useEffect, useRef, useState } from "react";
import { useFieldSave } from "@/lib/use-field-save";
import { cn } from "@/lib/utils";
import { ETAT_LABEL, EtatDot, EtatGlyph } from "@/components/EtatIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

// Pas de « potion » ici : une potion a son encart et ne prend aucune ligne.
const KINDS = ["arme", "armure", "equipement", "grimoire", "ration"];
const KIND_LABEL: Record<string, string> = {
  arme: "Arme",
  armure: "Armure",
  equipement: "Équipement",
  grimoire: "Grimoire",
  ration: "Ration",
};

// Le dé qu'on lance pour attaquer avec cette arme : une hache est en D8, donc on
// jette un dé à huit faces. Les quatre dés du SRD : fronde en d4, armes légères
// et arc en d6, armes standard et arbalète en d8, armes lourdes à deux mains en
// d10 (hallebarde, marteau de guerre, épée longue). Le d12 n'y figure pas — il
// est réservé aux attaques améliorées, qui ne tiennent pas dans une ligne d'objet.
const DES = ["D4", "D6", "D8", "D10"];

// Vocabulaire de la VF plutôt que celui du SRD anglais : « encombrant » est le
// terme officiel pour bulky, et « petit objet » pour petty.
const ENCOMBREMENT = [
  { value: 0, label: "Petit objet — aucune ligne" },
  { value: 1, label: "Normal — 1 ligne" },
  { value: 2, label: "Encombrant — 2 lignes" },
];

const selectCls =
  "h-9 rounded-md border border-input bg-transparent px-2 text-sm shadow-xs outline-none " +
  "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

// Sur une ligne d'inventaire, la place est comptée : à 390 px, les flèches
// natives des deux selects laissaient 40 px au nom de l'objet, qui s'affichait
// « Hach ». On les retire — l'en-tête de colonne (« Dé », « Empl. ») dit déjà ce
// que porte le contrôle, et la bordure dit que c'en est un.
const selectCompactCls = selectCls + " cursor-pointer appearance-none text-center";

function DeleteItemButton({ item }: { item: Item }) {
  const hasContent = item.name.trim() !== "" || item.description.trim() !== "";
  const btn = (
    <Button
      variant="ghost"
      size="icon-sm"
      className="size-10 shrink-0 text-muted-foreground hover:text-destructive"
      aria-label={`Retirer ${item.name || "cet objet"} de l'inventaire`}
      {...(hasContent ? {} : { onClick: () => deleteItem(item.id) })}
    >
      <X />
    </Button>
  );

  if (!hasContent) return btn;

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{btn}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Retirer cet objet ?</AlertDialogTitle>
          <AlertDialogDescription>
            « {item.name || "Objet"} » sera retiré de l&apos;inventaire, et sa ligne se libérera.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={() => deleteItem(item.id)}>Retirer</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Un compteur −/+ de la modale : repas d'une ration, bonus d'une arme.
 *
 * Il se manipule par rafales, comme les stats : l'affichage suit chaque
 * toucher, l'écriture part après 400 ms de silence avec la valeur d'arrivée.
 * Sans ça, les allers-retours se marchent dessus et la base finit décalée.
 */
function Counter({
  label,
  value,
  min,
  max,
  format = String,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  format?: (n: number) => string;
  onCommit: (n: number) => void;
}) {
  const [v, setV] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commit = useRef(onCommit);
  useEffect(() => {
    commit.current = onCommit;
  });

  function change(n: number) {
    const next = Math.max(min, Math.min(max, n));
    setV(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit.current(next), 400);
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">{label}</span>
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          className="size-14 [&_svg]:size-6"
          onClick={() => change(v - 1)}
          disabled={v <= min}
          aria-label={`${label} : moins un`}
        >
          <Minus />
        </Button>
        <span
          className={cn("font-cairn text-4xl leading-none tabular-nums", v === 0 && "text-muted-foreground")}
          aria-live="polite"
        >
          {format(v)}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          className="size-14 [&_svg]:size-6"
          onClick={() => change(v + 1)}
          disabled={v >= max}
          aria-label={`${label} : plus un`}
        >
          <Plus />
        </Button>
      </div>
    </div>
  );
}

const formatBonus = (n: number) => (n === 0 ? "0" : formatAttaque(null, n));

/**
 * La modale d'édition d'un objet de l'inventaire.
 *
 * Les contrôles ont quitté la ligne : à 320 px ils lui laissaient 22 px, soit
 * deux caractères. Ici chacun a la place qu'il lui faut, le dé devient une
 * rangée de boutons plutôt qu'un select muet, et le retrait n'a plus à se
 * disputer une croix de 40 px avec le nom.
 */
function ItemDialog({
  item,
  ligne,
  save,
  onClose,
}: {
  item: Item | null;
  ligne: number | null;
  save: ReturnType<typeof useFieldSave>;
  onClose: () => void;
}) {
  const [kind, setKind] = useState(item?.kind ?? "equipement");
  const [etat, setEtat] = useState(item?.etat ?? "");
  if (!item) return null;
  const k = (field: string) => `${item.id}.${field}`;
  const de = item.degats ?? "";
  // A ration switched from another type gets its 3 meals from the server
  const repas = item.uses ?? RATION_REPAS;
  const ration = kind === "ration";
  const arme = kind === "arme";

  // The type was chosen once at creation, then hidden: a wrong one could not be
  // seen nor fixed. Local state so the fields follow the tap at once.
  function pickKind(next: string) {
    setKind(next);
    const data = next === "ration" && item!.uses == null ? { kind: next, uses: RATION_REPAS } : { kind: next };
    save(k("kind"), next, () => updateItem(item!.id, data));
  }
  function pickEtat(next: string) {
    setEtat(next);
    save(k("etat"), next, () => updateItem(item!.id, { etat: next }));
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-xs overflow-y-auto">
        <DialogTitle className="font-cairn text-2xl">
          {ligne ? `Ligne ${ligne}` : "Objet"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {`Modifier l'objet de la ligne ${ligne} : nom, type, état, encombrement.`}
        </DialogDescription>

        <div className="space-y-1.5">
          <Label htmlFor="edit-nom" className="text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">
            Nom
          </Label>
          <Input
            {...NO_AUTOFILL}
            id="edit-nom"
            autoFocus
            defaultValue={item.name}
            onBlur={(e) => save(k("name"), e.target.value, () => updateItem(item.id, { name: e.target.value }))}
            className="h-11"
          />
        </div>

        <div className="space-y-1.5">
          <span id="edit-type" className="block text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">
            Type
          </span>
          <div role="radiogroup" aria-labelledby="edit-type" className="flex flex-wrap gap-1.5">
            {KINDS.map((kd) => (
              <button
                key={kd}
                type="button"
                role="radio"
                aria-checked={kind === kd}
                onClick={() => pickKind(kd)}
                className={cn(
                  "h-11 rounded-full border px-3.5 text-sm transition-colors",
                  kind === kd ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-accent",
                )}
              >
                {KIND_LABEL[kd]}
              </button>
            ))}
          </div>
        </div>

        {hasEtat(kind) && (
          <div className="space-y-1.5">
            <span id="edit-etat" className="block text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">
              État
            </span>
            <div role="radiogroup" aria-labelledby="edit-etat" className="grid grid-cols-[1fr_1.4fr_1fr] gap-1.5">
              {ETATS.map((e) => (
                <button
                  key={e || "intacte"}
                  type="button"
                  role="radio"
                  aria-checked={etat === e}
                  onClick={() => pickEtat(e)}
                  className={cn(
                    "flex h-11 items-center justify-center gap-1 rounded-lg border px-1 text-[0.8rem] transition-colors",
                    etat !== e && "border-input hover:bg-accent",
                    etat === e && e === "" && "border-transparent bg-[#4c5a3c] text-primary-foreground",
                    etat === e && e === "endommagee" && "border-transparent bg-[#9a6a17] text-[#fff8ea]",
                    etat === e && e === "cassee" && "border-primary bg-primary text-primary-foreground",
                  )}
                >
                  <EtatGlyph etat={e} className="size-3.5" />
                  {ETAT_LABEL[e] ?? "Intacte"}
                </button>
              ))}
            </div>
          </div>
        )}

        {ration && (
          <div className="space-y-2">
            <Counter
              key={`${item.id}.uses`}
              label="Repas restants"
              value={repas}
              min={0}
              max={RATION_REPAS}
              onCommit={(n) => save(k("uses"), n, () => updateItem(item.id, { uses: n }))}
            />
            <p className={cn("text-xs", repas === 0 ? "text-destructive" : "text-muted-foreground")}>
              {repas === 0
                ? "Ration vide. Elle pèse encore : retire-la pour libérer la ligne."
                : `Une ration compte ${RATION_REPAS} repas. Elle occupe sa ligne jusqu'au retrait.`}
            </p>
          </div>
        )}

        {arme && (
        <>
        <div className="space-y-1.5">
          <span className="block text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">
            Dé d&apos;attaque
          </span>
          <div className="flex gap-1.5">
            {["", ...DES].map((d) => (
              <button
                key={d || "aucun"}
                type="button"
                aria-pressed={de === d}
                onClick={() =>
                  save(k("degats"), d, () => updateItem(item.id, { degats: d || null }))
                }
                className={cn(
                  "h-11 flex-1 rounded-lg border text-sm transition-colors",
                  de === d
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input hover:bg-accent",
                )}
              >
                {d || "—"}
              </button>
            ))}
          </div>
        </div>

        <Counter
          key={`${item.id}.bonus`}
          label="Bonus"
          value={item.bonus}
          min={BONUS_MIN}
          max={BONUS_MAX}
          format={formatBonus}
          onCommit={(n) => save(k("bonus"), n, () => updateItem(item.id, { bonus: n }))}
        />
        </>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="edit-enc" className="text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">
            Encombrement
          </Label>
          <select
            id="edit-enc"
            defaultValue={item.slots}
            onChange={(e) =>
              save(k("slots"), Number(e.target.value), () =>
                updateItem(item.id, { slots: Number(e.target.value) }),
              )
            }
            className={cn(selectCls, "h-11 w-full")}
          >
            {ENCOMBREMENT.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>
        </div>

        <div className="border-t border-line/70 pt-3">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="lg" className="h-11 w-full text-muted-foreground hover:text-destructive">
                <Trash2 /> Retirer de l&apos;inventaire
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Retirer cet objet ?</AlertDialogTitle>
                <AlertDialogDescription>
                  « {item.name || "Objet"} » sera retiré de l&apos;inventaire, et sa ligne se libérera.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    deleteItem(item.id);
                    onClose();
                  }}
                >
                  Retirer
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Une ligne de PETIT OBJET : nom, note libre, encombrement, retrait.
 *
 * Les dix lignes numérotées, elles, ne s'éditent plus en place — leur modale
 * s'en charge. Les petits objets gardent l'édition en ligne : ils n'ont ni
 * numéro ni colonne de fatigue à côté, donc leurs rangées peuvent s'empiler sur
 * téléphone et la place ne manque pas.
 *
 * Un petit objet n'occupe aucune ligne et ne sert jamais à frapper : un dé
 * d'attaque n'y aurait pas de sens. Ce qu'on veut noter à côté d'un caillou
 * magique, c'est ce qu'il fait.
 */
function PettyLine({ item, save }: { item: Item; save: ReturnType<typeof useFieldSave> }) {
  const k = (field: string) => `${item.id}.${field}`;
  return (
    <>
      {/* Sur un téléphone, un nom et sa note ne tiennent pas côte à côte : mesuré,
          « Caillou magique » se coupait à « Caillou magiq ». Ils s'empilent donc
          sous 640 px. */}
      <div className="flex min-w-0 flex-1 flex-col gap-0 sm:flex-row sm:items-center sm:gap-1">
        <Input
          {...NO_AUTOFILL}
          defaultValue={item.name}
          onBlur={(e) => save(k("name"), e.target.value, () => updateItem(item.id, { name: e.target.value }))}
          aria-label={`Nom du petit objet ${item.name || ""}`}
          className="h-9 min-w-0 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 sm:flex-[2]"
        />
        <Input
          {...NO_AUTOFILL}
          defaultValue={item.description}
          onBlur={(e) =>
            save(k("description"), e.target.value, () =>
              updateItem(item.id, { description: e.target.value }),
            )
          }
          placeholder="note libre"
          aria-label={`Note sur ${item.name || "l'objet"}`}
          className="h-8 min-w-0 border-0 bg-transparent px-1 text-sm text-muted-foreground shadow-none focus-visible:ring-0 focus-visible:text-foreground sm:h-9 sm:flex-[3]"
        />
      </div>
      <select
        defaultValue={item.slots}
        onChange={(e) =>
          save(k("slots"), Number(e.target.value), () =>
            updateItem(item.id, { slots: Number(e.target.value) }),
          )
        }
        aria-label={`Encombrement de ${item.name || "l'objet"}`}
        className={cn(selectCompactCls, "w-9 shrink-0 px-0")}
      >
        {ENCOMBREMENT.map((e) => (
          <option key={e.value} value={e.value}>
            {e.value}
          </option>
        ))}
      </select>
      <DeleteItemButton item={item} />
    </>
  );
}

/** Un petit objet en lecture seule : nom, note, emplacements, sans aucun contrôle. */
function PettyLineReadOnly({ item }: { item: Item }) {
  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-0 px-1 sm:flex-row sm:items-center sm:gap-1">
        <span className="min-w-0 break-words sm:flex-[2]">
          {item.name || <span className="text-muted-foreground">Sans nom</span>}
        </span>
        <span className="min-w-0 break-words text-sm text-muted-foreground sm:flex-[3]">
          {item.description}
        </span>
      </div>
      <span className="w-9 shrink-0 text-center text-sm tabular-nums text-muted-foreground">{item.slots}</span>
    </>
  );
}

function AddItemForm({ characterId, disabled }: { characterId: string; disabled: boolean }) {
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("itemName") ?? "").trim();
    if (!name) return;
    // « Rations » saisi sans changer le type : on l'aurait laissé sans compteur.
    const kind = isRationName(name) ? "ration" : String(data.get("kind") ?? "equipement");
    await addItem(characterId, {
      name,
      slots: Number(data.get("slots") ?? 1),
      kind,
      ...(kind === "ration" ? { uses: RATION_REPAS } : {}),
    });
    form.reset();
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 space-y-2 border-t border-line/70 pt-3">
      <Input
        {...NO_AUTOFILL}
        name="itemName"
        placeholder="Nouvel objet"
        aria-label="Nom du nouvel objet"
        className="h-10"
      />
      {/* À 390 px les trois sur un rang tronquaient « Normal — 1 ligne » en
          « 1 lign » ; à 320, deux sur un rang le tronquaient encore. Ils
          s'empilent donc sous 640 px. */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <select name="slots" defaultValue={1} aria-label="Encombrement" className={cn(selectCls, "h-11 min-w-0")}>
          {ENCOMBREMENT.map((e) => (
            <option key={e.value} value={e.value}>
              {e.label}
            </option>
          ))}
        </select>
        <select name="kind" defaultValue="equipement" aria-label="Type" className={cn(selectCls, "h-11 min-w-0")}>
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kind}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" size="lg" className="h-11 w-full sm:w-auto" disabled={disabled}>
        <Plus /> Ajouter
      </Button>
      {disabled && (
        <p className="text-xs text-muted-foreground">
          Plus aucune ligne libre. Retirez un objet ou de la fatigue pour faire de la place.
        </p>
      )}
    </form>
  );
}

/** Une ligne d'objet : bouton qui ouvre sa modale, ou simple affichage en lecture seule. */
function ItemRow({
  readOnly,
  onOpen,
  label,
  children,
}: {
  readOnly: boolean;
  onOpen: () => void;
  label: string;
  children: React.ReactNode;
}) {
  const cls = "flex h-full min-w-0 flex-1 items-center gap-2 rounded px-1 text-left";
  if (readOnly) {
    return (
      <div role="group" aria-label={label} className={cls}>
        {children}
      </div>
    );
  }
  return (
    <button type="button" onClick={onOpen} aria-label={`${label} — modifier`} className={cn(cls, "transition-colors hover:bg-accent")}>
      {children}
    </button>
  );
}

export function InventoryEditor({
  items,
  characterId,
  fatigue,
  onFatigueChange,
  readOnly = false,
}: {
  items: Item[];
  characterId: string;
  fatigue: number;
  onFatigueChange: (n: number) => void;
  /** Fiche d'un autre : lignes, fatigue et petits objets en texte, sans modale ni ajout. */
  readOnly?: boolean;
}) {
  // On garde l'ID, pas l'objet : après un enregistrement le serveur renvoie une
  // nouvelle instance, et une copie figée afficherait l'ancienne valeur.
  const [editId, setEditId] = useState<string | null>(null);
  const enEdition = editId ? (items.find((i) => i.id === editId) ?? null) : null;

  const used = usedSlots(items, fatigue);
  const full = isFull(items, fatigue);
  const petty = pettyItems(items);
  const lines = inventoryLines(slottedItems(items), fatigue);
  const fatMax = maxFatigue(items);

  const save = useFieldSave(
    Object.fromEntries(
      items.flatMap((it) => [
        [`${it.id}.name`, it.name],
        [`${it.id}.slots`, it.slots],
        [`${it.id}.kind`, it.kind],
        [`${it.id}.degats`, it.degats ?? ""],
        [`${it.id}.bonus`, it.bonus],
        [`${it.id}.uses`, it.uses ?? 0],
        [`${it.id}.description`, it.description],
      ]),
    ),
  );

  return (
    <section className="rounded-lg border border-line bg-card/60 p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-cairn text-xl">Inventaire</h2>
        <span
          className={cn("text-sm tabular-nums", full ? "font-semibold text-destructive" : "text-muted-foreground")}
        >
          {used} / {MAX_SLOTS}
          {fatigue > 0 ? ` · dont ${fatigue} de fatigue` : ""}
        </span>
      </div>

      {/* Les dix lignes de la fiche, et la colonne de pastilles de Fatigue en
          regard — c'est le dispositif du papier. Une pastille et sa ligne font
          la même hauteur, sinon la correspondance ne se lit plus. */}
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
        {/* Colonnes nommées : depuis que le dé est un select, plus aucun
            placeholder ne dit ce que porte chaque colonne. Les largeurs sont
            celles des champs d'une ligne, à l'identique. */}
        <div className="flex h-6 items-end gap-1 text-[0.66rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
          <span className="w-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 px-1">Objet</span>
          <span className="w-14 shrink-0 text-center">Dé</span>
          <span className="hidden w-6 shrink-0 text-center sm:block">Emp.</span>
        </div>
        <ul className="min-w-0 flex-1">
          {lines.map((l) => (
            <li
              key={l.line}
              className={cn(
                "flex h-11 items-center gap-1 border-b border-line/60",
                l.kind === "span" && "border-dashed",
              )}
            >
              <span className="w-4 shrink-0 text-right text-[0.7rem] tabular-nums text-muted-foreground">
                {l.line}
              </span>
              {l.kind === "item" && (
                // Toute la ligne est la cible : le nom occupe la place qui reste
                // au lieu de se disputer 22 px avec trois contrôles.
                <ItemRow
                  readOnly={readOnly}
                  onOpen={() => setEditId(l.item.id)}
                  label={`${l.item.name || "Objet sans nom"}, ligne ${l.line}${
                    l.item.kind === "ration"
                      ? `, ${l.item.uses ?? 0} repas`
                      : formatAttaque(l.item.degats, l.item.bonus)
                        ? `, dé ${formatAttaque(l.item.degats, l.item.bonus)}`
                        : ""
                  }${ETAT_LABEL[l.item.etat] ? `, ${ETAT_LABEL[l.item.etat].toLowerCase()}` : ""}, ${l.item.slots} emplacement${l.item.slots > 1 ? "s" : ""}`}
                >
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate",
                      l.item.kind === "ration" && !l.item.uses && "text-muted-foreground",
                    )}
                    title={l.item.name || undefined}
                  >
                    {l.item.name || <span className="text-muted-foreground">Sans nom</span>}
                  </span>
                  {l.item.kind === "ration" ? (
                    <span className="w-14 shrink-0 whitespace-nowrap text-center text-sm italic tabular-nums text-muted-foreground">
                      {l.item.uses ?? 0} repas
                    </span>
                  ) : (
                    <>
                      <EtatDot etat={l.item.etat} />
                      <span
                        className={cn(
                          "w-14 shrink-0 whitespace-nowrap text-center text-sm tabular-nums text-muted-foreground",
                          l.item.etat === "cassee" && "line-through",
                        )}
                      >
                        {formatAttaque(l.item.degats, l.item.bonus) || "—"}
                      </span>
                    </>
                  )}
                  {/* Redondante en petit : un objet encombrant occupe déjà deux
                      lignes visibles, dont une « ↳ ». On rend ses pixels au nom. */}
                  <span className="hidden w-6 shrink-0 text-center text-sm tabular-nums text-muted-foreground sm:block">
                    {l.item.slots}
                  </span>
                </ItemRow>
              )}
              {l.kind === "span" && (
                <span className="truncate pl-1 text-sm text-muted-foreground">
                  ↳ {l.item.name || "objet"} <span className="text-xs">· encombrant</span>
                </span>
              )}
              {l.kind === "fat" && (
                <span className="pl-1 text-sm font-medium text-destructive">
                  Fatigue
                  <span className="ml-1.5 text-xs font-normal opacity-80">
                    jusqu&apos;au prochain repos
                  </span>
                </span>
              )}
              {l.kind === "free" && <span className="pl-1 text-sm text-muted-foreground">—</span>}
            </li>
          ))}
        </ul>
        </div>

        <div className="flex shrink-0 gap-1 border-l border-line pl-2">
          <span
            className="hidden self-center text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:block"
            style={{ writingMode: "vertical-rl" }}
            aria-hidden
          >
            Fatigue
          </span>
          {/* `mt-6` compense exactement la hauteur de l'en-tête de colonnes :
              sans ça, chaque pastille se décalerait d'une demi-ligne par rapport
              à la ligne qu'elle désigne, et la correspondance ne se lirait plus. */}
          <ul className="mt-6">
            {lines.map((l) => {
              const on = l.kind === "fat";
              // Cliquer la pastille de la ligne n amène la fatigue à couvrir
              // depuis le bas jusqu'à n ; recliquer la dernière prise la retire.
              const target = on ? MAX_SLOTS - l.line : MAX_SLOTS - l.line + 1;
              return (
                <li key={l.line} className="grid h-11 place-items-center">
                  {readOnly ? (
                    <span
                      className="grid h-11 w-9 place-items-center"
                      {...(on ? { role: "img", "aria-label": `Fatigue sur la ligne ${l.line}` } : { "aria-hidden": true })}
                    >
                      <span
                        className={cn(
                          "size-5 rounded-full border",
                          on ? "border-destructive bg-destructive" : "border-input",
                        )}
                      />
                    </span>
                  ) : (
                  <>
                  {/* Le bouton occupe toute la hauteur de sa ligne ; la pastille
                      n'est que son dessin. Poser de la fatigue est un geste de
                      partie : viser un disque de 20 px sur un téléphone posé sur
                      la table ne tient pas, alors que 44 px se touche au pouce. */}
                  <button
                    type="button"
                    onClick={() => onFatigueChange(Math.min(target, fatMax))}
                    aria-label={
                      on
                        ? `Fatigue sur la ligne ${l.line} — prise, retirer`
                        : `Ligne ${l.line} — poser de la fatigue jusqu'ici`
                    }
                    aria-pressed={on}
                    className="group grid h-11 w-9 place-items-center rounded-full"
                  >
                    <span
                      className={cn(
                        "size-5 rounded-full border transition-colors",
                        on
                          ? "border-destructive bg-destructive"
                          : "border-input group-hover:border-destructive/60",
                      )}
                    />
                  </button>
                  </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {!readOnly && (
        <>
          <ItemDialog
            key={enEdition?.id}
            item={enEdition}
            ligne={lines.find((l) => l.kind === "item" && l.item.id === editId)?.line ?? null}
            save={save}
            onClose={() => setEditId(null)}
          />

          <AddItemForm characterId={characterId} disabled={full} />
        </>
      )}

      <div className="mt-4 border-t border-line/70 pt-3">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Petits Objets · aucune ligne
        </h3>
        {petty.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucun.
            {!readOnly &&
              " Un petit objet n'occupe pas de ligne : ajoutez-en un en choisissant « Petit objet » comme encombrement."}
          </p>
        ) : (
          <>
            {/* Mêmes largeurs que les lignes en dessous : sans en-tête, la colonne
                de note n'aurait pour libellé que son placeholder, qui disparaît
                dès qu'on écrit. */}
            <div className="hidden h-6 items-end gap-1 text-[0.66rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground sm:flex">
              <span className="min-w-0 flex-[2] px-1">Objet</span>
              <span className="min-w-0 flex-[3] px-1">Note</span>
              <span className="w-9 shrink-0 text-center">Emp.</span>
              {!readOnly && <span className="size-10 shrink-0" aria-hidden />}
            </div>
            <ul className="divide-y divide-line/60">
              {petty.map((item) => (
                <li key={item.id} className="flex items-center gap-1 py-1 sm:min-h-11 sm:py-0">
                  {readOnly ? <PettyLineReadOnly item={item} /> : <PettyLine item={item} save={save} />}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
