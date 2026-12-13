import { describe, expect, it } from "vitest";
import { canCreateCharacter, canDeleteCharacter, canEditCharacter, isMj, type Viewer } from "./permissions";

// One test per row of the spec table « Rôles : qui peut quoi »
const joueur: Viewer = { userId: "u1", email: "j@example.com", role: "joueur", characterId: "c1" };
const joueurSansFiche: Viewer = { ...joueur, userId: "u2", characterId: null };
const mj: Viewer = { userId: "u3", email: "mj@example.com", role: "mj", characterId: null };

describe("permissions", () => {
  it("seul le MJ est MJ", () => {
    expect(isMj(mj)).toBe(true);
    expect(isMj(joueur)).toBe(false);
  });

  it("un joueur modifie sa fiche", () => expect(canEditCharacter(joueur, "c1")).toBe(true));
  it("un joueur ne modifie pas la fiche d'un autre", () => expect(canEditCharacter(joueur, "c2")).toBe(false));
  it("un joueur sans fiche ne modifie aucune fiche", () => expect(canEditCharacter(joueurSansFiche, "c1")).toBe(false));
  it("le MJ modifie toutes les fiches", () => expect(canEditCharacter(mj, "c2")).toBe(true));

  it("un joueur qui a une fiche n'en crée pas d'autre", () => expect(canCreateCharacter(joueur)).toBe(false));
  it("un joueur sans fiche en crée une", () => expect(canCreateCharacter(joueurSansFiche)).toBe(true));
  it("le MJ crée des fiches", () => expect(canCreateCharacter(mj)).toBe(true));

  it("seul le MJ supprime une fiche", () => {
    expect(canDeleteCharacter(mj)).toBe(true);
    expect(canDeleteCharacter(joueur)).toBe(false);
    expect(canDeleteCharacter(joueurSansFiche)).toBe(false);
  });
});
