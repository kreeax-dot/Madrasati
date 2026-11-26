import Link from "next/link";
import { AlertTriangle, CalendarX2, UserX, Wallet } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { st } from "@/lib/i18n/server";

export type DirectorAlerts = {
  /** Échéances dépassées et non réglées. */
  overdueCount: number;
  overdueTotal: number;
  /** Élèves avec 3 absences ou plus sur les 30 derniers jours. */
  repeatedAbsences: number;
  /** Élèves dont aucune famille n'a encore de compte. */
  familiesWithoutAccount: number;
};

/**
 * Les alertes du directeur.
 *
 * C'est ce qu'un directeur veut voir en ouvrant l'app : pas des compteurs,
 * mais ce qui demande une action aujourd'hui. Les trois signaux retenus sont
 * ceux qu'on peut calculer sur des données qu'on a déjà, et qui
 * correspondent aux trois douleurs réelles d'une école privée : l'argent qui
 * ne rentre pas, l'élève qui décroche, et la famille qu'on n'arrive pas à
 * joindre.
 *
 * Quand tout va bien, le bloc ne s'affiche pas du tout — une interface qui
 * crie en permanence finit par ne plus être lue.
 */
export function AlertsPanel({ alerts }: { alerts: DirectorAlerts }) {
  const items: {
    key: string;
    href: string;
    icon: React.ReactNode;
    tone: "red" | "amber" | "blue";
    title: string;
    detail: string;
  }[] = [];

  if (alerts.overdueCount > 0) {
    items.push({
      key: "overdue",
      href: "/payments?status=pending",
      icon: <Wallet className="h-4 w-4" />,
      tone: "red",
      title: `${alerts.overdueCount} ${st("alerts.overdue")}`,
      detail: formatCurrency(alerts.overdueTotal),
    });
  }
  if (alerts.repeatedAbsences > 0) {
    items.push({
      key: "absences",
      href: "/absences",
      icon: <CalendarX2 className="h-4 w-4" />,
      tone: "amber",
      title: `${alerts.repeatedAbsences} ${st("alerts.repeatedAbsences")}`,
      detail: st("alerts.last30Days"),
    });
  }
  if (alerts.familiesWithoutAccount > 0) {
    items.push({
      key: "families",
      href: "/students",
      icon: <UserX className="h-4 w-4" />,
      tone: "blue",
      title: `${alerts.familiesWithoutAccount} ${st("alerts.noParentAccount")}`,
      detail: st("alerts.noParentAccountHint"),
    });
  }

  if (items.length === 0) return null;

  const tones: Record<string, string> = {
    red: "bg-red-50 text-red-700 ring-red-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    blue: "bg-brand-50 text-brand-700 ring-brand-100",
  };

  return (
    <section className="animate-slide-up">
      <div className="mb-2 flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-amber-500" />
        <h2 className="section-title">{st("alerts.title")}</h2>
      </div>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.key}>
            <Link
              href={it.href}
              className="card flex items-center gap-3 p-3 active:scale-[0.99]"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-4 ${tones[it.tone]}`}
              >
                {it.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-900">
                  {it.title}
                </span>
                <span className="block truncate text-xs text-slate-500">
                  {it.detail}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
