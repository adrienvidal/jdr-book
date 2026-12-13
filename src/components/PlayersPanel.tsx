"use client";
import { useState, useTransition } from "react";
import { Check, ChevronDown, ChevronRight, Loader2, Mail, UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import type { Player } from "@/app/actions/players";
import { changePlayerSheetUi, invitePlayerUi, resendInvitationUi, revokePlayerUi } from "@/app/actions/players-ui";
import { NO_AUTOFILL } from "@/lib/no-autofill";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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

export type SheetOption = { id: string; name: string; userId: string | null };

const NONE = "";

const selectCls =
  "h-11 w-full min-w-0 rounded-md border border-input bg-transparent px-2 text-base shadow-xs outline-none " +
  "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

// A network failure, before the action even answers
const OFFLINE = "Une erreur est survenue. Réessaie.";

/**
 * Les joueurs de la table, sur la page MJ : inviter et rattacher une fiche en un
 * seul geste, changer la fiche d'un joueur, lui retirer l'accès, renvoyer l'invitation.
 * Rare à l'usage : repliée sur une ligne à chaque visite, qui signale les joueurs pas encore venus.
 */
export function PlayersPanel({ players, sheets }: { players: Player[]; sheets: SheetOption[] }) {
  const [open, setOpen] = useState(false);
  const free = sheets.filter((s) => !s.userId);
  const waiting = players.filter((p) => !p.joined).length;
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <section className="space-y-3">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="players-panel"
        className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-line/70 bg-card px-3.5 text-left transition-colors hover:bg-card/70 sm:px-4"
      >
        <Users className="size-5 shrink-0 text-moss" />
        <span className="font-cairn text-2xl leading-none">Joueurs</span>
        <span className="min-w-0 flex-1 text-sm text-muted-foreground">
          {players.length} joueur{players.length > 1 ? "s" : ""}
          {waiting > 0 && (
            <span className="font-semibold text-primary">
              {" · "}
              {waiting} jamais connecté{waiting > 1 ? "s" : ""}
            </span>
          )}
        </span>
        <span className="hidden text-sm text-muted-foreground sm:inline">{open ? "Replier" : "Gérer"}</span>
        <Chevron className="size-4 shrink-0 text-muted-foreground" />
      </button>

      {open && (
        <div id="players-panel" className="space-y-3">
          <InviteForm free={free} />

          {players.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun joueur invité pour l&apos;instant.</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {players.map((p) => (
                <li key={p.id}>
                  <PlayerCard player={p} free={free} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function InviteForm({ free }: { free: SheetOption[] }) {
  const [pending, start] = useTransition();
  // null = the default, the first free sheet: a player should never arrive without one.
  // A choice that is no longer free (just attached) falls back to that default too.
  const [sheet, setSheet] = useState<string | null>(null);
  const fallback = free[0]?.id ?? NONE;
  const sheetValue = sheet === NONE || free.some((s) => s.id === sheet) ? (sheet as string) : fallback;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get("inviteEmail") ?? "").trim().toLowerCase();
    if (!email) return;
    start(async () => {
      const res = await invitePlayerUi(email, sheetValue || null).catch(() => null);
      if (!res || !res.ok) {
        toast.error(res?.error ?? OFFLINE);
        return;
      }
      if (res.value.emailSent) toast.success(`Invitation envoyée à ${email}.`);
      else toast.warning("Invitation créée, mais l'e-mail n'est pas parti.", { duration: 8000 });
      form.reset();
      setSheet(null);
    });
  }

  return (
    <Card className="gap-3 p-3 sm:p-4">
      <form onSubmit={onSubmit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="invite-email">Adresse e-mail du joueur</Label>
            <Input
              {...NO_AUTOFILL}
              id="invite-email"
              name="inviteEmail"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              placeholder="joueur@exemple.fr"
              className="h-11 text-base"
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="invite-sheet">Sa fiche</Label>
            <select
              id="invite-sheet"
              value={sheetValue}
              onChange={(e) => setSheet(e.target.value)}
              className={selectCls}
            >
              {free.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name || "Sans nom"}
                </option>
              ))}
              <option value={NONE}>Aucune, il la créera</option>
            </select>
          </div>
        </div>
        <Button type="submit" size="lg" disabled={pending} className="h-11 w-full bg-moss text-moss-fg hover:bg-moss/90 sm:w-auto">
          {pending ? <Loader2 className="animate-spin" /> : <Mail />}
          {pending ? "Envoi…" : "Inviter"}
        </Button>
      </form>
    </Card>
  );
}

function PlayerCard({ player, free }: { player: Player; free: SheetOption[] }) {
  const [pending, start] = useTransition();
  const [resent, setResent] = useState(false);
  const current = player.characterId;

  function onSheetChange(next: string) {
    if (next === (current ?? NONE)) return;
    start(async () => {
      const res = await changePlayerSheetUi(player.id, next || null).catch(() => null);
      if (!res || !res.ok) toast.error(res?.error ?? OFFLINE);
      else toast.success(next ? "Fiche rattachée." : "Fiche détachée.");
    });
  }

  function onResend() {
    start(async () => {
      const res = await resendInvitationUi(player.id).catch(() => null);
      if (!res || !res.ok) toast.error(res?.error ?? OFFLINE);
      else if (!res.value.emailSent) toast.warning("L'e-mail n'est pas parti. Réessaie plus tard.", { duration: 8000 });
      else {
        setResent(true);
        toast.success(`Invitation renvoyée à ${player.email}.`);
      }
    });
  }

  function onRevoke() {
    start(async () => {
      const res = await revokePlayerUi(player.id).catch(() => null);
      if (!res || !res.ok) toast.error(res?.error ?? OFFLINE);
      else toast.success(`Accès retiré à ${player.email}.`);
    });
  }

  return (
    <Card className={cn("gap-2 p-3", pending && "opacity-70")}>
      <p className="break-all font-medium">{player.email}</p>
      {!player.joined && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">Jamais connecté</span>
          {resent ? (
            <span className="flex min-h-10 items-center gap-1.5 px-1 text-sm text-moss">
              <Check className="size-4" /> Invitation renvoyée
            </span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={onResend}
              className="h-10 px-2 text-sm font-semibold text-moss underline-offset-4 hover:bg-moss/10 hover:text-moss hover:underline"
            >
              <Mail /> Renvoyer l&apos;invitation
            </Button>
          )}
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1 space-y-1">
          <Label htmlFor={`sheet-${player.id}`} className="text-xs uppercase tracking-wide text-muted-foreground">
            Fiche
          </Label>
          <select
            id={`sheet-${player.id}`}
            value={current ?? NONE}
            disabled={pending}
            onChange={(e) => onSheetChange(e.target.value)}
            className={selectCls}
          >
            {current && <option value={current}>{player.characterName || "Sans nom"}</option>}
            {free.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name || "Sans nom"}
              </option>
            ))}
            <option value={NONE}>Aucune fiche</option>
          </select>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="lg"
              disabled={pending}
              className="h-11 shrink-0 self-end px-3 text-muted-foreground hover:text-destructive"
            >
              <UserMinus /> Retirer l&apos;accès
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Retirer l&apos;accès ?</AlertDialogTitle>
              <AlertDialogDescription>
                {player.email} ne pourra plus se connecter.
                {player.characterName ? ` La fiche « ${player.characterName} » reste, sans joueur.` : ""}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction onClick={onRevoke}>Retirer l&apos;accès</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Card>
  );
}
