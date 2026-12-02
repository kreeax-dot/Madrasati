import {
  appreciation,
  bySubject,
  formatScore,
  weightedAverage,
  type Grade,
} from "@/lib/grades";

/**
 * Relevé de notes d'un élève pour un trimestre.
 *
 * Composant serveur et sans état : il sert à la fois l'écran consulté par
 * la famille et le bulletin imprimé. Un seul calcul de moyenne pour les
 * deux — un relevé qui n'afficherait pas le même total que le bulletin
 * détruirait la confiance dans le reste du produit.
 */
export function GradeReport({
  grades,
  compact = false,
}: {
  grades: Grade[];
  /** Vrai sur le bulletin : rangées serrées, pas de détail par note. */
  compact?: boolean;
}) {
  const groups = bySubject(grades);
  const overall = weightedAverage(grades);

  if (groups.length === 0) {
    return (
      <p className="card px-4 py-10 text-center text-sm text-slate-400">
        Aucune note pour ce trimestre.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <div className="grid grid-cols-[1fr_4rem_5rem] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <span>Matière</span>
          <span className="text-center">Coef.</span>
          <span className="text-right">Moyenne</span>
        </div>
        <ul className="divide-y divide-slate-100">
          {groups.map(({ subject, grades: list, average }) => {
            // Coefficient affiché : celui de la matière sur le trimestre,
            // c'est-à-dire la somme des poids de ses évaluations.
            const coef = list.reduce(
              (n, g) => n + (g.coefficient > 0 ? g.coefficient : 1),
              0,
            );
            return (
              <li key={subject} className="px-4 py-2.5">
                <div className="grid grid-cols-[1fr_4rem_5rem] items-baseline gap-2">
                  <span className="truncate text-sm font-medium text-slate-900">
                    {subject}
                  </span>
                  <span className="text-center text-xs tabular-nums text-slate-500">
                    {coef}
                  </span>
                  <span className="text-right text-sm font-bold tabular-nums text-slate-900">
                    {formatScore(average)}
                  </span>
                </div>
                {!compact && (
                  <p className="mt-1 truncate text-[11px] text-slate-400">
                    {list
                      .map(
                        (g) =>
                          `${g.kind ?? "Note"} ${formatScore(Number(g.score))}`,
                      )
                      .join(" · ")}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <div className="grid grid-cols-[1fr_4rem_5rem] gap-2 border-t border-slate-200 bg-brand-50 px-4 py-3">
          <span className="text-sm font-bold text-brand-900">
            Moyenne générale
          </span>
          <span />
          <span className="text-right text-base font-bold tabular-nums text-brand-900">
            {formatScore(overall)}
            <span className="text-xs font-medium text-brand-700">/20</span>
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Appréciation
        </span>
        <span className="text-sm font-semibold text-slate-900">
          {appreciation(overall)}
        </span>
      </div>
    </div>
  );
}
