import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, BookOpen, Settings, Shield, Swords } from "lucide-react";
import { listCharacters } from "@/app/actions/characters";
import { getCampaign } from "@/app/actions/campaign";
import { listNotes } from "@/app/actions/notes";
import { listPlayers } from "@/app/actions/players";
import { uploadMjPortrait } from "@/app/actions/upload";
import { totalPotions, totalRepas, usedSlots, weaponSummary, type WeaponSummary } from "@/lib/inventory";
import { EtatBadge } from "@/components/EtatIcon";
import { DiceRoller } from "@/components/DiceRoller";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { AnimatedPortrait } from "@/components/AnimatedPortrait";
import { ANIMATED_MJ_PORTRAITS } from "@/lib/animated-portraits";
import { MjNotes } from "@/components/MjNotes";
import { MjTitleInput } from "@/components/MjTitleInput";
import { isMj } from "@/lib/permissions";
import { getViewer } from "@/lib/viewer";
import { PortraitUpload } from "@/components/PortraitUpload";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Meneur de jeu" };

export default async function MjPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/?login=1");
  // A player does not learn that this page exists
  if (!isMj(viewer)) notFound();
  const [characters, notes, campaign, players] = await Promise.all([
    listCharacters(),
    listNotes(),
    getCampaign(),
    listPlayers(),
  ]);

  const mjAnimatedSrc = ANIMATED_MJ_PORTRAITS[campaign.id];
  const nbCharacters = characters.length;
  const nbNotes = notes.length;
  const nbExhausted = characters.filter((c) => c.epuise).length;
  const nbWaiting = players.filter((p) => !p.joined).length;
  const settingsLabel =
    nbWaiting > 0
      ? `Réglages de la table · ${nbWaiting} joueur${nbWaiting > 1 ? "s" : ""} jamais connecté${nbWaiting > 1 ? "s" : ""}`
      : "Réglages de la table";

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pb-10 sm:px-6">
      {/* Hero plein écran (comme la fiche perso), décliné MJ */}
      <div className="relative left-1/2 right-1/2 -mx-[50vw] h-[26rem] w-screen overflow-hidden bg-ink sm:h-[30rem]">
        {/* Fond : portrait MJ adouci, remplit les bords */}
        <Image
          src={campaign.mjImageUrl || "/default-character.webp"}
          alt=""
          aria-hidden
          fill
          priority
          sizes="100vw"
          className="scale-105 object-cover blur-md"
        />
        <div className="absolute inset-0 bg-black/15" />

        {/* Portrait net, centré — animé si la campagne a une vidéo */}
        {mjAnimatedSrc ? (
          <AnimatedPortrait
            videoSrc={mjAnimatedSrc}
            imageUrl={campaign.mjImageUrl || "/default-character.webp"}
            alt="Meneur de jeu"
          />
        ) : (
          <div className="absolute inset-y-0 left-1/2 aspect-[9/16] -translate-x-1/2">
            <Image
              src={campaign.mjImageUrl || "/default-character.webp"}
              alt="Meneur de jeu"
              fill
              priority
              sizes="(max-width: 640px) 60vw, 280px"
              className="object-cover sepia-[.08]"
            />
          </div>
        )}

        {/* Barre du haut : Accueil */}
        <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/55 to-transparent">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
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
            <div className="flex items-center gap-2">
            {/* The table's tools during play: the book (and bestiary), the turn order */}
            <Link
              href="/mj/livre"
              className="flex h-11 items-center gap-2 rounded-full bg-ink/55 px-4 text-parch backdrop-blur-sm transition-colors hover:bg-ink/75"
            >
              <BookOpen className="size-[18px]" /> <span className="hidden sm:inline">Livre du MJ</span>
              <span className="sr-only sm:hidden">Livre du MJ</span>
            </Link>
            <Link
              href="/mj/combat"
              className="flex h-11 items-center gap-2 rounded-full bg-ink/55 px-4 text-parch backdrop-blur-sm transition-colors hover:bg-ink/75"
            >
              <Swords className="size-[18px]" /> <span className="hidden sm:inline">Combat</span>
              <span className="sr-only sm:hidden">Combat</span>
            </Link>
            {/* Rare gestures (players, invitations) live on their own page; the dot says when one is due */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/mj/reglages"
                  aria-label={settingsLabel}
                  className="relative flex size-11 items-center justify-center rounded-full bg-ink/55 text-parch outline-none backdrop-blur-sm transition-colors hover:bg-ink/75 focus-visible:ring-3 focus-visible:ring-parch/60"
                >
                  <Settings className="size-5" />
                  {nbWaiting > 0 && (
                    <span aria-hidden className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-[#d0634b] ring-2 ring-ink" />
                  )}
                </Link>
              </TooltipTrigger>
              <TooltipContent side="bottom" align="end">
                {settingsLabel}
              </TooltipContent>
            </Tooltip>
            </div>
          </div>
        </div>

        {/* Dégradé bas : identité MJ + bouton photo */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent pt-20">
          <div className="mx-auto flex max-w-5xl items-end justify-between gap-3 px-4 py-4 sm:px-6 sm:py-6">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-parch/70 sm:text-sm">
                <Shield className="size-4" /> Meneur de jeu
              </p>
              <MjTitleInput title={campaign.mjTitle} />
              <p className="mt-2 text-sm text-parch/80">
                {nbCharacters} personnage{nbCharacters > 1 ? "s" : ""}
                {nbExhausted > 0 && (
                  <span className="text-red-300">
                    {" · "}
                    {nbExhausted} épuisé{nbExhausted > 1 ? "s" : ""}
                  </span>
                )}
                {" · "}
                {nbNotes} note{nbNotes > 1 ? "s" : ""} secrète{nbNotes > 1 ? "s" : ""}
              </p>
            </div>
            <PortraitUpload
              action={uploadMjPortrait}
              label={null}
              size="icon"
              className="size-10 shrink-0 rounded-full border-0 bg-ink/60 text-parch shadow-md backdrop-blur-sm hover:bg-ink/80"
            />
          </div>
        </div>
      </div>

      <div className="mt-8 space-y-8 sm:mt-10 sm:space-y-10">
      <section>
        <div className="mb-4 flex items-center gap-3">
          <h2 className="font-cairn text-2xl leading-none">Personnages</h2>
          <div className="h-px flex-1 bg-line" />
        </div>

        {nbCharacters === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun personnage.</p>
        ) : (
          <>
            {/* Desktop : tableau */}
            <div className="hidden overflow-x-auto rounded-lg border border-line bg-card/60 md:block">
              <table className="w-full border-collapse text-sm [&_td]:px-3 [&_th]:px-3 [&_td:first-child]:pl-4 [&_th:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:last-child]:pr-4">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2.5 font-medium">Nom</th>
                    <th className="font-medium">PV</th>
                    <th className="font-medium">FOR</th>
                    <th className="font-medium">DEX</th>
                    <th className="font-medium">VOL</th>
                    <th className="font-medium">Armure</th>
                    <th className="font-medium">Sous</th>
                    <th className="font-medium">Potions</th>
                    <th className="font-medium">Rations</th>
                    <th className="font-medium">État</th>
                    <th className="font-medium">Slots</th>
                  </tr>
                </thead>
                <tbody>
                  {characters.map((c) => {
                    const armes = weaponSummary(c.items);
                    return (
                    <Fragment key={c.id}>
                    <tr
                      className={cn(
                        "border-b border-line/60 last:border-0",
                        armes.length > 0 && "border-b-0",
                        c.epuise && "bg-destructive/5",
                      )}
                    >
                      <td className="py-2">
                        <Link
                          href={`/character/${c.id}`}
                          className="group flex items-center gap-3"
                        >
                          <span className="relative size-9 shrink-0 overflow-hidden rounded border border-line bg-[#ddd2b4]">
                            <Image
                              src={c.imageUrl || "/default-character.webp"}
                              alt=""
                              fill
                              sizes="36px"
                              className="object-cover"
                            />
                          </span>
                          <span className="truncate font-medium text-primary group-hover:underline">
                            {c.name || "Sans nom"}
                          </span>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap tabular-nums">
                        <PvSur pv={c.pv} max={c.pvMax} />
                      </td>
                      <td className="tabular-nums">{c.force}</td>
                      <td className="tabular-nums">{c.dex}</td>
                      <td className="tabular-nums">{c.vol}</td>
                      <td className="tabular-nums">{c.armure}</td>
                      <td className="tabular-nums">{c.sous}</td>
                      <td className="tabular-nums">{orTiret(totalPotions(c.items))}</td>
                      <td className="tabular-nums">{orTiret(totalRepas(c.items))}</td>
                      <td>
                        {c.epuise ? (
                          <Badge variant="destructive">Épuisé</Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="tabular-nums">{usedSlots(c.items, c.fatigue)}/10</td>
                    </tr>
                    {armes.length > 0 && (
                      <tr className={cn("border-b border-line/60 last:border-0", c.epuise && "bg-destructive/5")}>
                        <td colSpan={11} className="pt-0 pb-2.5 !pl-16">
                          <Armes armes={armes} compact />
                        </td>
                      </tr>
                    )}
                    </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile : cartes empilées */}
            <div className="grid gap-3 md:hidden">
              {characters.map((c) => (
                <Card key={c.id} className="gap-2 p-3">
                  <div className="flex items-center gap-3">
                    <span className="relative size-11 shrink-0 overflow-hidden rounded border border-line bg-[#ddd2b4]">
                      <Image
                        src={c.imageUrl || "/default-character.webp"}
                        alt=""
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    </span>
                    <Link
                      href={`/character/${c.id}`}
                      className="min-w-0 flex-1 truncate font-cairn text-xl text-primary underline"
                    >
                      {c.name || "Sans nom"}
                    </Link>
                    {c.epuise && <Badge variant="destructive">Épuisé</Badge>}
                  </div>
                  <Separator />
                  <dl className="grid grid-cols-3 gap-y-2 text-sm tabular-nums">
                    <Stat label="PV" value={<PvSur pv={c.pv} max={c.pvMax} />} />
                    <Stat label="Slots" value={`${usedSlots(c.items, c.fatigue)}/10`} />
                    <Stat label="FOR" value={c.force} />
                    <Stat label="DEX" value={c.dex} />
                    <Stat label="VOL" value={c.vol} />
                    <Stat label="Armure" value={c.armure} />
                    <Stat label="Sous" value={c.sous} />
                    <Stat label="Potions" value={orTiret(totalPotions(c.items))} />
                    <Stat label="Rations" value={orTiret(totalRepas(c.items))} />
                  </dl>
                  {weaponSummary(c.items).length > 0 && (
                    <>
                      <Separator />
                      <div>
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">Armes</p>
                        <Armes armes={weaponSummary(c.items)} />
                      </div>
                    </>
                  )}
                </Card>
              ))}
            </div>
          </>
        )}
      </section>

        <MjNotes notes={notes} />
      </div>
      <DiceRoller />
    </main>
  );
}

/** Rien à compter : un tiret, pas un zéro qui se lit comme une valeur saisie. */
function orTiret(n: number) {
  return n > 0 ? n : <span className="text-muted-foreground">—</span>;
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

/** PV with the max as a marker: "6/9", or "6/?" while the player has not set it. */
function PvSur({ pv, max }: { pv: number; max: number | null }) {
  return (
    <>
      {pv}
      <span className="text-muted-foreground">/{max ?? "?"}</span>
    </>
  );
}

// Past this length a name may be cut on the table: the full name shows on hover
const LONG_NAME = 22;

/**
 * The weapons of a character, one line: name, attack die, state. A weapon without a die shows its name alone.
 * `compact` (desktop table): a long name is cut so the die stays next to it. On a phone card it wraps instead.
 */
function Armes({ armes, compact = false }: { armes: WeaponSummary[]; compact?: boolean }) {
  return (
    <ul aria-label="Armes" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm leading-6">
      {armes.map((w, i) => (
        <li key={i} className="inline-flex max-w-full min-w-0 items-center gap-1.5">
          <ArmeNom name={w.name || "Sans nom"} compact={compact} />
          {w.attaque && (
            <span className={cn("font-semibold tabular-nums", w.etat === "cassee" && "font-normal text-muted-foreground line-through")}>
              {w.attaque}
            </span>
          )}
          {w.count > 1 && <span className="text-muted-foreground">×{w.count}</span>}
          <EtatBadge etat={w.etat} />
        </li>
      ))}
    </ul>
  );
}

function ArmeNom({ name, compact }: { name: string; compact: boolean }) {
  if (!compact) return <span className="min-w-0 break-words">{name}</span>;
  const cut = <span className="max-w-[12rem] min-w-0 truncate">{name}</span>;
  if (name.length <= LONG_NAME) return cut;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{cut}</TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  );
}
