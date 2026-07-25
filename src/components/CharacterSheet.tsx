"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ChevronDown, Minus, Plus, Trash2 } from "lucide-react";
import type { Character, Item } from "@prisma/client";
import { deleteCharacter, updateCharacter } from "@/app/actions/characters";
import { uploadPortrait } from "@/app/actions/upload";
import { AnimatedPortrait } from "@/components/AnimatedPortrait";
import { InventoryEditor } from "@/components/InventoryEditor";
import { PortraitUpload } from "@/components/PortraitUpload";
import { ANIMATED_PORTRAITS } from "@/lib/animated-portraits";
import { effectivePv, isFull, maxFatigue } from "@/lib/inventory";
import { NO_AUTOFILL } from "@/lib/no-autofill";
import { useFieldSave } from "@/lib/use-field-save";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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

type CharacterWithItems = Character & { items: Item[] };

const ARMURE_MAX = 3; // « Personne ne peut avoir plus de 3 points d'Armure. »

/** Une des quatre boîtes de la fiche : FOR, DEX, VOL, PV. */
function StatBox({
  label,
  value,
  max,
  onValue,
  onMax,
  highlight = false,
  readOnlyValue = false,
}: {
  label: string;
  value: number;
  max: number;
  onValue: (n: number) => void;
  onMax: (n: number) => void;
  highlight?: boolean;
  readOnlyValue?: boolean;
}) {
  return (
    <div
      className={cn(
        // `min-w-0` n'est pas cosmétique : sans lui, `flex-1` ne peut pas
        // descendre sous la largeur de son contenu, et la quatrième boîte
        // débordait de 9 px à 390 px de large.
        "min-w-0 flex-1 rounded-lg border bg-card px-1 py-1.5 text-center",
        highlight ? "border-2 border-primary" : "border-input",
      )}
    >
      <span
        className={cn(
          "block text-[0.68rem] font-semibold uppercase tracking-[0.09em]",
          highlight ? "text-primary" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
      <div className="mt-0.5 flex items-baseline justify-center gap-0.5">
        {readOnlyValue ? (
          <span className="w-8 text-center text-lg font-semibold tabular-nums">{value}</span>
        ) : (
          <NumField value={value} onChange={onValue} label={`${label} actuel`} className="w-8 text-base" />
        )}
        <span className="text-xs text-muted-foreground">/</span>
        <NumField value={max} onChange={onMax} label={`${label} max`} className="w-8 text-sm" />
      </div>
    </div>
  );
}

/**
 * Champ numérique qui ne détruit rien. Vider le champ et en sortir ne vaut plus
 * « 0 » : `Number("")` rend 0, ce qui écrasait silencieusement un stat quand on
 * effaçait pour retaper. Ici une saisie non numérique restaure la valeur d'avant.
 */
function NumField({
  value,
  onChange,
  label,
  min = 0,
  max,
  className,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  min?: number;
  max?: number;
  className?: string;
}) {
  return (
    <Input
      {...NO_AUTOFILL}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      key={value} // resynchronise l'affichage quand la valeur est refusée ou bornée
      defaultValue={value}
      aria-label={label}
      onBlur={(e) => {
        const n = Number.parseInt(e.target.value, 10);
        if (Number.isNaN(n)) {
          e.target.value = String(value); // saisie vide ou invalide : on ne touche à rien
          return;
        }
        const clamped = Math.max(min, Math.min(max ?? Number.MAX_SAFE_INTEGER, n));
        e.target.value = String(clamped);
        if (clamped !== value) onChange(clamped);
      }}
      className={cn("h-8 px-0.5 text-center tabular-nums", className)}
    />
  );
}

/** Les blocs de création : remplis une fois, consultés rarement. */
function HistoireDuPersonnage({
  fields,
  onSave,
}: {
  fields: [string, string, string][];
  onSave: (field: string, value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-input px-3 font-cairn text-lg transition-colors hover:border-primary/50"
      >
        Histoire du personnage
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-3 px-1 pt-3">
          {fields.map(([label, field, value]) => (
            <div key={field} className="space-y-1">
              <Label htmlFor={`field-${field}`} className="text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">
                {label}
              </Label>
              <Textarea
                {...NO_AUTOFILL}
                id={`field-${field}`}
                defaultValue={value}
                onBlur={(e) => onSave(field, e.target.value)}
                rows={2}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CharacterSheet({ character }: { character: CharacterWithItems }) {
  const router = useRouter();
  const id = character.id;
  const animatedSrc = ANIMATED_PORTRAITS[id];
  const [fatigue, setFatigue] = useState(character.fatigue);
  const [epuise, setEpuise] = useState(character.epuise);
  const [pv, setPv] = useState(character.pv);

  const save = useFieldSave({
    name: character.name,
    epuise: character.epuise,
    armure: character.armure,
    sous: character.sous,
    force: character.force,
    forceMax: character.forceMax,
    dex: character.dex,
    dexMax: character.dexMax,
    vol: character.vol,
    volMax: character.volMax,
    pv: character.pv,
    pvMax: character.pvMax,
    passe: character.passe,
    traits: character.traits,
    sorts: character.sorts,
    liens: character.liens,
    presages: character.presages,
    notes: character.notes,
    fatigue: character.fatigue,
  });

  const saveField = (field: string, value: unknown) =>
    save(field, value, () => updateCharacter(id, { [field]: value }));

  const items = character.items;
  const plein = isFull(items, fatigue);
  const pvAffiches = effectivePv(pv, items, fatigue);
  const grimoires = items.filter((i) => i.kind === "grimoire");

  function changeFatigue(n: number) {
    const v = Math.max(0, Math.min(maxFatigue(items), n));
    setFatigue(v);
    saveField("fatigue", v);
  }

  function changePv(n: number) {
    const v = Math.max(0, Math.min(character.pvMax, n));
    setPv(v);
    saveField("pv", v);
  }

  function toggleEpuise() {
    const v = !epuise;
    setEpuise(v);
    saveField("epuise", v);
  }

  async function onDelete() {
    await deleteCharacter(id);
    router.push("/table");
  }

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 pb-10 sm:px-6">
      {/* Hero plein écran (breakout) : portrait net + fond flouté, nom en surimpression */}
      <div className="relative left-1/2 right-1/2 -mx-[50vw] h-[26rem] w-screen overflow-hidden bg-ink sm:h-[30rem]">
        {/* Fond : même image, juste adoucie, pour remplir les bords (portrait vertical) */}
        <Image
          src={character.imageUrl || "/default-character.webp"}
          alt=""
          aria-hidden
          fill
          priority
          sizes="100vw"
          className="scale-105 object-cover blur-md"
        />
        <div className="absolute inset-0 bg-black/15" />

        {/* Portrait net, non rogné, centré — animé si ce personnage a une vidéo */}
        {animatedSrc ? (
          <AnimatedPortrait
            videoSrc={animatedSrc}
            imageUrl={character.imageUrl || "/default-character.webp"}
            alt={character.name}
          />
        ) : (
          <div className="absolute inset-y-0 left-1/2 aspect-[9/16] -translate-x-1/2">
            <Image
              src={character.imageUrl || "/default-character.webp"}
              alt={character.name}
              fill
              priority
              sizes="(max-width: 640px) 60vw, 300px"
              className="object-cover sepia-[.08]"
            />
          </div>
        )}

        {/* Barre du haut : Accueil seul. « Supprimer » est descendu en bas de fiche —
            posé ici, sa pastille `bg-destructive/10` est taillée pour un fond de
            carte clair, pas pour une photo : mesuré sur le portrait, son libellé
            tombait à 2,2:1 de contraste, et le bouton chevauchait le visage. */}
        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/55 to-transparent">
          <div className="mx-auto flex max-w-4xl items-center px-4 py-3 sm:px-6">
            <Button
              asChild
              variant="ghost"
              size="default"
              className="text-parch hover:bg-white/10 hover:text-white sm:text-base [&_svg]:sm:size-5"
            >
              <Link href="/table">
                <ArrowLeft /> Accueil
              </Link>
            </Button>
          </div>
        </div>

        {/* Dégradé bas : nom en surimpression (façon Steam) + bouton photo */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent pt-20">
          <div className="mx-auto flex max-w-4xl items-end justify-between gap-3 px-4 py-4 sm:px-6 sm:py-6">
            <div className="min-w-0 flex-1">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-parch/70 sm:text-sm">
                Cairn
              </span>
              <Input
                {...NO_AUTOFILL}
                defaultValue={character.name}
                onBlur={(e) => saveField("name", e.target.value)}
                placeholder="Nom du personnage"
                aria-label="Nom du personnage"
                className="h-auto border-0 bg-transparent px-0 py-0 font-cairn text-3xl text-parch shadow-none drop-shadow-lg placeholder:text-parch/60 focus-visible:ring-0 sm:text-5xl lg:text-6xl"
              />
            </div>
            <PortraitUpload
              action={uploadPortrait.bind(null, id)}
              label={null}
              size="icon"
              className="size-11 shrink-0 rounded-full border-0 bg-ink/60 text-parch shadow-md backdrop-blur-sm hover:bg-ink/80"
            />
          </div>
        </div>
      </div>

      {/* Le nom du personnage est le sujet de la page, mais il est saisi dans un
          champ : sans ce titre, un lecteur d'écran arrive sur une page sans sujet
          et sur une hiérarchie qui commence à h2. */}
      <h1 className="sr-only">{character.name || "Personnage sans nom"}</h1>

      <div className="mt-5 space-y-4 sm:mt-7 sm:space-y-5">
        {/* La zone d'état est bornée en largeur : ces contrôles sont dimensionnés
            pour le pouce, pas pour être étirés sur 896 px. Seul l'inventaire
            profite vraiment de la largeur d'un écran. */}
        <div className="space-y-4 sm:max-w-xl sm:space-y-5">
        {/* Les quatre boîtes de la fiche. PV se distingue : c'est la seule des
            quatre qui bouge à chaque échange. */}
        <div className="flex gap-1.5 sm:gap-2">
          <StatBox
            label="For"
            value={character.force}
            max={character.forceMax}
            onValue={(n) => saveField("force", n)}
            onMax={(n) => saveField("forceMax", n)}
          />
          <StatBox
            label="Dex"
            value={character.dex}
            max={character.dexMax}
            onValue={(n) => saveField("dex", n)}
            onMax={(n) => saveField("dexMax", n)}
          />
          <StatBox
            label="Vol"
            value={character.vol}
            max={character.volMax}
            onValue={(n) => saveField("vol", n)}
            onMax={(n) => saveField("volMax", n)}
          />
          <StatBox
            label="PV"
            value={pvAffiches}
            max={character.pvMax}
            onValue={changePv}
            onMax={(n) => saveField("pvMax", n)}
            highlight
            readOnlyValue={plein}
          />
        </div>

        {/* Perdre des PV est le geste le plus fréquent d'une partie : il lui faut
            des boutons, pas une sélection-puis-saisie sur un champ de 56×32. */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-11"
            onClick={() => changePv(pv - 1)}
            disabled={plein || pv <= 0}
            aria-label="Retirer un PV"
          >
            <Minus />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-11"
            onClick={() => changePv(pv + 1)}
            disabled={plein || pv >= character.pvMax}
            aria-label="Ajouter un PV"
          >
            <Plus />
          </Button>

          <button
            type="button"
            role="checkbox"
            aria-checked={epuise}
            onClick={toggleEpuise}
            className={cn(
              "ml-auto flex min-h-11 items-center gap-2.5 rounded-lg border px-3 font-cairn text-base transition-colors",
              epuise
                ? "border-destructive bg-destructive/10 text-destructive"
                : "border-input hover:border-primary/50",
            )}
          >
            <span
              className={cn(
                "grid size-5 place-items-center rounded border text-xs",
                epuise ? "border-destructive text-destructive" : "border-input text-transparent",
              )}
              aria-hidden
            >
              ✓
            </span>
            Épuisé·e
          </button>
        </div>

        {/* Les deux cercles de la fiche */}
        <div className="flex gap-2">
          <label className="flex min-h-11 flex-1 items-center justify-between gap-2 rounded-lg border border-input px-3">
            <span className="font-cairn">Armure</span>
            <NumField
              value={character.armure}
              onChange={(n) => saveField("armure", n)}
              label="Armure"
              max={ARMURE_MAX}
              className="w-12"
            />
          </label>
          <label className="flex min-h-11 flex-1 items-center justify-between gap-2 rounded-lg border border-input px-3">
            <span className="font-cairn">Sous</span>
            <NumField
              value={character.sous}
              onChange={(n) => saveField("sous", n)}
              label="Sous"
              className="w-16"
            />
          </label>
        </div>
        </div>

        {plein && (
          <p className="flex gap-2 rounded-lg border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <strong className="font-semibold">Inventaire plein.</strong> Les dix lignes sont
            occupées : les PV tombent à 0 tant que le personnage porte tout ça.
          </p>
        )}

        <InventoryEditor
          items={items}
          characterId={id}
          fatigue={fatigue}
          onFatigueChange={changeFatigue}
        />

        {/* Magie : une vue sur l'inventaire, pas une seconde liste. Un sort vit
            dans un grimoire, et un grimoire est un objet — il occupe sa ligne, et
            le lancer coûte une Fatigue, donc une ligne de plus. */}
        <section className="rounded-lg border border-line bg-card/60 p-3 sm:p-4">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-cairn text-xl">Magie</h2>
            <span className="text-sm text-muted-foreground">
              {grimoires.length === 0
                ? "aucun grimoire porté"
                : `${grimoires.length} grimoire${grimoires.length > 1 ? "s" : ""} porté${grimoires.length > 1 ? "s" : ""}`}
            </span>
          </div>

          {grimoires.length > 0 && (
            <ul className="mb-3 divide-y divide-line/60">
              {grimoires.map((g) => (
                <li key={g.id} className="py-2">
                  <span className="font-medium">{g.name || "Grimoire sans titre"}</span>
                  {g.description && (
                    <span className="block text-sm text-muted-foreground">{g.description}</span>
                  )}
                </li>
              ))}
            </ul>
          )}

          <Label htmlFor="field-sorts" className="text-[0.7rem] uppercase tracking-[0.11em] text-muted-foreground">
            Sorts et notes de magie
          </Label>
          <Textarea
            {...NO_AUTOFILL}
            id="field-sorts"
            defaultValue={character.sorts}
            onBlur={(e) => saveField("sorts", e.target.value)}
            rows={2}
            className="mt-1"
          />
          <p className="mt-2 border-t border-line/70 pt-2 text-xs text-muted-foreground">
            Un grimoire occupe sa ligne d&apos;inventaire ; le lancer ajoute{" "}
            <strong className="font-semibold text-destructive">1 Fatigue</strong>, donc une ligne de
            plus.
          </p>
        </section>

        {/* Notes : ça s'écrit pendant la partie, ça reste ouvert. */}
        <section className="rounded-lg border border-line bg-card/60 p-3 sm:p-4">
          <Label htmlFor="field-notes" className="font-cairn text-xl">
            Notes
          </Label>
          <Textarea
            {...NO_AUTOFILL}
            id="field-notes"
            defaultValue={character.notes}
            onBlur={(e) => saveField("notes", e.target.value)}
            rows={4}
            className="mt-2"
          />
        </section>

        <HistoireDuPersonnage
          fields={[
            ["Passé", "passe", character.passe],
            ["Traits", "traits", character.traits],
            ["Liens", "liens", character.liens],
            ["Présages", "presages", character.presages],
          ]}
          onSave={saveField}
        />

        {/* Supprimer, en bas et discret : on revient à la table cent fois pour une
            suppression. Il n'a rien à faire à côté d'« Accueil ». */}
        <div className="flex justify-end border-t border-line/70 pt-4">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="lg" className="text-muted-foreground hover:text-destructive">
                <Trash2 /> Supprimer ce personnage
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Supprimer ce personnage ?</AlertDialogTitle>
                <AlertDialogDescription>
                  « {character.name || "Sans nom"} » et tout son inventaire seront définitivement
                  perdus. Cette action est irréversible.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={onDelete}>Supprimer définitivement</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </main>
  );
}
