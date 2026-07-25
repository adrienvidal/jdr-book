"use client";
import { useRef, useState } from "react";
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

type CharacterWithItems = Character & { items: Item[] };

const ARMURE_MAX = 3; // « Personne ne peut avoir plus de 3 points d'Armure. »

/** Les quatre boîtes de la fiche, avec leur nom complet pour la modale. */
const STATS = [
  { key: "force", label: "For", full: "Force" },
  { key: "dex", label: "Dex", full: "Dextérité" },
  { key: "vol", label: "Vol", full: "Volonté" },
  { key: "pv", label: "PV", full: "Points de vie" },
] as const;

type StatKey = (typeof STATS)[number]["key"];

/**
 * Une des quatre boîtes de la fiche : FOR, DEX, VOL, PV.
 *
 * La boîte n'est plus qu'un affichage : toucher n'importe où dessus ouvre la
 * modale d'ajustement. Les deux champs de saisie qu'elle contenait faisaient
 * 36×32 px et se partageaient une boîte de 85 px sur un téléphone — il fallait
 * viser, sélectionner, retaper. La modale offre des ± à 56 px.
 */
function StatBox({
  label,
  full,
  value,
  max,
  highlight = false,
  onOpen,
}: {
  label: string;
  full: string;
  value: number;
  max: number;
  highlight?: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${full} : ${value} sur ${max} — ajuster`}
      className={cn(
        // `min-w-0` n'est pas cosmétique : sans lui, `flex-1` ne peut pas
        // descendre sous la largeur de son contenu, et la quatrième boîte
        // débordait de 9 px à 390 px de large.
        "min-w-0 flex-1 rounded-lg border bg-card px-1 py-2 text-center transition-colors",
        highlight ? "border-2 border-primary hover:bg-primary/5" : "border-input hover:bg-accent",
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
      <span className="mt-0.5 flex items-baseline justify-center gap-0.5">
        <span className={cn("text-xl font-semibold tabular-nums", highlight && "text-primary")}>
          {value}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">/{max}</span>
      </span>
    </button>
  );
}

/**
 * La modale d'ajustement d'une valeur chiffrée de la fiche.
 *
 * Sert aux quatre stats, à l'Armure et aux Sous. Ce qui change d'une valeur à
 * l'autre : la présence d'un maximum éditable (les stats en ont un, l'Armure a
 * un plafond de règle, les Sous n'en ont pas), et la saisie directe — on gagne
 * 137 sous d'un coup, on ne les compte pas au bouton.
 */
function StatDialog({
  open,
  onOpenChange,
  label,
  value,
  max,
  onValue,
  onMax,
  locked,
  lockedNote,
  note,
  saisieDirecte = false,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  label: string;
  value: number;
  /** Absent = pas de plafond (les Sous). */
  max?: number;
  onValue: (n: number) => void;
  /** Absent = le maximum n'est pas éditable (Armure, Sous). */
  onMax?: (n: number) => void;
  locked?: boolean;
  lockedNote?: string;
  note?: string;
  saisieDirecte?: boolean;
}) {
  const plafond = max ?? Number.MAX_SAFE_INTEGER;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs">
        <DialogTitle className="font-cairn text-2xl">{label}</DialogTitle>
        <DialogDescription className="sr-only">
          Ajuster {label} : {value}
          {max !== undefined ? ` sur ${max}` : ""}.
        </DialogDescription>

        <div className="flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-14 [&_svg]:size-6"
            onClick={() => onValue(value - 1)}
            disabled={locked || value <= 0}
            aria-label={`Retirer un point de ${label}`}
          >
            <Minus />
          </Button>
          <span className="font-cairn text-5xl leading-none tabular-nums" aria-live="polite">
            {value}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-14 [&_svg]:size-6"
            onClick={() => onValue(value + 1)}
            disabled={locked || value >= plafond}
            aria-label={`Ajouter un point de ${label}`}
          >
            <Plus />
          </Button>
        </div>

        {locked && lockedNote && (
          <p className="rounded-lg border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {lockedNote}
          </p>
        )}

        {saisieDirecte && (
          <label className="flex items-center justify-between gap-3 border-t border-line/70 pt-3">
            <span className="text-sm text-muted-foreground">Valeur exacte</span>
            <NumField
              value={value}
              onChange={onValue}
              label={`${label}, valeur exacte`}
              max={max}
              className="h-10 w-24"
            />
          </label>
        )}

        {onMax && (
          <label className="flex items-center justify-between gap-3 border-t border-line/70 pt-3">
            <span className="text-sm text-muted-foreground">Maximum</span>
            <NumField value={max ?? 0} onChange={onMax} label={`${label} maximum`} className="h-10 w-16" />
          </label>
        )}

        {note && (
          <p className="border-t border-line/70 pt-3 text-xs text-muted-foreground">{note}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Un des deux cercles de la fiche : Armure, Sous. Toucher ouvre sa modale. */
function DialBox({
  label,
  value,
  suffixe,
  onOpen,
}: {
  label: string;
  value: number;
  suffixe?: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${label} : ${value}${suffixe ?? ""} — ajuster`}
      className="flex min-h-11 flex-1 items-center justify-between gap-2 rounded-lg border border-input px-3 transition-colors hover:bg-accent"
    >
      <span className="font-cairn">{label}</span>
      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-input text-sm font-semibold tabular-nums">
        {value}
      </span>
    </button>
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

  // Les quatre stats vivent en état local : leur modale doit refléter chaque
  // ± immédiatement, sans attendre le retour du serveur.
  const [stats, setStats] = useState({
    force: character.force,
    forceMax: character.forceMax,
    dex: character.dex,
    dexMax: character.dexMax,
    vol: character.vol,
    volMax: character.volMax,
    pv: character.pv,
    pvMax: character.pvMax,
  });
  const [armure, setArmure] = useState(character.armure);
  const [sous, setSous] = useState(character.sous);
  const [ouverte, setOuverte] = useState<StatKey | null>(null);
  const [ouvertCercle, setOuvertCercle] = useState<"armure" | "sous" | null>(null);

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
  const pvAffiches = effectivePv(stats.pv, items, fatigue);
  const grimoires = items.filter((i) => i.kind === "grimoire");

  function changeFatigue(n: number) {
    const v = Math.max(0, Math.min(maxFatigue(items), n));
    setFatigue(v);
    saveField("fatigue", v);
  }

  /**
   * Une modale à ± se manipule par rafales : perdre trois PV, c'est trois
   * touchers en une seconde. Une écriture par clic, et les allers-retours se
   * marchent dessus — mesuré, un « −1 » suivi d'un « +1 » laissait la base à 9
   * pendant que l'écran affichait 10. On n'écrit donc qu'une fois la rafale
   * finie, avec la valeur d'arrivée. L'affichage, lui, reste instantané.
   */
  const minuteurs = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  function persisteApresRafale(field: string, value: number) {
    clearTimeout(minuteurs.current[field]);
    minuteurs.current[field] = setTimeout(() => saveField(field, value), 400);
  }

  /** Borne la valeur courante à son max, et le max à 1 minimum. */
  function changeStat(key: StatKey, valeur: number) {
    const v = Math.max(0, Math.min(stats[`${key}Max`], valeur));
    setStats((s) => ({ ...s, [key]: v }));
    persisteApresRafale(key, v);
  }

  function changeStatMax(key: StatKey, valeur: number) {
    const m = Math.max(1, valeur);
    setStats((s) => ({ ...s, [`${key}Max`]: m, [key]: Math.min(s[key], m) }));
    persisteApresRafale(`${key}Max`, m);
    // Rabaisser le max sous la valeur courante rabaisse aussi la valeur, sinon
    // la fiche afficherait « 12 / 8 ».
    if (stats[key] > m) persisteApresRafale(key, m);
  }

  function changeArmure(n: number) {
    const v = Math.max(0, Math.min(ARMURE_MAX, n));
    setArmure(v);
    persisteApresRafale("armure", v);
  }

  // Pas de plafond : on peut trouver un trésor. Le plancher reste à zéro.
  function changeSous(n: number) {
    const v = Math.max(0, n);
    setSous(v);
    persisteApresRafale("sous", v);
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
        // Le hero garde sa hauteur, son cadrage et ses bandes floutées. Seule sa
    // MESURE HORIZONTALE suit celle de la fiche : sans ça, « Accueil » et le nom
    // resteraient calés sur 896 px pendant que les colonnes en dessous iraient
    // à 1152, et le décalage se verrait.
    <main className="mx-auto min-h-screen max-w-4xl px-4 pb-10 sm:px-6 lg:max-w-6xl">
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
          <div className="mx-auto flex max-w-4xl items-center px-4 py-3 sm:px-6 lg:max-w-6xl">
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
          <div className="mx-auto flex max-w-4xl items-end justify-between gap-3 px-4 py-4 sm:px-6 sm:py-6 lg:max-w-6xl">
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

      {/* Deux colonnes à partir de 1024 px : à gauche ce qu'on manipule en jouant
          (stats, condition, inventaire), à droite ce qu'on lit ou qu'on écrit
          entre deux scènes. En dessous du seuil, la grille se désactive et on
          retombe exactement sur l'empilement du mobile, qui ne change pas. */}
      <div className="mt-5 space-y-4 sm:mt-7 sm:space-y-5 lg:grid lg:grid-cols-[58fr_42fr] lg:items-start lg:gap-6 lg:space-y-0">
        <div className="space-y-4 sm:space-y-5">
        {/* La zone d'état est bornée en largeur tant qu'elle occupe toute la
            page : ces contrôles sont dimensionnés pour le pouce, pas pour être
            étirés. En deux colonnes, la colonne fait déjà la bonne mesure. */}
        <div className="space-y-4 sm:max-w-xl sm:space-y-5 lg:max-w-none">
        {/* Les quatre boîtes de la fiche. Chacune ouvre sa modale d'ajustement ;
            PV se distingue, c'est la seule des quatre qui bouge à chaque échange. */}
        <div className="flex gap-1.5 sm:gap-2">
          {STATS.map((s) => (
            <StatBox
              key={s.key}
              label={s.label}
              full={s.full}
              value={s.key === "pv" ? pvAffiches : stats[s.key]}
              max={stats[`${s.key}Max`]}
              highlight={s.key === "pv"}
              onOpen={() => setOuverte(s.key)}
            />
          ))}
        </div>

        {STATS.map((s) => (
          <StatDialog
            key={s.key}
            open={ouverte === s.key}
            onOpenChange={(o) => setOuverte(o ? s.key : null)}
            label={s.full}
            value={s.key === "pv" ? pvAffiches : stats[s.key]}
            max={stats[`${s.key}Max`]}
            onValue={(n) => changeStat(s.key, n)}
            onMax={(n) => changeStatMax(s.key, n)}
            locked={s.key === "pv" && plein}
            lockedNote="Inventaire plein : les PV restent à 0 tant que le personnage porte tout ça."
          />
        ))}

        <div className="flex items-center gap-2">
          <button
            type="button"
            role="checkbox"
            aria-checked={epuise}
            onClick={toggleEpuise}
            className={cn(
              "flex min-h-11 w-full items-center gap-2.5 rounded-lg border px-3 font-cairn text-base transition-colors sm:w-auto",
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

        {/* Les deux cercles de la fiche. Même motif que les quatre boîtes :
            l'affichage sur la fiche, l'ajustement dans la modale. */}
        <div className="flex gap-2">
          <DialBox label="Armure" value={armure} suffixe={` sur ${ARMURE_MAX}`} onOpen={() => setOuvertCercle("armure")} />
          <DialBox label="Sous" value={sous} onOpen={() => setOuvertCercle("sous")} />
        </div>

        <StatDialog
          open={ouvertCercle === "armure"}
          onOpenChange={(o) => setOuvertCercle(o ? "armure" : null)}
          label="Armure"
          value={armure}
          max={ARMURE_MAX}
          onValue={changeArmure}
          note="Personne ne peut avoir plus de 3 points d'Armure. Un bouclier ou une armure ne compte que porté."
        />
        <StatDialog
          open={ouvertCercle === "sous"}
          onOpenChange={(o) => setOuvertCercle(o ? "sous" : null)}
          label="Sous"
          value={sous}
          onValue={changeSous}
          saisieDirecte
          note="Une bourse de moins de 100 pièces est un petit objet : elle n'occupe aucune ligne d'inventaire."
        />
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
        </div>

        <div className="space-y-4 sm:space-y-5">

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
        </div>

        {/* Supprimer, en bas et discret : on revient à la table cent fois pour une
            suppression. Il n'a rien à faire à côté d'« Accueil ». */}
        <div className="flex justify-end border-t border-line/70 pt-4 lg:col-span-2">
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
