"use client";
import { Plus, X } from "lucide-react";
import type { Item } from "@prisma/client";
import { addItem, deleteItem, updateItem } from "@/app/actions/characters";
import {
  inventoryLines,
  isFull,
  MAX_SLOTS,
  maxFatigue,
  pettyItems,
  slottedItems,
  usedSlots,
} from "@/lib/inventory";
import { NO_AUTOFILL } from "@/lib/no-autofill";
import { useFieldSave } from "@/lib/use-field-save";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

const KINDS = ["arme", "armure", "equipement", "grimoire"];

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
 * Une ligne d'objet : nom, puis le dé d'attaque (inventaire) ou une note libre
 * (petits objets), puis l'encombrement et le retrait.
 *
 * Un petit objet n'occupe aucune ligne et ne sert donc jamais à frapper : un dé
 * d'attaque n'y a pas de sens. Ce qu'on veut noter à côté d'un caillou magique,
 * c'est ce qu'il fait — d'où une note libre à la place du sélecteur.
 */
function ItemLine({
  item,
  save,
  petty = false,
}: {
  item: Item;
  save: ReturnType<typeof useFieldSave>;
  petty?: boolean;
}) {
  const k = (field: string) => `${item.id}.${field}`;
  return (
    <>
      {/* Sur un téléphone, un nom et sa note ne tiennent pas côte à côte : mesuré,
          « Caillou magique » se coupait à « Caillou magiq ». Ils s'empilent donc
          sous 640 px. Le bloc des petits objets n'a pas de colonne de fatigue à
          suivre — contrairement aux dix lignes, ses rangées peuvent grandir. */}
      <div
        className={cn(
          "flex min-w-0 flex-1",
          petty ? "flex-col gap-0 sm:flex-row sm:items-center sm:gap-1" : "items-center",
        )}
      >
        <Input
          {...NO_AUTOFILL}
          defaultValue={item.name}
          onBlur={(e) => save(k("name"), e.target.value, () => updateItem(item.id, { name: e.target.value }))}
          aria-label={`Nom de l'objet ligne ${item.name || ""}`}
          className={cn(
            "h-9 min-w-0 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0",
            petty ? "sm:flex-[2]" : "flex-1",
          )}
        />
        {petty && (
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
        )}
      </div>
      {/* Une valeur déjà en base qui ne fait pas partie de la liste (« 1d6 » saisi
          à la main du temps où c'était un champ libre) reste offerte : sans ça,
          le select afficherait la première option et l'écraserait au premier
          enregistrement. */}
      {!petty && (
      <select
        defaultValue={item.degats ?? ""}
        onChange={(e) =>
          save(k("degats"), e.target.value, () =>
            updateItem(item.id, { degats: e.target.value || null }),
          )
        }
        aria-label={`Dé d'attaque de ${item.name || "l'objet"}`}
        className={cn(selectCompactCls, "w-11 shrink-0 px-0")}
      >
        <option value="">—</option>
        {DES.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
        {item.degats && !DES.includes(item.degats) && (
          <option value={item.degats}>{item.degats}</option>
        )}
      </select>
      )}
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

function AddItemForm({ characterId, disabled }: { characterId: string; disabled: boolean }) {
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("itemName") ?? "").trim();
    if (!name) return;
    await addItem(characterId, {
      name,
      slots: Number(data.get("slots") ?? 1),
      kind: String(data.get("kind") ?? "equipement"),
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
      {/* Deux sélecteurs côte à côte, le bouton sur sa propre ligne : à 390 px,
          les trois sur un rang tronquaient « Normal — 1 ligne » en « 1 lign ». */}
      <div className="grid grid-cols-2 gap-2">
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

export function InventoryEditor({
  items,
  characterId,
  fatigue,
  onFatigueChange,
}: {
  items: Item[];
  characterId: string;
  fatigue: number;
  onFatigueChange: (n: number) => void;
}) {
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
          <span className="w-11 shrink-0 text-center">Dé</span>
          <span className="w-9 shrink-0 text-center">Emp.</span>
          <span className="size-10 shrink-0" aria-hidden />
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
              {l.kind === "item" && <ItemLine item={l.item} save={save} />}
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
            className="self-center text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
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
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <AddItemForm characterId={characterId} disabled={full} />

      <div className="mt-4 border-t border-line/70 pt-3">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Petits Objets · aucune ligne
        </h3>
        {petty.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucun. Un petit objet n&apos;occupe pas de ligne : ajoutez-en un en choisissant
            « Petit objet » comme encombrement.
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
              <span className="size-10 shrink-0" aria-hidden />
            </div>
            <ul className="divide-y divide-line/60">
              {petty.map((item) => (
                <li key={item.id} className="flex items-center gap-1 py-1 sm:h-11 sm:py-0">
                  <ItemLine item={item} save={save} petty />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
