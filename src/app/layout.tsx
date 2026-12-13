import type { Metadata, Viewport } from "next";
import { Pirata_One, EB_Garamond } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DevRoleBar } from "@/components/DevRoleBar";
import { findSiteUrl } from "@/lib/site-url";

// URL de base pour les liens absolus des cartes de partage (Open Graph).
// Même source que les liens d'invitation (src/lib/site-url.ts), localhost en dev.
const siteUrl = findSiteUrl() ?? "http://localhost:3000";

const cairnDisplay = Pirata_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-cairn-display",
  display: "swap",
});

const cairnBody = EB_Garamond({
  subsets: ["latin"],
  variable: "--font-cairn-body",
  display: "swap",
});

const description =
  "Cairn JDR : fiches de personnage et interface meneur de jeu pour votre table de jeu de rôle.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Cairn JDR",
    template: "%s · Cairn JDR",
  },
  description,
  applicationName: "Cairn JDR",
  // App privée réservée à une table : on n'apparaît pas dans les moteurs.
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    siteName: "Cairn JDR",
    locale: "fr_FR",
    url: "/",
    title: "Cairn JDR",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Cairn JDR",
    description,
  },
  appleWebApp: {
    capable: true,
    title: "Cairn JDR",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#e8e1cd",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${cairnDisplay.variable} ${cairnBody.variable} h-full`}>
      <body className="min-h-full" suppressHydrationWarning>
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
        <Toaster />
        <DevRoleBar />
      </body>
    </html>
  );
}
