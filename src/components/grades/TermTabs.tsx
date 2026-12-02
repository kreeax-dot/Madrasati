import Link from "next/link";
import { TERMS } from "@/lib/grades";

/**
 * Sélecteur de trimestre, porté par l'URL.
 *
 * Pas d'état local : la page est un composant serveur qui relit les notes
 * du trimestre choisi. Le choix survit au rechargement, et un bulletin se
 * partage par son lien.
 */
export function TermTabs({
  term,
  basePath,
  extra,
}: {
  term: number;
  basePath: string;
  /** Identifiant d'enfant à conserver dans l'URL, côté parent. */
  extra?: string;
}) {
  return (
    <nav className="flex gap-2" aria-label="Trimestre">
      {TERMS.map((t) => {
        const href = extra
          ? `${basePath}?term=${t}&child=${extra}`
          : `${basePath}?term=${t}`;
        const active = t === term;
        return (
          <Link
            key={t}
            href={href}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`flex-1 rounded-xl px-3 py-2 text-center text-xs font-semibold transition ${
              active
                ? "bg-brand-600 text-white shadow-soft"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            {t}
            <sup>{t === 1 ? "er" : "e"}</sup> trimestre
          </Link>
        );
      })}
    </nav>
  );
}
