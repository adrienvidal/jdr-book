// Fills the LOCAL base with one MJ account and one player account per character, for the role switch on the
// local sign-in screen. Idempotent. Refuses any base that is not on this machine. Usage: npm run comptes:locaux
import { randomUUID } from "node:crypto";
import { assertLocalDatabase, effectiveDbEnv, readDotEnv } from "../src/test/local-db-guard";

assertLocalDatabase(effectiveDbEnv(process.env, readDotEnv(process.cwd())));

const MJ = "mj@local.test";

function slug(name: string): string {
  return name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "joueur";
}

async function main() {
  const { prisma } = await import("../src/lib/prisma");
  try {
    await prisma.user.upsert({
      where: { email: MJ },
      create: { id: randomUUID(), email: MJ, name: "MJ", emailVerified: true, role: "mj" },
      update: { role: "mj" },
    });
    console.log(`MJ      ${MJ}`);
    for (const c of await prisma.character.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, userId: true } })) {
      if (c.userId) {
        console.log(`déjà lié ${c.name}`);
        continue;
      }
      const email = `${slug(c.name)}@local.test`;
      const user = await prisma.user.upsert({
        where: { email },
        create: { id: randomUUID(), email, name: c.name, emailVerified: true, role: "joueur" },
        update: { role: "joueur" },
      });
      await prisma.character.update({ where: { id: c.id }, data: { userId: user.id } });
      console.log(`Joueur  ${email} -> ${c.name}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main();
