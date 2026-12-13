"use server";
// The players panel calls these, not players.ts directly. A production build replaces the message of an
// error thrown by a server action with a generic English text, so the French refusals meant for the MJ
// (« Adresse déjà invitée »…) are returned as values here. Any other error stays generic: its message
// could carry internal details.
import { DENIED } from "@/lib/viewer";
import { invitePlayer, resendInvitation, revokePlayer, setPlayerSheet } from "./players";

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

export async function resendInvitationUi(userId: string) {
  return wrap(() => resendInvitation(userId));
}

// One sheet per player: the server frees the current one and attaches the next in one transaction
export async function changePlayerSheetUi(userId: string, next: string | null) {
  return wrap(() => setPlayerSheet(userId, next));
}

export async function revokePlayerUi(userId: string) {
  return wrap(() => revokePlayer(userId));
}
