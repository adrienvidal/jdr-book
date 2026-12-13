import { afterEach, describe, expect, test, vi } from "vitest";
import { findSiteUrl, siteUrl } from "./site-url";

function setEnv(site: string, auth: string, vercel: string) {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", site);
  vi.stubEnv("BETTER_AUTH_URL", auth);
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", vercel);
}

afterEach(() => vi.unstubAllEnvs());

describe("siteUrl", () => {
  test("NEXT_PUBLIC_SITE_URL d'abord", () => {
    setEnv("https://cairn.example.com", "https://auth.example.com", "jdr.vercel.app");
    expect(siteUrl()).toBe("https://cairn.example.com");
  });

  test("puis BETTER_AUTH_URL", () => {
    setEnv("", "https://auth.example.com", "jdr.vercel.app");
    expect(siteUrl()).toBe("https://auth.example.com");
  });

  test("puis le domaine de production Vercel, en https", () => {
    setEnv("", "", "jdr.vercel.app");
    expect(siteUrl()).toBe("https://jdr.vercel.app");
  });

  test("sans barre finale", () => {
    setEnv("https://cairn.example.com/", "", "");
    expect(siteUrl()).toBe("https://cairn.example.com");
  });

  test("aucune variable : findSiteUrl rend null, siteUrl lève une erreur", () => {
    setEnv("", "", "");
    expect(findSiteUrl()).toBeNull();
    expect(() => siteUrl()).toThrow("URL du site inconnue");
  });
});
