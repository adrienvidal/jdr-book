import { describe, expect, it } from "vitest";
import { inviteMail, loginCodeMail, normalizeEmail } from "./emails";

describe("emails", () => {
  it("le code figure dans l'objet", () => {
    expect(loginCodeMail("482913").subject).toBe("482913 · ton code Carnet Cairn");
  });

  it("l'invitation porte le lien", () => {
    const url = "https://cairn.exemple.com/connexion?email=kezac%40gmail.com";
    const mail = inviteMail(url);
    expect(mail.subject).toBe("Tu es invité au Carnet Cairn");
    expect(mail.text).toContain(url);
  });

  it("l'invitation parle de l'écran d'accueil", () => {
    expect(inviteMail("https://cairn.exemple.com").text).toContain(
      "Si Cairn est sur ton écran d'accueil, ouvre-le et entre ton adresse. Sinon, touche ce lien.",
    );
  });

  it("normalizeEmail retire les espaces et met en minuscules", () => {
    expect(normalizeEmail(" Kezac@Gmail.com ")).toBe("kezac@gmail.com");
  });
});
