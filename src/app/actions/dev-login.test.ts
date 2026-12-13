import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";

vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-only-for-vitest-0123456789");
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

import { prisma } from "@/lib/prisma";
import { cleanUsers, makeUser } from "@/test/viewer-session";
import { devLoginCode, listDevAccounts } from "@/app/actions/dev-login";

const DENIED = "Accès refusé";
let email: string;

beforeAll(async () => {
  const id = await makeUser("dev-login", "joueur");
  email = (await prisma.user.findUniqueOrThrow({ where: { id } })).email;
});

afterEach(() => vi.unstubAllEnvs());

afterAll(async () => {
  await prisma.verification.deleteMany({ where: { identifier: { contains: email } } });
  await cleanUsers();
  await prisma.$disconnect();
});

describe("connexion rapide en local", () => {
  test("refusée sur Vercel", async () => {
    vi.stubEnv("VERCEL", "1");
    await expect(listDevAccounts()).rejects.toThrow(DENIED);
    await expect(devLoginCode(email)).rejects.toThrow(DENIED);
  });

  test("liste les comptes locaux", async () => {
    expect((await listDevAccounts()).map((a) => a.email)).toContain(email);
  });

  test("donne un code pour un compte existant, refuse une adresse inconnue", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-only-for-vitest-0123456789");
    expect(await devLoginCode(email)).toMatch(/^\d{6}$/);
    await expect(devLoginCode("inconnu@example.com")).rejects.toThrow(DENIED);
  });
});
