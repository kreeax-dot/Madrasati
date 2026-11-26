import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PWARegister } from "@/components/PWARegister";
import { LanguageProvider } from "@/lib/i18n/LanguageProvider";
import { getServerLocale, serverDir } from "@/lib/i18n/server";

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
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#3563ff",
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
      <body className="min-h-dvh bg-slate-50 text-slate-900">
        <LanguageProvider initialLocale={locale}>{children}</LanguageProvider>
        <PWARegister />
      </body>
    </html>
  );
}
