// Emails sent to players: the sign-in code and the invitation. Plain layout in parchment colours, inline
// styles only (mail clients drop the rest), no external image, always with a plain-text version.

export type Mail = { subject: string; text: string; html: string };

// Same colours as the app theme (globals.css)
const C = { parch: "#e8e1cd", card: "#f0ead9", ink: "#221d15", muted: "#6f6448", rust: "#8a3a2b", onRust: "#f4eede", border: "#8d7d55", rule: "#c9bd9c" };
const FONT = "font-family:Georgia,'Times New Roman',serif;";

// Every stored and compared address goes through this
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function escape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export type Sheet = { name: string; imageUrl: string | null };

type Content = {
  subject: string;
  title: string;
  lines: string[];
  code?: string;
  sheet?: Sheet;
  button?: { label: string; link: string };
  note: string;
  banner?: { url: string; alt: string };
};

// Parchemin layout (chosen on the design canvas): a card with an optional banner on top, the sheet the player
// gets, the button, a thin rule, then the note. Tables and inline styles only; every picture has an alt, so the
// email stays complete when a mail client hides pictures.
function layout(c: Content): string {
  const p = (s: string) => `<p style="margin:0 0 14px;${FONT}font-size:16px;line-height:1.5;color:${C.ink};">${escape(s)}</p>`;
  const banner = c.banner
    ? `<tr><td style="padding:0;"><img src="${escape(c.banner.url)}" alt="${escape(c.banner.alt)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:12px 12px 0 0;"></td></tr>\n`
    : "";
  const code = c.code
    ? `<div style="margin:20px 0;padding:16px 0;border:1px solid ${C.border};border-radius:8px;background:${C.parch};text-align:center;font-family:Menlo,Consolas,monospace;font-size:34px;font-weight:700;letter-spacing:0.3em;color:${C.ink};">${escape(c.code)}</div>`
    : "";
  const portrait = c.sheet?.imageUrl
    ? `<td width="76" style="padding:0 14px 0 0;vertical-align:middle;"><img src="${escape(c.sheet.imageUrl)}" alt="Portrait de ${escape(c.sheet.name)}" width="64" height="64" style="display:block;width:64px;height:64px;border:0;border-radius:8px;object-fit:cover;"></td>`
    : "";
  const sheet = c.sheet
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;border:1px solid ${C.rule};border-radius:8px;background:${C.parch};"><tr><td style="padding:12px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${portrait}<td style="vertical-align:middle;"><p style="margin:0;${FONT}font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:${C.muted};">Ta fiche</p><p style="margin:2px 0 0;${FONT}font-size:21px;font-weight:700;color:${C.ink};">${escape(c.sheet.name)}</p></td></tr></table></td></tr></table>`
    : "";
  const button = c.button
    ? `<p style="margin:8px 0 22px;"><a href="${escape(c.button.link)}" style="display:block;padding:14px 20px;border-radius:8px;background:${C.rust};${FONT}font-size:17px;font-weight:700;color:${C.onRust};text-align:center;text-decoration:none;">${escape(c.button.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(c.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.parch};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.parch};"><tr><td align="center" style="padding:28px 16px 32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 6px 14px;${FONT}font-size:13px;letter-spacing:0.14em;text-transform:uppercase;color:${C.muted};">Cairn JDR</td></tr>
<tr><td style="background:${C.card};border:1px solid ${C.border};border-radius:12px;padding:0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${banner}<tr><td style="padding:26px 22px 24px;">
<h1 style="margin:0 0 14px;${FONT}font-size:25px;line-height:1.2;color:${C.ink};">${escape(c.title)}</h1>
${c.lines.map(p).join("\n")}${code}${sheet}${button}
<div style="height:1px;line-height:1px;font-size:1px;background:${C.rule};margin:0 0 14px;">&nbsp;</div>
<p style="margin:0;${FONT}font-size:14px;line-height:1.5;color:${C.muted};">${escape(c.note)}</p>
</td></tr>
</table>
</td></tr>
<tr><td style="padding:16px 6px 0;${FONT}font-size:12px;line-height:1.5;color:${C.muted};">Cairn JDR · le carnet de ta table de jeu de rôle</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export function loginCodeMail(code: string): Mail {
  const subject = `${code} · ton code Cairn JDR`;
  const line = "Recopie ce code dans Cairn JDR pour ouvrir ton carnet.";
  const note = "Il reste valable 10 minutes. Si tu n'as rien demandé, ignore ce message : personne n'entre sans ce code.";
  return {
    subject,
    text: `${line}\n\n${code}\n\n${note}\n`,
    html: layout({ subject, title: "Ton code de connexion", lines: [line], code, note }),
  };
}

// bannerUrl: absolute address of the banner picture; sheet: the character the invitation gives, if any
// mj: the invitation goes to the game master (no sheet), with its own first line
export function inviteMail(link: string, opts: { bannerUrl?: string; sheet?: Sheet; mj?: boolean } = {}): Mail {
  const subject = "Tu es invité sur Cairn JDR";
  const first = opts.mj ? "Tu es le MJ de la table sur Cairn JDR." : "Ton MJ t'a ouvert un accès à Cairn JDR.";
  const lines = [first,"Si Cairn JDR est sur ton écran d'accueil, ouvre-le et entre ton adresse. Sinon, touche ce lien."];
  const note = "Tu recevras ensuite un code par e-mail pour entrer. Aucun mot de passe à retenir.";
  const sheetLine = opts.sheet ? `Ta fiche : ${opts.sheet.name}\n\n` : "";
  return {
    subject,
    text: `${lines.join("\n")}\n\n${sheetLine}${link}\n\n${note}\n`,
    html: layout({
      subject,
      title: "Bienvenue sur Cairn JDR",
      lines,
      sheet: opts.sheet,
      button: { label: "Ouvrir Cairn JDR", link },
      note,
      banner: opts.bannerUrl ? { url: opts.bannerUrl, alt: "Une silhouette encapuchonnée dans la brume" } : undefined,
    }),
  };
}
