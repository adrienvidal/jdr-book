import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uploadPortraitFile } from "./storage";

const ENV = {
  R2_ACCESS_KEY_ID: "fake-key",
  R2_SECRET_ACCESS_KEY: "fake-secret",
  R2_ENDPOINT: "https://acct.r2.cloudflarestorage.com",
  R2_BUCKET: "jdr",
  R2_PUBLIC_URL: "https://pub-abc.r2.dev/",
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
  fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const file = new Blob(["x"], { type: "image/webp" });

describe("uploadPortraitFile", () => {
  it("envoie au bon chemin et rend l'URL publique", async () => {
    const url = await uploadPortraitFile("portraits/a-1.webp", file, "image/webp");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const req = fetchMock.mock.calls[0][0] as Request;
    expect(req.method).toBe("PUT");
    expect(req.url).toBe("https://acct.r2.cloudflarestorage.com/jdr/portraits/a-1.webp");
    expect(req.headers.get("Content-Type")).toBe("image/webp");
    expect(req.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(url).toBe("https://pub-abc.r2.dev/portraits/a-1.webp");
  });

  it("R2_ENDPOINT accepté avec ou sans le bucket au bout", async () => {
    vi.stubEnv("R2_ENDPOINT", "https://acct.r2.cloudflarestorage.com/jdr");
    const url = await uploadPortraitFile("portraits/a-1.webp", file, "image/webp");
    const req = fetchMock.mock.calls[0][0] as Request;
    expect(req.url).toBe("https://acct.r2.cloudflarestorage.com/jdr/portraits/a-1.webp");
    expect(url).toBe("https://pub-abc.r2.dev/portraits/a-1.webp");
  });

  it("un refus de R2 lève une erreur", async () => {
    fetchMock.mockResolvedValue(new Response("denied", { status: 403 }));
    await expect(uploadPortraitFile("portraits/a-1.webp", file, "image/webp")).rejects.toThrow(/403/);
  });

  it("variables absentes : erreur claire", async () => {
    vi.stubEnv("R2_BUCKET", "");
    await expect(uploadPortraitFile("portraits/a-1.webp", file, "image/webp")).rejects.toThrow(
      "Stockage R2 non configuré",
    );
  });
});
