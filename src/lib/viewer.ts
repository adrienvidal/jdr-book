// Who is calling, read on the server. Every server action starts with one of the require* guards below.
// The role and the character come from the user row, not from the session payload: a role change or a
// revoked account (row deleted, cookie still valid) applies at the next request.
import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "./better-auth";
import { prisma } from "./prisma";
import { canEditCharacter, isMj, toRole, type Viewer } from "./permissions";

export type { Role, Viewer } from "./permissions";

export const DENIED = "Accès refusé";

// Read once per render: the layout, the page and the actions share it
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const session = await auth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, role: true, character: { select: { id: true } } },
  });
  if (!user) return null;
  return { userId: user.id, email: user.email, role: toRole(user.role), characterId: user.character?.id ?? null };
});

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) throw new Error(DENIED);
  return viewer;
}

export async function requireMj(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!isMj(viewer)) throw new Error(DENIED);
  return viewer;
}

export async function requireCharacterAccess(characterId: string): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!canEditCharacter(viewer, characterId)) throw new Error(DENIED);
  return viewer;
}

// The item's character decides; an unknown item is refused like a forbidden one
export async function requireItemAccess(itemId: string): Promise<Viewer> {
  const viewer = await requireViewer();
  if (isMj(viewer)) return viewer;
  const item = await prisma.item.findUnique({ where: { id: itemId }, select: { characterId: true } });
  if (!item || !canEditCharacter(viewer, item.characterId)) throw new Error(DENIED);
  return viewer;
}
