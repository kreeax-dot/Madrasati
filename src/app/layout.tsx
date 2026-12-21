import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PWARegister } from "@/components/PWARegister";
import { INSTALL_SCRIPT } from "@/lib/install-script";
import { LanguageProvider } from "@/lib/i18n/LanguageProvider";
import { getServerLocale, serverDir } from "@/lib/i18n/server";

/**
 * La police de la charte : IBM Plex Sans et sa version arabe, dessinées
 * ensemble — même graisse, même rythme dans les deux écritures.
 *
 * Fichiers EMBARQUÉS (paquets @fontsource), pas next/font/google : la v40
 * a d'abord échoué sur Vercel parce que la compilation téléchargeait la
 * police chez Google et que cette étape a planté. Une police dans le dépôt
 * ne dépend d'aucun service au moment du build, et elle est servie depuis
 * notre propre domaine — rien n'est demandé à Google à l'ouverture.
 * Graisses 400, 500, 600. Chaque fichier déclare ses plages de caractères
 * (`unicode-range`) : le navigateur ne télécharge que les sous-ensembles
 * qu'il affiche réellement — latin, accents, arabe.
 */
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
// v51 — la nouvelle direction artistique : 700 pour les boutons « autocollant »,
// Nunito (titres arrondis, latin seulement) et Plex Mono (codes d'accès).
// Chargées à la demande grâce à unicode-range : une page qui ne les affiche
// pas ne les télécharge pas.
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "@fontsource/nunito/800.css";
import "@fontsource/nunito/900.css";
import "@fontsource/nunito/900-italic.css";
import "@fontsource/ibm-plex-mono/500.css";

export const metadata: Metadata = {
  title: "Madrasati",
  description: "L'application de communication pour les écoles.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Madrasati",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#FAF8F3",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // lang + dir are resolved ON THE SERVER from the locale cookie. Before,
  // `lang="fr"` was hardcoded and `dir` was only set by a client effect
  // after hydration — so an Arabic user got a full LTR first paint and
  // then a visible flip to RTL. Rendering both here removes the jump and
  // means the very first visit is already Arabic + RTL.
  const locale = getServerLocale();
  const dir = serverDir();

  return (
    <html lang={locale} dir={dir}>
      <body className="min-h-dvh bg-papier font-sans text-texte">
        {/* Garde la demande d'installation du navigateur (lib/install.ts). */}
        <script dangerouslySetInnerHTML={{ __html: INSTALL_SCRIPT }} />
        <LanguageProvider initialLocale={locale}>{children}</LanguageProvider>
        <PWARegister />
      </body>
    </html>
  );
}
