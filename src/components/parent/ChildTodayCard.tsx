import Link from "next/link";
import { BookOpen, CalendarCheck2, CalendarX2, UtensilsCrossed } from "lucide-react";
import { initials } from "@/lib/utils";
import { st } from "@/lib/i18n/server";

export type ChildToday = {
  id: string;
  fullName: string;
  className: string | null;
  avatarUrl: string | null;
  /** Absence enregistrée pour aujourd'hui, si elle existe. */
  absentToday: { justified: boolean; reason: string | null } | null;
  /** Menu de cantine du jour, déjà résumé. */
  canteen: string | null;
  /** Prochain devoir à rendre pour sa classe. */
  nextHomework: { subject: string; title: string; dueDate: string } | null;
};

/**
 * « La journée de mon enfant » — l'écran qui fait ouvrir l'application.
 *
 * C'est le carnet de liaison numérique : le parent voit en une carte si son
 * enfant est noté absent aujourd'hui, ce qu'il mange, et ce qu'il doit
 * rendre. Aucun concurrent algérien ne propose ça — Ecolia s'arrête au
 * recouvrement, Sahliya au bulletin.
 *
 * Volontairement muet quand il n'y a rien à dire : pas de bloc vide, pas de
 * « aucune donnée ». Une ligne apparaît quand elle a un contenu.
 */
export function ChildTodayCard({ child }: { child: ChildToday }) {
  const rows: { icon: React.ReactNode; text: string; tone: string }[] = [];

  if (child.absentToday) {
    rows.push({
      icon: <CalendarX2 className="h-4 w-4" />,
      tone: child.absentToday.justified
        ? "bg-amber-50 text-amber-700"
        : "bg-marge-bg text-marge",
      text: child.absentToday.justified
        ? st("today.absentJustified")
        : st("today.absent"),
    });
  } else {
    rows.push({
      icon: <CalendarCheck2 className="h-4 w-4" />,
      tone: "bg-emerald-50 text-emerald-700",
      text: st("today.present"),
    });
  }

  if (child.canteen) {
    rows.push({
      icon: <UtensilsCrossed className="h-4 w-4" strokeWidth={1.6} />,
      // v51 : les couleurs des modules (cantine orange, devoirs jaune).
      tone: "bg-[#FDEFDD] text-[#C96A0B]",
      text: child.canteen,
    });
  }

  if (child.nextHomework) {
    rows.push({
      icon: <BookOpen className="h-4 w-4" strokeWidth={1.6} />,
      tone: "bg-[#FBF1D2] text-[#A67A00]",
      text: `${child.nextHomework.subject} — ${child.nextHomework.title}`,
    });
  }

  return (
    <article className="card overflow-hidden p-0">
      <header className="flex items-center gap-3 border-b border-slate-100 p-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-seyes text-sm font-semibold text-encre">
          {child.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={child.avatarUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            initials(child.fullName)
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[17px] font-extrabold text-encre">
            {child.fullName}
          </p>
          <p className="truncate text-xs text-slate-500">
            {child.className ?? st("student.noClassShort")}
          </p>
        </div>
      </header>

      <ul className="divide-y divide-trait">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-2.5">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${r.tone}`}
            >
              {r.icon}
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-700">
              {r.text}
            </span>
          </li>
        ))}
      </ul>

      <footer className="flex divide-x divide-trait border-t border-trait rtl:divide-x-reverse">
        <Link
          href="/absences"
          className="flex-1 py-2.5 text-center text-[11px] font-medium text-slate-500"
        >
          {st("nav.absences")}
        </Link>
        <Link
          href="/homework"
          className="flex-1 py-2.5 text-center text-[11px] font-medium text-slate-500"
        >
          {st("nav.homework")}
        </Link>
        <Link
          href="/photos"
          className="flex-1 py-2.5 text-center text-[11px] font-medium text-slate-500"
        >
          {st("nav.photos")}
        </Link>
      </footer>
    </article>
  );
}
