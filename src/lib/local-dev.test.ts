import { describe, expect, test } from "vitest";
import { isLocalDev } from "./local-dev";

const LOCAL = "postgresql://jdr:jdr@localhost:5433/jdr";

describe("isLocalDev", () => {
  test("vrai hors Vercel, sur la base locale", () => {
    expect(isLocalDev({ DATABASE_URL: LOCAL })).toBe(true);
    expect(isLocalDev({ DATABASE_URL: "postgresql://jdr:jdr@127.0.0.1:5433/jdr" })).toBe(true);
  });

  test("faux sur Vercel, même avec une base locale", () => {
    expect(isLocalDev({ DATABASE_URL: LOCAL, VERCEL: "1" })).toBe(false);
  });

  test("faux sur une base distante ou illisible", () => {
    expect(isLocalDev({ DATABASE_URL: "postgresql://u:p@ep-x-pooler.neon.tech/db" })).toBe(false);
    expect(isLocalDev({ DATABASE_URL: "pas une url" })).toBe(false);
    expect(isLocalDev({})).toBe(false);
  });
});
