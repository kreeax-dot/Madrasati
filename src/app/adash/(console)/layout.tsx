import type { Metadata } from "next";
import { LogoMark } from "@/components/brand/Logo";
import { requireSuperAdmin } from "@/lib/auth";
import { APP_BUILD_LABEL } from "@/lib/version";
import { ConsoleNav } from "@/components/adash/ConsoleNav";
import { LogoutButton } from "@/components/nav/LogoutButton";

/**
 * Console super-admin.
 *
 * Contrairement au reste de l'app — qui est un PWA mobile contraint à
 * `max-w-md` — la console est pensée pour un écran d'ordinateur : c'est
 * l'outil de l'opérateur, pas celui de l'école. Barre latérale fixe à partir
 * de `lg`, navigation horizontale en dessous.
 */
export const metadata: Metadata = {
  title: "Console — Madrasati",
  // La console n'a rien à faire dans un index de moteur de recherche.
  robots: { index: false, follow: false, nocache: true },
};

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireSuperAdmin();

  return (
    <div className="min-h-dvh bg-papier lg:flex">
      <aside className="shrink-0 border-b border-slate-200 bg-white lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:block lg:py-5">
          <div className="flex min-w-0 items-center gap-2.5 lg:mb-1">
            <LogoMark size={32} />
            <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-texte-2">
              Console
            </p>
            <p className="truncate text-sm font-semibold text-slate-900">
              {profile.full_name}
            </p>
            <p className="mt-0.5 hidden text-[11px] text-slate-400 lg:block">
              {APP_BUILD_LABEL}
            </p>
            </div>
          </div>
          <div className="lg:hidden">
            <LogoutButton />
          </div>
        </div>

        <ConsoleNav />

        <div className="hidden px-3 pb-5 lg:block">
          <LogoutButton />
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 py-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
