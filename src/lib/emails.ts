// Emails sent to players: the sign-in code and the invitation. Plain layout in parchment colours, inline
// styles only (mail clients drop the rest), no external image, always with a plain-text version.

export type Mail = { subject: string; text: string; html: string };

// Same colours as the app theme (globals.css)
const C = { parch: "#e8e1cd", card: "#f0ead9", ink: "#221d15", muted: "#6f6448", rust: "#8a3a2b", onRust: "#f4eede", border: "#8d7d55" };
const FONT = "font-family:Georgia,'Times New Roman',serif;";

// Every stored and compared address goes through this
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function escape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

type Content = { subject: string; title: string; lines: string[]; code?: string; button?: { label: string; link: string }; note: string };

function layout(c: Content): string {
  const p = (s: string) => `<p style="margin:0 0 14px;${FONT}font-size:16px;line-height:1.5;color:${C.ink};">${escape(s)}</p>`;
  const code = c.code
    ? `<div style="margin:20px 0;padding:16px 0;border:1px solid ${C.border};border-radius:8px;background:${C.parch};text-align:center;font-family:Menlo,Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:0.3em;color:${C.ink};">${escape(c.code)}</div>`
    : "";
  const button = c.button
    ? `<p style="margin:8px 0 6px;"><a href="${escape(c.button.link)}" style="display:inline-block;padding:12px 24px;border-radius:8px;background:${C.rust};${FONT}font-size:16px;font-weight:700;color:${C.onRust};text-decoration:none;">${escape(c.button.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(c.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.parch};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.parch};"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 4px 16px;${FONT}font-size:14px;letter-spacing:0.08em;text-transform:uppercase;color:${C.muted};">Carnet Cairn</td></tr>
<tr><td style="background:${C.card};border:1px solid ${C.border};border-radius:12px;padding:28px 26px;">
<h1 style="margin:0 0 16px;${FONT}font-size:22px;line-height:1.25;color:${C.ink};">${escape(c.title)}</h1>
${c.lines.map(p).join("\n")}${code}${button}
<p style="margin:20px 0 0;${FONT}font-size:13px;line-height:1.5;color:${C.muted};">${escape(c.note)}</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export function loginCodeMail(code: string): Mail {
  const subject = `${code} · ton code Carnet Cairn`;
  const line = "Recopie ce code dans Cairn pour ouvrir ton carnet.";
  const note = "Il reste valable 10 minutes. Si tu n'as rien demandé, ignore ce message : personne n'entre sans ce code.";
  return {
    subject,
    text: `${line}\n\n${code}\n\n${note}\n`,
    html: layout({ subject, title: "Ton code de connexion", lines: [line], code, note }),
  };
}

export function inviteMail(link: string): Mail {
  const subject = "Tu es invité au Carnet Cairn";
  const lines = ["Ton MJ t'a ouvert un accès au Carnet Cairn.", "Si Cairn est sur ton écran d'accueil, ouvre-le et entre ton adresse. Sinon, touche ce lien."];
  const note = "Tu recevras ensuite un code par e-mail pour entrer. Aucun mot de passe à retenir.";
  return {
    subject,
    text: `${lines.join("\n")}\n\n${link}\n\n${note}\n`,
    html: layout({ subject, title: "Bienvenue au Carnet Cairn", lines, button: { label: "Ouvrir le Carnet Cairn", link }, note }),
  };
}
