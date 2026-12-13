"use client";
import { useState, useTransition } from "react";
import { Check, Loader2, Mail, UserMinus } from "lucide-react";
import { toast } from "sonner";
import type { Player } from "@/app/actions/players";
import { changePlayerSheetUi, invitePlayerUi, resendInvitationUi, revokePlayerUi } from "@/app/actions/players-ui";
import { NO_AUTOFILL } from "@/lib/no-autofill";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

// "No sheet": Radix Select refuses an empty value
const NONE = "none";


// A network failure, before the action even answers
const OFFLINE = "Une erreur est survenue. Réessaie.";

/**
 * Les joueurs de la table, sur la page Réglages : changer la fiche d'un joueur, lui retirer
 * l'accès, renvoyer l'invitation, inviter. Ceux qui ne sont jamais venus passent en tête :
 * c'est pour eux qu'on ouvre la page.
 */
export function PlayersPanel({ players, sheets }: { players: Player[]; sheets: SheetOption[] }) {
  const free = sheets.filter((s) => !s.userId);
  const ordered = [...players.filter((p) => !p.joined), ...players.filter((p) => p.joined)];

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-3">
        <h2 className="font-cairn text-2xl leading-none">Joueurs</h2>
        <div className="h-px flex-1 bg-line" />
      </div>

      {players.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun joueur invité pour l&apos;instant.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {ordered.map((p) => (
            <li key={p.id}>
              <PlayerCard player={p} free={free} />
            </li>
          ))}
        </ul>
      )}

      <InviteForm free={free} />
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
      const res = await invitePlayerUi(email, sheetValue === NONE ? null : sheetValue).catch(() => null);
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
            <Label htmlFor="invite-email">Inviter un joueur : son adresse e-mail</Label>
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
            <Select value={sheetValue} onValueChange={setSheet}>
              <SelectTrigger id="invite-sheet" className="h-11 w-full min-w-0 text-base">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {free.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name || "Sans nom"}
                  </SelectItem>
                ))}
                <SelectItem value={NONE}>Aucune, il la créera</SelectItem>
              </SelectContent>
            </Select>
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
      const res = await changePlayerSheetUi(player.id, next === NONE ? null : next).catch(() => null);
      if (!res || !res.ok) toast.error(res?.error ?? OFFLINE);
      else toast.success(next === NONE ? "Fiche détachée." : "Fiche rattachée.");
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
    <Card className={cn("h-full gap-2 p-3", pending && "opacity-70")}>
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
          <Select value={current ?? NONE} disabled={pending} onValueChange={onSheetChange}>
            <SelectTrigger id={`sheet-${player.id}`} className="h-11 w-full min-w-0 text-base">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {current && <SelectItem value={current}>{player.characterName || "Sans nom"}</SelectItem>}
              {free.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name || "Sans nom"}
                </SelectItem>
              ))}
              <SelectItem value={NONE}>Aucune fiche</SelectItem>
            </SelectContent>
          </Select>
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
