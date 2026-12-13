// Emails sent from SMTP_USER through Google Workspace SMTP (SMTP_PASS: app password). Without SMTP_PASS in
// development, or with MAIL_CONSOLE=1 (a script or local build aimed at the local base), the email prints in
// the terminal instead. MAIL_CONSOLE is ignored on Vercel, so a stray variable never puts codes in its logs.
import nodemailer from "nodemailer";
import type { Mail } from "./emails";

export async function sendMail(to: string, mail: Mail): Promise<void> {
  const user = process.env.SMTP_USER;
  // Google shows the app password in four groups: strip the spaces copied with it
  const pass = process.env.SMTP_PASS?.replace(/\s/g, "");
  if (!user || !pass) {
    if (process.env.NODE_ENV === "development" || (process.env.MAIL_CONSOLE === "1" && !process.env.VERCEL)) {
      console.log(`\n[e-mail non envoyé, pas de SMTP] à ${to} : ${mail.subject}\n${mail.text}\n`);
      return;
    }
    throw new Error("SMTP_USER ou SMTP_PASS manquant : e-mail impossible");
  }
  const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  await transport.sendMail({ from: `Carnet Cairn <${user}>`, to, subject: mail.subject, text: mail.text, html: mail.html });
}
