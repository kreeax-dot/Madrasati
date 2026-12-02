"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { bottomItemsFor } from "./nav-items";
import type { UserRole } from "@/types/database";

/**
 * Barre de navigation du bas — téléphone uniquement.
 *
 * À partir de `lg` elle disparaît au profit de `SideNav` : sur un écran
 * d'ordinateur, une barre collée en bas de la fenêtre est loin du regard et
 * loin de la souris, et elle limite la navigation à cinq entrées.
 */
export function BottomNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const items = bottomItemsFor(role);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md bg-white/95 backdrop-blur shadow-nav safe-bottom lg:hidden">
      <ul
        className="grid px-2 pt-2"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map(({ href, key, icon: Icon }) => {
          const label = t(key);
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <li key={href} className="flex justify-center">
              <Link
                href={href}
                className={cn(
                  "flex w-full max-w-[88px] flex-col items-center gap-0.5 rounded-2xl px-1.5 py-2 transition",
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-500 active:bg-slate-50",
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon
                  className={cn(
                    "h-[22px] w-[22px] transition",
                    active ? "stroke-[2.4]" : "stroke-[1.8]",
                  )}
                />
                {/* Deux lignes autorisées : « Emploi du temps » ne tient pas
                    sur une seule dans une colonne de 75 px, et le tronquer
                    donnerait « Emploi du… ». La hauteur fixe garde la rangée
                    alignée quelle que soit la longueur des libellés. */}
                <span
                  className={cn(
                    "flex h-[26px] items-center text-center text-[10px] leading-[1.15] tracking-tight",
                    active ? "font-semibold" : "font-medium",
                  )}
                >
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
