"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireMj, DENIED } from "@/lib/viewer";
import { normalizeEmail, inviteMail, type Sheet } from "@/lib/emails";
import { sendMail } from "@/lib/mail";
import { siteUrl } from "@/lib/site-url";

// joined: the player has signed in at least once. Better Auth sets emailVerified on the first
// sign-in with a code, and an invitation creates the account without it.
export type Player = { id: string; email: string; joined: boolean; characterId: string | null; characterName: string | null };

function refresh() {
  revalidatePath("/mj");
  revalidatePath("/mj/reglages");
  revalidatePath("/table");
}

export async function listPlayers(): Promise<Player[]> {
  await requireMj();
  const users = await prisma.user.findMany({
    where: { role: "joueur" },
    orderBy: { email: "asc" },
    select: { id: true, email: true, emailVerified: true, character: { select: { id: true, name: true } } },
  });
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    joined: u.emailVerified,
    characterId: u.character?.id ?? null,
    characterName: u.character?.name ?? null,
  }));
}

// Creates the account and attaches the sheet in one transaction, then sends the invitation.
export async function invitePlayer(rawEmail: string, characterId: string | null): Promise<{ emailSent: boolean }> {
  await requireMj();
  const site = siteUrl();
  const email = normalizeEmail(rawEmail);
  if (!email.includes("@")) throw new Error("Adresse e-mail invalide");
  // The sheet shown in the invitation (name and portrait), read in the same transaction as the link
  const sheet = await prisma.$transaction(async (tx) => {
    if (await tx.user.findUnique({ where: { email }, select: { id: true } })) throw new Error("Adresse déjà invitée");
    const id = randomUUID();
    let found: Sheet | undefined;
    if (characterId) {
      const c = await tx.character.findUnique({ where: { id: characterId }, select: { userId: true, name: true, imageUrl: true } });
      if (!c) throw new Error("Fiche introuvable");
      if (c.userId) throw new Error("Fiche déjà rattachée");
      found = { name: c.name, imageUrl: c.imageUrl };
    }
    await tx.user.create({ data: { id, email, name: email.split("@")[0], emailVerified: false, role: "joueur" } });
    if (characterId) await tx.character.update({ where: { id: characterId }, data: { userId: id } });
    return found;
  });
  refresh();
  return { emailSent: await sendInvitation(site, email, sheet) };
}

// Sends the invitation again, with the sheet attached today. The account does not change.
export async function resendInvitation(userId: string): Promise<{ emailSent: boolean }> {
  await requireMj();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, role: true, character: { select: { name: true, imageUrl: true } } },
  });
  if (!user || user.role !== "joueur") throw new Error(DENIED);
  return { emailSent: await sendInvitation(siteUrl(), user.email, user.character ?? undefined) };
}

// A mail failure keeps the account: the result tells the UI so the MJ can pass the word himself.
async function sendInvitation(site: string, email: string, sheet: Sheet | undefined): Promise<boolean> {
  const link = `${site}/?login=1&email=${encodeURIComponent(email)}`;
  try {
    await sendMail(email, inviteMail(link, { bannerUrl: `${site}/email/capuche.jpg`, sheet }));
    return true;
  } catch (e) {
    // Never log the link: it carries the address
    console.error("Invitation : e-mail non envoyé", e instanceof Error ? e.message : "erreur inconnue");
    return false;
  }
}

// userId null detaches the sheet. One sheet per player, and only a joueur owns one.
export async function assignCharacter(characterId: string, userId: string | null): Promise<void> {
  await requireMj();
  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, character: { select: { id: true } } } });
    if (!user || user.role !== "joueur") throw new Error(DENIED);
    if (user.character && user.character.id !== characterId) throw new Error("Ce joueur a déjà une fiche");
  }
  const c = await prisma.character.findUnique({ where: { id: characterId }, select: { userId: true } });
  if (!c) throw new Error("Fiche introuvable");
  if (userId && c.userId && c.userId !== userId) throw new Error("Fiche déjà rattachée");
  await prisma.character.update({ where: { id: characterId }, data: { userId } });
  refresh();
}

// Gives a player this sheet (null: no sheet). The current sheet is read here, not trusted from the client,
// and freed in the same transaction as the attach, so a refusal or a crash leaves both sheets as they were.
export async function setPlayerSheet(userId: string, characterId: string | null): Promise<void> {
  await requireMj();
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { role: true, character: { select: { id: true } } } });
    if (!user || user.role !== "joueur") throw new Error(DENIED);
    if (characterId) {
      const c = await tx.character.findUnique({ where: { id: characterId }, select: { userId: true } });
      if (!c) throw new Error("Fiche introuvable");
      if (c.userId && c.userId !== userId) throw new Error("Fiche déjà rattachée");
    }
    const current = user.character?.id ?? null;
    if (current === characterId) return;
    if (current) await tx.character.update({ where: { id: current }, data: { userId: null } });
    if (characterId) await tx.character.update({ where: { id: characterId }, data: { userId } });
  });
  refresh();
}

// Deletes the account and its sessions; the sheet stays, without owner (onDelete SetNull)
export async function revokePlayer(userId: string): Promise<void> {
  await requireMj();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user || user.role !== "joueur") throw new Error(DENIED);
  await prisma.user.delete({ where: { id: userId } });
  refresh();
}
