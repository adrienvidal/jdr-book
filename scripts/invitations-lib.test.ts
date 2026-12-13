import { describe, expect, it } from "vitest";
import { parseList } from "./invitations-lib";

const chars = [
  { id: "c1", name: "Coltar le silencieux" },
  { id: "c2", name: "Lotus" },
  { id: "c3", name: "Elayne Trakand" },
];

describe("parseList", () => {
  it("lit le MJ et les joueurs, début de nom et casse ignorés", () => {
    const list = "# table\nContact@Viloris.io => coltar\n\nmj@ex.fr => MJ\nsarah@ex.fr => Lotus";
    expect(parseList(list, chars)).toEqual([
      { email: "contact@viloris.io", role: "joueur", characterId: "c1" },
      { email: "mj@ex.fr", role: "mj", characterId: null },
      { email: "sarah@ex.fr", role: "joueur", characterId: "c2" },
    ]);
  });

  it("refuse une fiche inconnue", () => {
    expect(() => parseList("a@ex.fr => MJ\nb@ex.fr => Kezac", chars)).toThrow("« Kezac » désigne 0 fiche(s)");
  });

  it("refuse une adresse en double", () => {
    expect(() => parseList("a@ex.fr => MJ\nA@ex.fr => Lotus", chars)).toThrow("adresse en double : a@ex.fr");
  });

  it("refuse une fiche donnée deux fois", () => {
    expect(() => parseList("a@ex.fr => MJ\nb@ex.fr => Lotus\nc@ex.fr => lot", chars)).toThrow("fiche donnée deux fois : Lotus");
  });

  it("exige un seul MJ", () => {
    expect(() => parseList("b@ex.fr => Lotus", chars)).toThrow("il faut exactement un MJ");
    expect(() => parseList("a@ex.fr => MJ\nb@ex.fr => mj", chars)).toThrow("il faut exactement un MJ");
  });

  it("refuse une adresse invalide et une ligne mal formée", () => {
    expect(() => parseList("a@ex.fr => MJ\npas-une-adresse => Lotus", chars)).toThrow("adresse invalide");
    expect(() => parseList("a@ex.fr => MJ\nb@ex.fr Lotus", chars)).toThrow("format attendu");
  });
});
