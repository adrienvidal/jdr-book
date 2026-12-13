import { describe, expect, it } from "vitest";
import { inviteMail, loginCodeMail, normalizeEmail } from "./emails";

describe("emails", () => {
  it("le code figure dans l'objet", () => {
    expect(loginCodeMail("482913").subject).toBe("482913 · ton code Cairn JDR");
  });

  it("l'invitation porte le lien", () => {
    const url = "https://cairn.exemple.com/connexion?email=kezac%40gmail.com";
    const mail = inviteMail(url);
    expect(mail.subject).toBe("Tu es invité sur Cairn JDR");
    expect(mail.text).toContain(url);
  });

  it("l'invitation parle de l'écran d'accueil", () => {
    expect(inviteMail("https://cairn.exemple.com").text).toContain(
      "Si Cairn JDR est sur ton écran d'accueil, ouvre-le et entre ton adresse. Sinon, touche ce lien.",
    );
  });

  it("l'invitation montre le bandeau et la fiche du joueur", () => {
    const mail = inviteMail("https://cairn.exemple.com", {
      bannerUrl: "https://cairn.exemple.com/email/capuche.jpg",
      sheet: { name: "Lotus <3", imageUrl: "https://r2.exemple.com/lotus.webp" },
    });
    expect(mail.html).toContain('src="https://cairn.exemple.com/email/capuche.jpg"');
    expect(mail.html).toContain('src="https://r2.exemple.com/lotus.webp"');
    expect(mail.html).toContain("Ta fiche");
    expect(mail.html).toContain("Lotus &lt;3");
    expect(mail.text).toContain("Ta fiche : Lotus <3");
  });

  it("une fiche sans portrait garde son nom, sans image", () => {
    const mail = inviteMail("https://cairn.exemple.com", { sheet: { name: "Kezac", imageUrl: null } });
    expect(mail.html).toContain("Kezac");
    expect(mail.html).not.toContain("<img");
  });

  it("l'invitation du MJ lui dit qu'il est MJ", () => {
    expect(inviteMail("https://cairn.exemple.com", { mj: true }).text).toContain("Tu es le MJ de la table sur Cairn JDR.");
    expect(inviteMail("https://cairn.exemple.com").text).not.toContain("Tu es le MJ");
  });

  it("sans fiche, pas d'encart « Ta fiche »", () => {
    expect(inviteMail("https://cairn.exemple.com").html).not.toContain("Ta fiche");
  });

  it("normalizeEmail retire les espaces et met en minuscules", () => {
    expect(normalizeEmail(" Kezac@Gmail.com ")).toBe("kezac@gmail.com");
  });
});
