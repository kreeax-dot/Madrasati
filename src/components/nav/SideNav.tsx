"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { School as SchoolIcon } from "lucide-react";
import { cn } from "@/lib/utils";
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
  schoolName,
  roleLabel,
}: {
  role: UserRole;
  schoolName: string;
  roleLabel: string;
}) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const items = sideItemsFor(role);

  return (
    <aside className="hidden shrink-0 border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:block lg:h-dvh lg:w-60 lg:overflow-y-auto">
      <Link
        href="/dashboard"
        className="flex items-center gap-2.5 px-4 py-5"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-tile">
          <SchoolIcon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none">
            {roleLabel}
          </p>
          <p className="mt-0.5 truncate text-sm font-bold leading-tight text-slate-900">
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
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
                    active
                      ? "bg-brand-50 font-semibold text-brand-700"
                      : "font-medium text-slate-600 hover:bg-slate-50",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "stroke-[2.4]" : "stroke-[1.8]",
                    )}
                  />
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
