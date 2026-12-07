"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

type Cls = { id: string; name: string };
type Student = { id: string; full_name: string; class_id: string | null };

/** Nombre de propositions affichées — au-delà, on demande d'affiner. */
const MAX_RESULTS = 8;

/**
 * Comparaison insensible aux accents : « Amine » doit trouver « Amîne », et
 * un directeur qui tape vite ne met pas les accents. `normalize("NFD")` +
 * suppression des diacritiques fait aussi le travail sur l'arabe translittéré.
 */
function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Trouver UN élève parmi toute une école.
 *
 * Une liste déroulante native est inutilisable passé cinquante noms : sur
 * téléphone elle oblige à faire défiler l'école entière. Deux chemins sont
 * donc offerts, et ils se combinent :
 *   — on connaît le nom : on le tape ;
 *   — on ne le connaît pas : on filtre par classe et on lit la liste.
 *
 * L'identifiant part dans un champ caché, donc le formulaire parent n'a rien
 * à savoir de ce composant au-delà du `name`. `required` ne s'applique pas à
 * un champ caché : c'est au parent de désactiver l'envoi tant que `onChange`
 * n'a pas remonté de valeur.
 */
export function StudentPicker({
  students,
  classes = [],
  name = "student_id",
  value,
  onChange,
}: {
  students: Student[];
  classes?: Cls[];
  name?: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [classId, setClassId] = useState("");
  const [query, setQuery] = useState("");

  const classNameById = useMemo(
    () => new Map(classes.map((c) => [c.id, c.name])),
    [classes],
  );

  const selected = useMemo(
    () => students.find((s) => s.id === value) ?? null,
    [students, value],
  );

  const inClass = useMemo(
    () =>
      students
        .filter((s) => !classId || s.class_id === classId)
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [students, classId],
  );

  const matches = useMemo(() => {
    const q = fold(query);
    if (!q) return inClass;
    return inClass.filter((s) => fold(s.full_name).includes(q));
  }, [inClass, query]);

  // Sans classe choisie ni recherche, afficher huit noms au hasard de l'école
  // n'aide personne : on attend un geste.
  const showList = Boolean(classId) || fold(query).length > 0;
  const shown = matches.slice(0, MAX_RESULTS);
  const hiddenCount = matches.length - shown.length;

  function labelOf(s: Student): string {
    const cls = s.class_id ? classNameById.get(s.class_id) : null;
    return cls ? `${s.full_name} · ${cls}` : s.full_name;
  }

  if (selected) {
    return (
      <div>
        <input type="hidden" name={name} value={selected.id} />
        <label className="label">{t("role.student")}</label>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
            {labelOf(selected)}
          </span>
          <button
            type="button"
            onClick={() => {
              onChange("");
              setQuery("");
            }}
            aria-label={t("common.change")}
            className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value="" />
      {classes.length > 0 && (
        <div>
          <label className="label">{t("student.class")}</label>
          <select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className="input"
          >
            <option value="">{t("absence.allClasses")}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="label">{t("role.student")}</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("student.searchPlaceholder")}
            className="input pl-9"
            autoComplete="off"
          />
        </div>

        {!showList ? (
          <p className="mt-1.5 text-xs text-slate-500">
            {t("student.pickHint")}
          </p>
        ) : shown.length === 0 ? (
          <p className="mt-1.5 text-xs text-slate-500">
            {t("student.noMatch")}
          </p>
        ) : (
          <>
            <ul className="mt-2 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
              {shown.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onChange(s.id)}
                    className="block w-full px-3 py-2.5 text-start text-sm text-slate-800 transition hover:bg-slate-50"
                  >
                    <span className="truncate">{labelOf(s)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {hiddenCount > 0 && (
              <p className="mt-1.5 text-xs text-slate-500">
                {t("student.refineSearch")}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
