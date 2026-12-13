import { describe, expect, test } from "vitest";
import { assertLocalDatabase, effectiveDbEnv } from "./local-db-guard";

const LOCAL = "postgresql://jdr:jdr@localhost:5433/jdr";

describe("assertLocalDatabase", () => {
  test("accepte localhost et 127.0.0.1", () => {
    expect(() => assertLocalDatabase({ DATABASE_URL: LOCAL, DIRECT_URL: "postgresql://jdr:jdr@127.0.0.1:5433/jdr" })).not.toThrow();
  });

  test("refuse une base distante, sans afficher l'URL", () => {
    const run = () => assertLocalDatabase({ DATABASE_URL: "postgresql://u:secret@ep-x-pooler.neon.tech/db", DIRECT_URL: LOCAL });
    expect(run).toThrow("Tests refusés : DATABASE_URL pointe vers ep-x-pooler.neon.tech");
    expect(run).not.toThrow(/secret/);
  });

  test("refuse un DIRECT_URL distant", () => {
    expect(() => assertLocalDatabase({ DATABASE_URL: LOCAL, DIRECT_URL: "postgresql://u:p@db.supabase.co:5432/postgres" })).toThrow(
      "DIRECT_URL pointe vers db.supabase.co",
    );
  });

  test("refuse une URL illisible", () => {
    expect(() => assertLocalDatabase({ DATABASE_URL: "pas une url", DIRECT_URL: LOCAL })).toThrow("DATABASE_URL illisible");
  });

  test("une variable absente ne bloque pas (aucune base n'est jointe)", () => {
    expect(() => assertLocalDatabase({})).not.toThrow();
  });
});

describe("effectiveDbEnv", () => {
  test("comme Prisma : le shell gagne sur .env, .env comble ce qui manque", () => {
    const env = effectiveDbEnv({ DATABASE_URL: "shell" }, { DATABASE_URL: "fichier", DIRECT_URL: "fichier-direct" });
    expect(env).toEqual({ DATABASE_URL: "shell", DIRECT_URL: "fichier-direct" });
  });
});
