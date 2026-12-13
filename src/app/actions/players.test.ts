import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", async () => (await import("@/test/viewer-session")).sessionMocks().headers);
vi.mock("@/lib/better-auth", async () => (await import("@/test/viewer-session")).sessionMocks().betterAuth);
vi.mock("@/lib/mail", () => ({ sendMail: vi.fn(async () => {}) }));

import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/mail";
import { cleanUsers, makeUser, signIn } from "@/test/viewer-session";
import { assignCharacter, invitePlayer, listPlayers, resendInvitation, revokePlayer, setPlayerSheet } from "@/app/actions/players";

const DENIED = "Accès refusé";
const RUN = `p10-${Date.now()}`;
const mail = (label: string) => `${RUN}-${label}@example.com`;
const sendMailMock = vi.mocked(sendMail);
let mj: string;
let joueur: string;
let snapshot: { characters: string[]; users: string[] };

async function makeCharacter(name: string): Promise<string> {
  return (await prisma.character.create({ data: { name } })).id;
}

beforeAll(async () => {
  snapshot = {
    characters: (await prisma.character.findMany({ select: { id: true } })).map((c) => c.id),
    users: (await prisma.user.findMany({ select: { id: true } })).map((u) => u.id),
  };
  mj = await makeUser("mj", "mj");
  joueur = await makeUser("joueur", "joueur");
});

beforeEach(() => {
  signIn(mj);
  sendMailMock.mockClear();
  sendMailMock.mockResolvedValue(undefined);
});

afterAll(async () => {
  await prisma.character.deleteMany({ where: { id: { notIn: snapshot.characters } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: RUN } } });
  await cleanUsers();
  await prisma.$disconnect();
});

