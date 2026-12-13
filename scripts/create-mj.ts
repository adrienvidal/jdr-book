// Creates the first MJ account (or confirms it exists). Idempotent. Usage: npm run mj -- <email>
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { normalizeEmail } from "../src/lib/emails";

const raw = process.argv[2];
if (!raw || !raw.includes("@")) {
  console.error("Usage : npm run mj -- <email>");
  process.exit(1);
}
const email = normalizeEmail(raw);
async function main() {
  await prisma.user.upsert({
    where: { email },
    create: { id: randomUUID(), email, name: email.split("@")[0], emailVerified: true, role: "mj" },
    update: { role: "mj", emailVerified: true },
  });
  console.log(`Compte MJ prêt : ${email}`);
}

main().finally(() => prisma.$disconnect());
