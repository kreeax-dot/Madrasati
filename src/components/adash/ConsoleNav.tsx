"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GraduationCap,
  Inbox,
  LayoutDashboard,
  School as SchoolIcon,
  UserCheck,
  Users,
} from "lucide-react";

const ITEMS = [
  { href: "/adash", label: "Vue d'ensemble", icon: LayoutDashboard, exact: true },
  { href: "/adash/demandes", label: "Demandes de démo", icon: Inbox },
  { href: "/adash/schools", label: "Écoles", icon: SchoolIcon },
  { href: "/adash/students", label: "Élèves", icon: GraduationCap },
  { href: "/adash/teachers", label: "Enseignants", icon: UserCheck },
  { href: "/adash/accounts", label: "Comptes", icon: Users },
];

export function ConsoleNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:pb-0">
      {ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact
          ? pathname === href
          : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
              active
                ? "bg-brand-50 text-brand-700"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
