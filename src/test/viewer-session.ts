// Test helper: real users in the local base, a fake Better Auth session. The action tests mock
// `@/lib/better-auth` and `next/headers` with `sessionMocks()` so the real getViewer and guards run.
import { prisma } from "@/lib/prisma";

export const current: { userId: string | null } = { userId: null };

export function sessionMocks() {
  return {
    headers: { headers: async () => new Headers() },
    betterAuth: {
      auth: () => ({ api: { getSession: async () => (current.userId ? { user: { id: current.userId } } : null) } }),
    },
  };
}

const RUN = `vitest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const userIds: string[] = [];

// Creates a user row; the id doubles as the session's user id
export async function makeUser(label: string, role: string): Promise<string> {
  const id = `${RUN}-${label}`;
  await prisma.user.create({ data: { id, name: label, email: `${id}@example.com`, role } });
  userIds.push(id);
  return id;
}

export function signIn(userId: string | null) {
  current.userId = userId;
}

// Deletes the characters these users own, then the users (their characters were created by the tests)
export async function cleanUsers(): Promise<void> {
  await prisma.character.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}
