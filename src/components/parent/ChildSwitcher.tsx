import Link from "next/link";

/**
 * Sélecteur d'enfant pour un parent qui en a plusieurs.
 *
 * Porté par l'URL (`?child=`) plutôt que par un état local : la page est un
 * composant serveur, le choix survit au rechargement, et le parent peut
 * garder un onglet ouvert sur l'emploi du temps d'un enfant précis.
 *
 * Il ne s'affiche qu'à partir de deux enfants — avec un seul il n'y a rien
 * à choisir, et un sélecteur à une entrée est du bruit.
 */
export function ChildSwitcher({
  options,
  selectedId,
  basePath,
}: {
  /** Nommé `options` et non `children` : ce sont des données, pas du JSX. */
  options: { id: string; name: string }[];
  selectedId: string | null;
  basePath: string;
}) {
  return (
    <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Enfant">
      {options.map((child) => {
        const active = child.id === selectedId;
        return (
          <Link
            key={child.id}
            href={`${basePath}?child=${child.id}`}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              active
                ? "bg-brand-600 text-white shadow-soft"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {child.name}
          </Link>
        );
      })}
    </nav>
  );
}
