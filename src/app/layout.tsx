import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { PWARegister } from "@/components/PWARegister";
import { LanguageProvider } from "@/lib/i18n/LanguageProvider";
import { getServerLocale, serverDir } from "@/lib/i18n/server";

/**
 * La police de la charte : IBM Plex Sans et sa version arabe, dessinées
 * ensemble — même graisse, même rythme dans les deux écritures. Servies par
 * next/font depuis notre propre domaine : aucune requête vers Google au
 * chargement, et pas de saut de mise en page quand la police arrive.
 */
const plex = IBM_Plex_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-plex",
  display: "swap",
});
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Madrasati — School Manager",
  description: "Simple school management for parents, students, and staff.",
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
    <html
      lang={locale}
      dir={dir}
      className={`${plex.variable} ${plexArabic.variable}`}
    >
      <body className="min-h-dvh bg-papier font-sans text-texte">
        <LanguageProvider initialLocale={locale}>{children}</LanguageProvider>
        <PWARegister />
      </body>
    </html>
  );
}
