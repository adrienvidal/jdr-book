"use server";
// Local role switch: lists the accounts of the local base and hands out a sign-in code without email.
// Refused everywhere but local development (isLocalDev), so a deployed site never skips the email code.
import { auth } from "@/lib/better-auth";
import { isLocalDev } from "@/lib/local-dev";
import { prisma } from "@/lib/prisma";
import { DENIED } from "@/lib/viewer";

export type DevAccount = { email: string; role: string; character: string | null };

function requireLocalDev(): void {
  if (!isLocalDev()) throw new Error(DENIED);
}

export async function listDevAccounts(): Promise<DevAccount[]> {
  requireLocalDev();
  const users = await prisma.user.findMany({
    select: { email: true, role: true, character: { select: { name: true } } },
    orderBy: { email: "asc" },
  });
  // The MJ first, then the players
  users.sort((a, b) => Number(b.role === "mj") - Number(a.role === "mj"));
  return users.map((u) => ({ email: u.email, role: u.role, character: u.character?.name ?? null }));
}

export async function devLoginCode(email: string): Promise<string> {
  requireLocalDev();
  if (!(await prisma.user.findUnique({ where: { email }, select: { id: true } }))) throw new Error(DENIED);
  return auth().api.createVerificationOTP({ body: { email, type: "sign-in" } });
}
