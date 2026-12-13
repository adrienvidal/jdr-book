// Tests write to the database: they must only ever reach the local Docker base.
// Prisma reads DATABASE_URL and DIRECT_URL from process.env, and fills the missing ones from .env
// (a variable already set in the shell wins). The guard computes the same values and checks their host.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

const KEYS = ["DATABASE_URL", "DIRECT_URL"] as const;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
type DbEnv = Partial<Record<(typeof KEYS)[number], string>>;

export function effectiveDbEnv(shell: Record<string, string | undefined>, file: Record<string, string | undefined>): DbEnv {
  const env: DbEnv = {};
  for (const key of KEYS) {
    const value = shell[key] !== undefined ? shell[key] : file[key];
    if (value !== undefined) env[key] = value;
  }
  return env;
}

// Throws before any test when a URL points elsewhere than this machine. Only the host is shown, never the URL.
export function assertLocalDatabase(env: DbEnv): void {
  for (const key of KEYS) {
    const value = env[key];
    if (!value) continue;
    let host: string;
    try {
      host = new URL(value).hostname;
    } catch {
      throw new Error(`Tests refusés : ${key} illisible. Les tests n'utilisent que la base locale (localhost).`);
    }
    if (!LOCAL_HOSTS.has(host)) {
      throw new Error(`Tests refusés : ${key} pointe vers ${host}. Les tests n'utilisent que la base locale (localhost ou 127.0.0.1).`);
    }
  }
}

export function readDotEnv(root: string): Record<string, string | undefined> {
  const file = path.join(root, ".env");
  return existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
}
