// Copies the players' data from Supabase to Neon, then checks the copy field by field.
// The source base is only ever read: its client is wrapped so that only fixed SELECT * queries are reachable.
// Reads are schema-agnostic (SELECT *): the source may lack columns added since (e.g. Character.userId).
// Those columns are not written and must stay null in the target, which the check verifies.
//
// Usage:
//   npm run migrate:neon                 copy Supabase → Neon (target must be empty), upload portraits to R2, then check
//   npm run migrate:neon -- --check      check only, nothing is written
//   npm run db:copie-locale              copy production → local Docker base (.env), portrait URLs unchanged, then check
//   npm run db:copie-locale -- --check   check the local copy only
//
// Variables. Importing @prisma/client loads .env into process.env (it never overrides a variable already set).
// The script parses .env.prod-source, .env.local and .env itself, without loading them into process.env.
//   default mode : SOURCE_DATABASE_URL = process.env, else .env.prod-source SOURCE_DATABASE_URL, else .env.prod-source DATABASE_URL.
//                    Its host must contain "supabase".
//                  TARGET_DATABASE_URL = process.env, else .env.prod-source TARGET_DATABASE_URL (Neon).
//                  R2_* (see src/lib/storage.ts) = process.env, else .env.prod-source, else .env.local, else .env.
//   --local      : source = DATABASE_URL of .env.prod-source, target = DATABASE_URL of .env (host must be localhost).
//                  Accounts are not copied: every Character.userId is written null, and the check ignores it.
//                  process.env is ignored for both, so a DATABASE_URL set in the shell has no effect.
// In every mode, a target whose host contains "supabase" is refused before any read or write.
// --allow-local-source lifts the "supabase" check on the source, for a rehearsal between two local bases only.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { Prisma, PrismaClient } from "@prisma/client";
import { uploadPortraitFile } from "../src/lib/storage";
import { LOCAL_IGNORED_FIELDS, assertTargetEmpty, assertTargetNotSupabase, diffRows, withoutOwners } from "./migrate-lib";

const ROOT = path.resolve(__dirname, "..");
const TABLES = ["Campaign", "Character", "Item", "Note"] as const;
type Table = (typeof TABLES)[number];
// Rows as Postgres returns them (SELECT *): the source schema may lag behind the Prisma schema.
type Row = Record<string, unknown>;
type Data = Record<Table, Row[]>;
const R2_KEYS = ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_ENDPOINT", "R2_BUCKET", "R2_PUBLIC_URL"];

const FLAGS = new Set(["--check", "--local", "--allow-local-source"]);
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const local = args.includes("--local");
const allowLocalSource = args.includes("--allow-local-source");

function readEnvFile(name: string): Record<string, string | undefined> {
  const file = path.join(ROOT, name);
  return existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
}

// host:port/database, to compare two URLs without their credentials.
function databaseKey(url: string): string {
  const u = new URL(url);
  return `${u.hostname}:${u.port || "5432"}${u.pathname}`;
}

function isLocalHost(url: string): boolean {
  return ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
}

// Reads every row of the 4 tables with SELECT *, so the read works whatever columns the base has.
// Raw results keep Postgres types: timestamp → Date, integer → number, boolean → boolean, null → null.
// Table names come from the fixed TABLES list, never from input.
async function readAll(client: PrismaClient): Promise<Data> {
  const [Campaign, Character, Item, Note] = await Promise.all(
    TABLES.map((table) => client.$queryRawUnsafe<Row[]>(`SELECT * FROM "${table}" ORDER BY "id"`)),
  );
  return { Campaign, Character, Item, Note };
}

// Target only (the target always has the current schema).
async function countAll(client: PrismaClient): Promise<Record<Table, number>> {
  const [Campaign, Character, Item, Note] = await Promise.all([
    client.campaign.count(),
    client.character.count(),
    client.item.count(),
    client.note.count(),
  ]);
  return { Campaign, Character, Item, Note };
}

