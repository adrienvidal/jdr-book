// Copies the production data (Neon `main`) into the local Docker base, then checks the copy field by field.
// Production is only ever read: its client is wrapped so that only fixed SELECT * queries are reachable.
// Accounts are not copied: sheets arrive without owner (npm run comptes:locaux links them to local accounts).
//
// Usage:
//   npm run db:copie-locale              copy production → local base, then check (then comptes:locaux)
//   npm run db:copie-locale -- --check   check the local copy only, nothing is written
//
// Variables, read from the files without loading them into process.env (a shell variable has no effect):
//   source = NEON_MAIN_DIRECT of .env.neon (its host must be a Neon host)
//   target = DATABASE_URL of .env (its host must be localhost)
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { Prisma, PrismaClient } from "@prisma/client";
import { LOCAL_IGNORED_FIELDS, diffRows, withoutOwners } from "./copie-lib";

const ROOT = path.resolve(__dirname, "..");
const TABLES = ["Campaign", "Character", "Item", "Note"] as const;
type Table = (typeof TABLES)[number];
type Row = Record<string, unknown>;
type Data = Record<Table, Row[]>;

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");

function readEnvFile(name: string): Record<string, string | undefined> {
  const file = path.join(ROOT, name);
  return existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
}

// Reads every row of the 4 tables. Table names come from the fixed TABLES list, never from input.
async function readAll(client: PrismaClient): Promise<Data> {
  const [Campaign, Character, Item, Note] = await Promise.all(
    TABLES.map((table) => client.$queryRawUnsafe<Row[]>(`SELECT * FROM "${table}" ORDER BY "id"`)),
  );
  return { Campaign, Character, Item, Note };
}

// The production client stays inside this closure: the rest of the script can only read through it.
function readOnlySource(url: string) {
  const client = new PrismaClient({ datasourceUrl: url });
  return { readAll: () => readAll(client), disconnect: () => client.$disconnect() };
}

function counts(data: Data): string {
  return TABLES.map((t) => `${t}=${data[t].length}`).join(" ");
}

// Replaces the local rows in one transaction, ids and dates included.
async function writeAll(target: PrismaClient, data: Data): Promise<void> {
  await target.$transaction([
    target.item.deleteMany(),
    target.character.deleteMany(),
    target.note.deleteMany(),
    target.campaign.deleteMany(),
    target.campaign.createMany({ data: data.Campaign as Prisma.CampaignCreateManyInput[] }),
    target.character.createMany({ data: withoutOwners(data.Character) as Prisma.CharacterCreateManyInput[] }),
    target.item.createMany({ data: data.Item as Prisma.ItemCreateManyInput[] }),
    target.note.createMany({ data: data.Note as Prisma.NoteCreateManyInput[] }),
  ]);
}

async function main(): Promise<number> {
  for (const arg of args) if (arg !== "--check") throw new Error(`Option inconnue : ${arg}`);
  const sourceUrl = readEnvFile(".env.neon").NEON_MAIN_DIRECT;
  const targetUrl = readEnvFile(".env").DATABASE_URL;
  if (!sourceUrl || !targetUrl) throw new Error("NEON_MAIN_DIRECT (.env.neon) ou DATABASE_URL (.env) manquant");
  if (!new URL(sourceUrl).hostname.endsWith(".neon.tech")) throw new Error("La source doit être la base Neon de production");
  if (!["localhost", "127.0.0.1"].includes(new URL(targetUrl).hostname)) throw new Error("La cible (.env) doit être sur localhost");

  const source = readOnlySource(sourceUrl);
  const target = new PrismaClient({ datasourceUrl: targetUrl });
  try {
    const data = await source.readAll();
    if (!checkOnly) {
      await writeAll(target, data);
      console.log(`Copie locale écrite : ${counts(data)}`);
    }
    const local = await readAll(target);
    const messages = TABLES.flatMap((t) => diffRows(t, data[t], local[t], LOCAL_IGNORED_FIELDS));
    console.log(`Production : ${counts(data)}`);
    console.log(`Locale     : ${counts(local)}`);
    for (const message of messages) console.log(`  ${message}`);
    console.log(messages.length <= 1 ? `${messages.length} différence` : `${messages.length} différences`);
    return messages.length === 0 ? 0 : 1;
  } finally {
    await Promise.all([source.disconnect(), target.$disconnect()]);
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
