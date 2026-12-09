import type { ReactNode } from "react";

/**
 * En-tête de page, commun à toutes les routes (app)/*.
 *
 *   <TopBar subtitle="Devoirs" title="À faire" />
 *
 * Charte v40 : une petite étiquette en capitales, puis le titre 26 / 600 en
 * encre. Plus de carré coloré à côté du titre — c'était un rappel des tuiles
 * en dégradé qu'on a retirées. `icon` et `accent` restent acceptés pour ne
 * pas toucher aux vingt appelants, mais ne s'affichent plus.
 *
 * `action` place un bouton ou un lien à droite du titre (« Semaine »,
 * « Nouveau »…).
 */
export function TopBar({
  title,
  subtitle,
  action,
  icon: _icon,
  accent: _accent,
  name: _name,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  /** Ignoré depuis la v40. */
  icon?: ReactNode;
  /** Ignoré depuis la v40. */
  accent?: string;
  name?: string;
}) {
  return (
    <header className="flex items-end justify-between gap-3 pt-1">
      <div className="min-w-0">
        {subtitle && (
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-texte-2">
            {subtitle}
          </p>
        )}
        <h1 className="mt-1 text-[26px] font-semibold leading-tight text-encre">
          {title}
        </h1>
      </div>
      {action && <div className="shrink-0 pb-1">{action}</div>}
    </header>
  );
}
