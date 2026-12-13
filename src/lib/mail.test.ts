import { afterEach, describe, expect, it, vi } from "vitest";
import { loginCodeMail } from "./emails";
import { sendMail } from "./mail";

describe("sendMail sans SMTP", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("MAIL_CONSOLE=1 affiche l'e-mail dans le terminal", async () => {
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("MAIL_CONSOLE", "1");
    vi.stubEnv("VERCEL", "");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await sendMail("a@example.com", loginCodeMail("123456"));
    expect(log).toHaveBeenCalledOnce();
  });

  it("MAIL_CONSOLE est ignoré sur Vercel : aucun code dans les logs", async () => {
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("MAIL_CONSOLE", "1");
    vi.stubEnv("VERCEL", "1");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await expect(sendMail("a@example.com", loginCodeMail("123456"))).rejects.toThrow();
    expect(log).not.toHaveBeenCalled();
  });
});
