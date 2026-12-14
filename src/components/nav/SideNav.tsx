"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SchoolMark } from "@/components/school/SchoolMark";
import { cn } from "@/lib/utils";
import { MODULE_BY_HREF, type ModuleKey } from "@/lib/modules";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { sideItemsFor } from "./nav-items";
import type { UserRole } from "@/types/database";

/**
 * Barre latérale — ordinateur uniquement (`lg` et au-delà).
 *
 * Même application, mêmes pages, mêmes droits que sur téléphone : seule la
 * mise en page change. Un directeur devant le PC de son école voit tous ses
 * modules d'un coup d'œil ; un parent ou un élève voit les siens, ni plus
 * ni moins.
 */
export function SideNav({
  role,
  disabled = [],
  logoUrl = null,
  schoolName,
  roleLabel,
}: {
  role: UserRole;
  disabled?: ModuleKey[];
  logoUrl?: string | null;
  schoolName: string;
  roleLabel: string;
}) {
  const pathname = usePathname();
  const { t } = useTranslation();
  // Un module coupé pour l'école (crèche…) n'apparaît pas dans le menu.
  const items = sideItemsFor(role).filter(
    (i) => !(MODULE_BY_HREF[i.href] && disabled.includes(MODULE_BY_HREF[i.href])),
  );

  return (
    <aside className="hidden shrink-0 border-e border-trait bg-white lg:sticky lg:top-0 lg:block lg:h-dvh lg:w-60 lg:overflow-y-auto">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-4 py-5">
        <SchoolMark logoUrl={logoUrl} size={36} />
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-texte-2">
            {roleLabel}
          </p>
          <p className="mt-1 truncate text-sm font-semibold leading-tight text-texte">
            {schoolName}
          </p>
        </div>
      </Link>

      <nav className="px-2 pb-6">
        <ul className="space-y-0.5">
          {items.map(({ href, key, icon: Icon }) => {
            const active =
              pathname === href || pathname.startsWith(href + "/");
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  data-tour={`nav:${href}`}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition",
                    active
                      ? "bg-seyes font-semibold text-encre"
                      : "font-medium text-slate-600 hover:bg-slate-50",
                  )}
                >
                  {/* La marge rouge à gauche de l'entrée active. */}
                  {active && (
                    <span
                      aria-hidden
                      className="absolute inset-y-1.5 start-0 w-[2px] bg-marge"
                    />
                  )}
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                  {t(key)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
