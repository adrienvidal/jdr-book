"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireMj, DENIED } from "@/lib/viewer";
import { normalizeEmail, inviteMail } from "@/lib/emails";
import { sendMail } from "@/lib/mail";

export type Player = { id: string; email: string; characterId: string | null; characterName: string | null };

function refresh() {
  revalidatePath("/mj");
  revalidatePath("/table");
}

export async function listPlayers(): Promise<Player[]> {
  await requireMj();
  const users = await prisma.user.findMany({
    where: { role: "joueur" },
    orderBy: { email: "asc" },
    select: { id: true, email: true, character: { select: { id: true, name: true } } },
  });
  return users.map((u) => ({ id: u.id, email: u.email, characterId: u.character?.id ?? null, characterName: u.character?.name ?? null }));
}

// Creates the account and attaches the sheet in one transaction, then sends the invitation.
// A mail failure keeps the account: the result tells the UI so the MJ can pass the word himself.
export async function invitePlayer(rawEmail: string, characterId: string | null): Promise<{ emailSent: boolean }> {
  await requireMj();
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) throw new Error("NEXT_PUBLIC_SITE_URL manquant : invitation impossible");
  const email = normalizeEmail(rawEmail);
  if (!email.includes("@")) throw new Error("Adresse e-mail invalide");
  await prisma.$transaction(async (tx) => {
    if (await tx.user.findUnique({ where: { email }, select: { id: true } })) throw new Error("Adresse déjà invitée");
    const id = randomUUID();
    if (characterId) {
      const c = await tx.character.findUnique({ where: { id: characterId }, select: { userId: true } });
      if (!c) throw new Error("Fiche introuvable");
      if (c.userId) throw new Error("Fiche déjà rattachée");
    }
    await tx.user.create({ data: { id, email, name: email.split("@")[0], emailVerified: true, role: "joueur" } });
    if (characterId) await tx.character.update({ where: { id: characterId }, data: { userId: id } });
  });
  refresh();
  const link = `${site}/?login=1&email=${encodeURIComponent(email)}`;
  try {
    await sendMail(email, inviteMail(link));
    return { emailSent: true };
  } catch (e) {
    // Never log the link: it carries the address
    console.error("Invitation : e-mail non envoyé", e instanceof Error ? e.message : "erreur inconnue");
    return { emailSent: false };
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

// Deletes the account and its sessions; the sheet stays, without owner (onDelete SetNull)
export async function revokePlayer(userId: string): Promise<void> {
  await requireMj();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user || user.role !== "joueur") throw new Error(DENIED);
  await prisma.user.delete({ where: { id: userId } });
  refresh();
}