describe("gestion des joueurs", () => {
  test("inviter crée un joueur et rattache sa fiche", async () => {
    const c = await makeCharacter("Inv1");
    const res = await invitePlayer(`  ${mail("A").toUpperCase()} `, c);
    expect(res).toEqual({ emailSent: true });
    const user = await prisma.user.findUniqueOrThrow({ where: { email: mail("a") } });
    expect(user.role).toBe("joueur");
    // Not verified until the first sign-in with a code: the MJ sees « Jamais connecté »
    expect(user.emailVerified).toBe(false);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: c } })).userId).toBe(user.id);
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const [to, m] = sendMailMock.mock.calls[0];
    expect(to).toBe(mail("a"));
    expect(m.subject).toBe("Tu es invité sur Cairn JDR");
    expect(m.text).toContain(`/?login=1&email=${encodeURIComponent(mail("a"))}`);
    // The invitation shows the banner hosted on the site and the player's sheet
    expect(m.html).toContain("/email/capuche.jpg");
    expect(m.text).toContain("Ta fiche : Inv1");
  });

  test("sans NEXT_PUBLIC_SITE_URL, le lien d'invitation prend le domaine de production Vercel", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("BETTER_AUTH_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "jdr.vercel.app");
    try {
      await invitePlayer(mail("vercel"), null);
    } finally {
      vi.unstubAllEnvs();
    }
    const [, m] = sendMailMock.mock.calls[0];
    expect(m.text).toContain(`https://jdr.vercel.app/?login=1&email=${encodeURIComponent(mail("vercel"))}`);
  });

  test("inviter deux fois la même adresse est refusé", async () => {
    await invitePlayer(mail("dup"), null);
    await expect(invitePlayer(`  ${mail("DUP")} `, null)).rejects.toThrow("Adresse déjà invitée");
  });

  test("on ne rattache pas une fiche qui a déjà un joueur", async () => {
    const c = await makeCharacter("Inv2");
    await invitePlayer(mail("b"), c);
    await expect(invitePlayer(mail("c"), c)).rejects.toThrow("Fiche déjà rattachée");
    expect(await prisma.user.findUnique({ where: { email: mail("c") } })).toBeNull();
  });

  test("un e-mail qui échoue garde le joueur", async () => {
    sendMailMock.mockRejectedValueOnce(new Error("smtp"));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await invitePlayer(mail("fail"), null)).toEqual({ emailSent: false });
    err.mockRestore();
    expect(await prisma.user.findUnique({ where: { email: mail("fail") } })).not.toBeNull();
  });

  test("assignCharacter rattache, déplace et détache", async () => {
    const c1 = await makeCharacter("As1");
    const c2 = await makeCharacter("As2");
    await assignCharacter(c1, joueur);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: c1 } })).userId).toBe(joueur);
    await expect(assignCharacter(c2, joueur)).rejects.toThrow("Ce joueur a déjà une fiche");
    await assignCharacter(c1, null);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: c1 } })).userId).toBeNull();
    await assignCharacter(c2, joueur);
    await expect(assignCharacter(c2, mj)).rejects.toThrow(DENIED);
    await assignCharacter(c2, null);
  });

  test("setPlayerSheet rattache, change de fiche en une fois et détache", async () => {
    const c1 = await makeCharacter("Set1");
    const c2 = await makeCharacter("Set2");
    const owner = async (id: string) => (await prisma.character.findUniqueOrThrow({ where: { id } })).userId;
    await setPlayerSheet(joueur, c1);
    expect(await owner(c1)).toBe(joueur);
    // The current sheet is read on the server: no need to free it first
    await setPlayerSheet(joueur, c2);
    expect(await owner(c1)).toBeNull();
    expect(await owner(c2)).toBe(joueur);
    await setPlayerSheet(joueur, c2);
    expect(await owner(c2)).toBe(joueur);
    await setPlayerSheet(joueur, null);
    expect(await owner(c2)).toBeNull();
  });

  test("setPlayerSheet refuse sans rien changer", async () => {
    const mine = await makeCharacter("SetMine");
    const taken = await makeCharacter("SetTaken");
    const other = await invitePlayer(mail("set-other"), taken).then(() =>
      prisma.user.findUniqueOrThrow({ where: { email: mail("set-other") }, select: { id: true } }),
    );
    await setPlayerSheet(joueur, mine);
    await expect(setPlayerSheet(joueur, taken)).rejects.toThrow("Fiche déjà rattachée");
    await expect(setPlayerSheet(joueur, "fiche-inexistante")).rejects.toThrow("Fiche introuvable");
    await expect(setPlayerSheet(mj, mine)).rejects.toThrow(DENIED);
    await expect(setPlayerSheet("compte-inexistant", null)).rejects.toThrow(DENIED);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: mine } })).userId).toBe(joueur);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: taken } })).userId).toBe(other.id);
    await setPlayerSheet(joueur, null);
  });

  test("listPlayers ne renvoie que les joueurs, triés", async () => {
    const c = await makeCharacter("Lst");
    await assignCharacter(c, joueur);
    const list = await listPlayers();
    expect(list.find((p) => p.id === mj)).toBeUndefined();
    const me = list.find((p) => p.id === joueur);
    expect(me).toMatchObject({ characterId: c, characterName: "Lst" });
    const emails = list.map((p) => p.email);
    expect(emails).toEqual([...emails].sort());
    await assignCharacter(c, null);
  });

  test("listPlayers dit si le joueur s'est déjà connecté", async () => {
    await invitePlayer(mail("new"), null);
    const fresh = await prisma.user.findUniqueOrThrow({ where: { email: mail("new") } });
    expect((await listPlayers()).find((p) => p.id === fresh.id)?.joined).toBe(false);
    // What Better Auth does on the first sign-in with a code
    await prisma.user.update({ where: { id: fresh.id }, data: { emailVerified: true } });
    expect((await listPlayers()).find((p) => p.id === fresh.id)?.joined).toBe(true);
  });

  test("renvoyer l'invitation envoie le même e-mail, avec la fiche du jour", async () => {
    const c = await makeCharacter("Renv");
    await invitePlayer(mail("renv"), null);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: mail("renv") } });
    await assignCharacter(c, user.id);
    sendMailMock.mockClear();
    expect(await resendInvitation(user.id)).toEqual({ emailSent: true });
    const [to, m] = sendMailMock.mock.calls[0];
    expect(to).toBe(mail("renv"));
    expect(m.subject).toBe("Tu es invité sur Cairn JDR");
    expect(m.text).toContain("Ta fiche : Renv");
    sendMailMock.mockRejectedValueOnce(new Error("smtp"));
    expect(await resendInvitation(user.id)).toEqual({ emailSent: false });
    await expect(resendInvitation(mj)).rejects.toThrow(DENIED);
  });

  test("retirer un joueur garde sa fiche", async () => {
    const c = await makeCharacter("Rev");
    await invitePlayer(mail("rev"), c);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: mail("rev") } });
    await prisma.session.create({ data: { id: `${RUN}-s`, token: `${RUN}-t`, userId: user.id, expiresAt: new Date(Date.now() + 1e6) } });
    await revokePlayer(user.id);
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: c } })).userId).toBeNull();
    await expect(revokePlayer(mj)).rejects.toThrow(DENIED);
  });

  test("un joueur ne gère pas les joueurs", async () => {
    signIn(joueur);
    await expect(listPlayers()).rejects.toThrow(DENIED);
    await expect(invitePlayer(mail("x"), null)).rejects.toThrow(DENIED);
    await expect(assignCharacter("x", null)).rejects.toThrow(DENIED);
    await expect(setPlayerSheet(joueur, null)).rejects.toThrow(DENIED);
    await expect(revokePlayer(mj)).rejects.toThrow(DENIED);
    await expect(resendInvitation(joueur)).rejects.toThrow(DENIED);
    expect(sendMailMock).not.toHaveBeenCalled();
  });
});
