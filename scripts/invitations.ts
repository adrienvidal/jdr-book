// Resets the table's accounts from a list, then sends the invitations.
// Usage: npm run invitations -- <file> [--go] [--seulement a@x.fr,b@y.fr]
//   without --go: shows the plan, writes nothing, sends nothing.
//   --go: in one transaction, deletes every account absent from the list, creates or updates the listed ones,
//         links each player to its sheet; then sends the invitations (only to --seulement when given).
// Running it again with the same list changes nothing in the base: use --go --seulement to send the rest.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";
import { inviteMail } from "../src/lib/emails";
import { sendMail } from "../src/lib/mail";
import { siteUrl } from "../src/lib/site-url";
import { parseList } from "./invitations-lib";

const args = process.argv.slice(2);
const file = args[0]?.startsWith("--") ? undefined : args[0];
const go = args.includes("--go");
const onlyArg = args.includes("--seulement") ? args[args.indexOf("--seulement") + 1] : null;
if (!file) {
  console.error("Usage : npm run invitations -- <fichier> [--go] [--seulement a@x.fr,b@y.fr]");
  process.exit(1);
}

async function main() {
  const site = siteUrl();
  const characters = await prisma.character.findMany({ select: { id: true, name: true, imageUrl: true, userId: true }, orderBy: { name: "asc" } });
  const users = await prisma.user.findMany({ select: { id: true, email: true, role: true } });
  const entries = parseList(readFileSync(file as string, "utf8"), characters);
  const only = onlyArg ? onlyArg.split(",").map((e) => e.trim().toLowerCase()) : null;
  for (const e of only ?? []) if (!entries.some((x) => x.email === e)) throw new Error(`--seulement : ${e} n'est pas dans la liste`);

  const listed = new Set(entries.map((e) => e.email));
  const sheetName = (id: string | null) => characters.find((c) => c.id === id)?.name ?? "—";
  console.log(`Base : ${new URL(process.env.DATABASE_URL!).host}`);
  console.log(`Site des liens : ${site}\n`);
  console.log("Comptes supprimés :");
  for (const u of users.filter((u) => !listed.has(u.email))) console.log(`  - ${u.email} (${u.role})`);
  console.log("Comptes de la table :");
  for (const e of entries) {
    const before = users.find((u) => u.email === e.email);
    let state = "inchangé";
    if (!before) state = "créé";
    else if (before.role !== e.role) state = `rôle ${before.role} → ${e.role}`;
    console.log(`  - ${e.email} : ${e.role === "mj" ? "MJ" : sheetName(e.characterId)} (${state})`);
  }
  const free = characters.filter((c) => !entries.some((e) => e.characterId === c.id));
  if (free.length) console.log(`Fiches sans joueur : ${free.map((c) => c.name).join(", ")}`);
  const recipients = entries.filter((e) => !only || only.includes(e.email));
  console.log(`Invitations envoyées à : ${recipients.map((e) => e.email).join(", ")}`);

  if (!go) {
    console.log("\nMode essai : rien n'est écrit ni envoyé. Ajouter --go pour appliquer.");
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.deleteMany({ where: { email: { notIn: [...listed] } } });
    const ids = new Map<string, string>();
    for (const e of entries) {
      const before = users.find((u) => u.email === e.email);
      if (!before) {
        const id = randomUUID();
        await tx.user.create({ data: { id, email: e.email, name: e.email.split("@")[0], emailVerified: false, role: e.role } });
        ids.set(e.email, id);
        continue;
      }
      ids.set(e.email, before.id);
      if (before.role !== e.role) {
        await tx.user.update({ where: { id: before.id }, data: { role: e.role } });
        // An open session keeps no trace of the old role
        await tx.session.deleteMany({ where: { userId: before.id } });
      }
    }
    await tx.character.updateMany({ data: { userId: null } });
    for (const e of entries) if (e.characterId) await tx.character.update({ where: { id: e.characterId }, data: { userId: ids.get(e.email) } });
  });
  console.log("\nBase mise à jour.");

  let failed = 0;
  for (const e of recipients) {
    const c = characters.find((x) => x.id === e.characterId);
    const link = `${site}/?login=1&email=${encodeURIComponent(e.email)}`;
    const mail = inviteMail(link, { bannerUrl: `${site}/email/capuche.jpg`, sheet: c ? { name: c.name, imageUrl: c.imageUrl } : undefined, mj: e.role === "mj" });
    try {
      await sendMail(e.email, mail);
      console.log(`  envoyé : ${e.email}`);
    } catch (err) {
      failed++;
      console.log(`  ÉCHEC : ${e.email} (${err instanceof Error ? err.message : "erreur inconnue"})`);
    }
  }
  if (failed) {
    console.log(`\n${failed} e-mail(s) en échec. Relancer avec --go --seulement <adresses> : la base ne bouge plus.`);
    process.exitCode = 1;
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
