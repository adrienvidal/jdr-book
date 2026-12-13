import { describe, expect, test, vi } from "vitest";

const players = vi.hoisted(() => ({
  invitePlayer: vi.fn(),
  assignCharacter: vi.fn(),
  revokePlayer: vi.fn(),
}));
vi.mock("@/app/actions/players", () => players);
vi.mock("./players", () => players);
vi.mock("@/lib/viewer", () => ({ DENIED: "Accès refusé" }));

import { changePlayerSheetUi, invitePlayerUi, revokePlayerUi } from "./players-ui";

describe("players-ui", () => {
  test("returns the action's value", async () => {
    players.invitePlayer.mockResolvedValueOnce({ emailSent: false });
    expect(await invitePlayerUi("a@b.c", null)).toEqual({ ok: true, value: { emailSent: false } });
  });

  test("passes the French refusal to the MJ as a value", async () => {
    players.invitePlayer.mockRejectedValueOnce(new Error("Adresse déjà invitée"));
    expect(await invitePlayerUi("a@b.c", null)).toEqual({ ok: false, error: "Adresse déjà invitée" });
    players.revokePlayer.mockRejectedValueOnce(new Error("Accès refusé"));
    expect(await revokePlayerUi("u")).toEqual({ ok: false, error: "Accès refusé" });
  });

  test("hides any other error message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    players.invitePlayer.mockRejectedValueOnce(new Error("connect ECONNREFUSED 10.0.0.1:5432"));
    expect(await invitePlayerUi("a@b.c", null)).toEqual({ ok: false, error: "Une erreur est survenue. Réessaie." });
  });

  test("frees the current sheet before attaching the next", async () => {
    players.assignCharacter.mockReset().mockResolvedValue(undefined);
    expect(await changePlayerSheetUi("u", "old", "new")).toEqual({ ok: true, value: undefined });
    expect(players.assignCharacter.mock.calls).toEqual([["old", null], ["new", "u"]]);
  });
});
