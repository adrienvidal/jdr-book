"use server";
// The players panel calls these, not players.ts directly. A production build replaces the message of an
// error thrown by a server action with a generic English text, so the French refusals meant for the MJ
// (« Adresse déjà invitée »…) are returned as values here. Any other error stays generic: its message
// could carry internal details.
import { DENIED } from "@/lib/viewer";
import { assignCharacter, invitePlayer, revokePlayer } from "./players";

export type UiResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const SHOWN = new Set([
  DENIED,
  "Adresse déjà invitée",
  "Adresse e-mail invalide",
  "Fiche déjà rattachée",
  "Fiche introuvable",
  "Ce joueur a déjà une fiche",
]);

async function wrap<T>(run: () => Promise<T>): Promise<UiResult<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (!SHOWN.has(message)) console.error("Action joueurs :", message || "erreur inconnue");
    return { ok: false, error: SHOWN.has(message) ? message : "Une erreur est survenue. Réessaie." };
  }
}

export async function invitePlayerUi(email: string, characterId: string | null) {
  return wrap(() => invitePlayer(email, characterId));
}

// One sheet per player: the current one is freed before the next is attached
export async function changePlayerSheetUi(userId: string, current: string | null, next: string | null) {
  return wrap(async () => {
    if (current) await assignCharacter(current, null);
    if (next) await assignCharacter(next, userId);
  });
}

export async function revokePlayerUi(userId: string) {
  return wrap(() => revokePlayer(userId));
}