// The source client stays inside this closure: the rest of the script can only read through it,
// with the fixed SELECT queries of readAll.
function readOnlySource(url: string) {
  const client = new PrismaClient({ datasourceUrl: url });
  return {
    readAll: () => readAll(client),
    disconnect: () => client.$disconnect(),
  };
}
type Source = ReturnType<typeof readOnlySource>;

function formatCounts(counts: Record<Table, number>): string {
  return TABLES.map((t) => `${t}=${counts[t]}`).join(" ");
}

function countRows(data: Data): Record<Table, number> {
  return { Campaign: data.Campaign.length, Character: data.Character.length, Item: data.Item.length, Note: data.Note.length };
}

function urlOf(row: Row | undefined, field: string): string | null {
  const value = row?.[field];
  return typeof value === "string" && value ? value : null;
}

function fileNameOf(url: string): string {
  return decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
}

// Downloads a portrait and uploads it to R2 under portraits/<same file name>. Returns the new URL.
async function copyPortrait(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Portrait illisible (${res.status}) : ${fileNameOf(url)}`);
  const blob = await res.blob();
  const contentType = res.headers.get("content-type") || blob.type || "application/octet-stream";
  return uploadPortraitFile(`portraits/${fileNameOf(url)}`, blob, contentType);
}

// Writes all rows in one transaction, ids and dates included (updatedAt passed explicitly so Prisma keeps it).
// Only the source columns are written: columns the source lacks (e.g. Character.userId) keep their default.
async function writeAll(target: PrismaClient, data: Data, emptyFirst: boolean): Promise<void> {
  await target.$transaction([
    ...(emptyFirst
      ? [target.item.deleteMany(), target.character.deleteMany(), target.note.deleteMany(), target.campaign.deleteMany()]
      : []),
    target.campaign.createMany({ data: data.Campaign as Prisma.CampaignCreateManyInput[] }),
    target.character.createMany({ data: data.Character as Prisma.CharacterCreateManyInput[] }),
    target.item.createMany({ data: data.Item as Prisma.ItemCreateManyInput[] }),
    target.note.createMany({ data: data.Note as Prisma.NoteCreateManyInput[] }),
  ]);
}

async function copy(source: Source, target: PrismaClient): Promise<void> {
  if (local) {
    const data = await source.readAll();
    // Accounts are not copied: sheets arrive without owner (Character.userId null)
    await writeAll(target, { ...data, Character: withoutOwners(data.Character) }, true);
    console.log(`Copie locale écrite : ${formatCounts(countRows(data))}`);
    return;
  }
  assertTargetEmpty(await countAll(target));
  const data = await source.readAll();
  // Portraits first: if one fails, nothing has been written to the target base yet.
  const newUrls = new Map<string, string>();
  const portraits = [...data.Character.map((c) => urlOf(c, "imageUrl")), ...data.Campaign.map((c) => urlOf(c, "mjImageUrl"))];
  for (const url of portraits) {
    if (url && !newUrls.has(url)) newUrls.set(url, await copyPortrait(url));
  }
  console.log(`Portraits copiés sur R2 : ${newUrls.size}`);
  const swap = (url: string | null) => (url ? (newUrls.get(url) ?? url) : null);
  await writeAll(
    target,
    {
      ...data,
      Character: data.Character.map((c) => ({ ...c, imageUrl: swap(urlOf(c, "imageUrl")) })),
      Campaign: data.Campaign.map((c) => ({ ...c, mjImageUrl: swap(urlOf(c, "mjImageUrl")) })),
    },
    false,
  );
  console.log(`Copie écrite : ${formatCounts(countRows(data))}`);
}

// Each source portrait must exist in the target under the same file name and answer HTTP 200.
async function checkPortraits(source: Data, target: Data): Promise<string[]> {
  type Pair = { label: string; from: string | null; to: string | null };
  const pairs: Pair[] = [
    ...source.Character.map((c) => ({
      label: `Character ${String(c.id)}.imageUrl`,
      from: urlOf(c, "imageUrl"),
      to: urlOf(target.Character.find((t) => t.id === c.id), "imageUrl"),
    })),
    ...source.Campaign.map((c) => ({
      label: `Campaign ${String(c.id)}.mjImageUrl`,
      from: urlOf(c, "mjImageUrl"),
      to: urlOf(target.Campaign.find((t) => t.id === c.id), "mjImageUrl"),
    })),
  ];
  const messages: string[] = [];
  for (const { label, from, to } of pairs) {
    if (!from && !to) continue;
    if (!from || !to || fileNameOf(from) !== fileNameOf(to)) {
      messages.push(`${label} : portrait différent (source ${from ? fileNameOf(from) : "aucun"}, cible ${to ? fileNameOf(to) : "aucun"})`);
      continue;
    }
    const res = await fetch(to);
    await res.body?.cancel();
    if (res.status !== 200) messages.push(`${label} : ${fileNameOf(to)} répond ${res.status}`);
  }
  return messages;
}

async function check(source: Source, target: PrismaClient): Promise<number> {
  const [from, to] = await Promise.all([source.readAll(), readAll(target)]);
  // Default mode: portrait URLs change (Supabase → R2), so they are checked apart. --local keeps them but drops
  // sheet owners (accounts are not copied): compare every field except userId.
  const ignore = local ? LOCAL_IGNORED_FIELDS : ["imageUrl", "mjImageUrl"];
  const messages = TABLES.flatMap((t) => diffRows(t, from[t], to[t], ignore));
  if (!local) messages.push(...(await checkPortraits(from, to)));
  console.log(`Source : ${formatCounts(countRows(from))}`);
  console.log(`Cible  : ${formatCounts(countRows(to))}`);
  for (const message of messages) console.log(`  ${message}`);
  console.log(messages.length <= 1 ? `${messages.length} différence` : `${messages.length} différences`);
  return messages.length === 0 ? 0 : 1;
}

async function main(): Promise<number> {
  for (const arg of args) if (!FLAGS.has(arg)) throw new Error(`Option inconnue : ${arg}`);
  const prodSource = readEnvFile(".env.prod-source");
  let sourceUrl: string | undefined;
  let targetUrl: string | undefined;
  if (local) {
    if (allowLocalSource) throw new Error("--allow-local-source ne sert qu'en mode par défaut");
    sourceUrl = prodSource.DATABASE_URL;
    targetUrl = readEnvFile(".env").DATABASE_URL;
    if (!sourceUrl || !targetUrl) throw new Error("DATABASE_URL manquant dans .env.prod-source ou .env");
    if (!isLocalHost(targetUrl)) throw new Error("--local : la cible (.env) doit être sur localhost");
  } else {
    sourceUrl = process.env.SOURCE_DATABASE_URL ?? prodSource.SOURCE_DATABASE_URL ?? prodSource.DATABASE_URL;
    targetUrl = process.env.TARGET_DATABASE_URL ?? prodSource.TARGET_DATABASE_URL;
    if (!sourceUrl || !targetUrl) throw new Error("SOURCE_DATABASE_URL ou TARGET_DATABASE_URL manquant");
    if (!allowLocalSource && !new URL(sourceUrl).hostname.includes("supabase")) {
      throw new Error("La source doit être la base Supabase (hôte contenant « supabase »)");
    }
    // R2 variables for uploadPortraitFile, which reads process.env.
    const files = [prodSource, readEnvFile(".env.local"), readEnvFile(".env")];
    for (const key of R2_KEYS) process.env[key] ??= files.map((f) => f[key]).find(Boolean);
  }
  assertTargetNotSupabase(targetUrl);
  if (databaseKey(sourceUrl) === databaseKey(targetUrl)) throw new Error("La source et la cible sont la même base");

  const source = readOnlySource(sourceUrl);
  const target = new PrismaClient({ datasourceUrl: targetUrl });
  try {
    console.log(`Mode : ${local ? "copie locale" : "Supabase → Neon"}${checkOnly ? " (vérification seule)" : ""}`);
    if (!checkOnly) await copy(source, target);
    return await check(source, target);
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
