"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { MODULE_BY_HREF, type ModuleKey } from "@/lib/modules";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { bottomItemsFor } from "./nav-items";
import type { UserRole } from "@/types/database";
import type { DictionaryKey } from "@/lib/i18n/dictionary";

/**
 * Libellés courts pour la barre du bas : « Emploi » plutôt qu'« Emploi du
 * temps » sur deux lignes. La barre latérale et les titres gardent le nom
 * complet.
 */
const SHORT: Partial<Record<DictionaryKey, DictionaryKey>> = {
  "nav.schedule": "nav.short.schedule",
  "nav.remedials": "nav.short.remedials",
};

/**
 * Barre de navigation du bas — téléphone uniquement.
 *
 * À partir de `lg` elle disparaît au profit de `SideNav` : sur un écran
 * d'ordinateur, une barre collée en bas de la fenêtre est loin du regard et
 * loin de la souris, et elle limite la navigation à cinq entrées.
 */
export function BottomNav({
  role,
  disabled = [],
}: {
  role: UserRole;
  disabled?: ModuleKey[];
}) {
  const pathname = usePathname();
  const { t } = useTranslation();
  // Un module coupé pour l'école (crèche…) n'apparaît pas dans le menu.
  const items = bottomItemsFor(role).filter(
    (i) => !(MODULE_BY_HREF[i.href] && disabled.includes(MODULE_BY_HREF[i.href])),
  );

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md border-t border-trait bg-white safe-bottom lg:hidden">
      <ul
        className="grid px-1"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map(({ href, key, icon: Icon }) => {
          const label = t(SHORT[key] ?? key);
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <li key={href} className="flex justify-center">
              <Link
                href={href}
                className={cn(
                  "relative flex w-full flex-col items-center gap-1 px-1 pb-1.5 pt-2.5 transition",
                  active ? "text-encre" : "text-texte-2 active:text-encre",
                )}
                aria-current={active ? "page" : undefined}
                data-tour={`nav:${href}`}
              >
                {/* Le trait de marge au-dessus de l'onglet actif. */}
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-0 h-[2px] w-7 bg-marge transition-opacity",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
                <Icon className="h-[22px] w-[22px]" strokeWidth={1.6} />
                <span
                  className={cn(
                    "truncate text-[11px] leading-tight",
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
