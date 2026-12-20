"use client";

import { useMemo, useState, useTransition } from "react";
import { GraduationCap, Loader2, Trash2 } from "lucide-react";
import { deleteGrade, saveGrades } from "@/app/actions/director";
import { bySubject, formatScore, type Grade } from "@/lib/grades";

type Cls = { id: string; name: string };
type Student = { id: string; full_name: string; class_id: string | null };

const KINDS = ["Interrogation", "Devoir surveillé", "Composition", "Oral"];

/**
 * Saisie d'une évaluation pour toute une classe.
 *
 * Une évaluation, c'est un contexte commun — matière, trimestre, nature,
 * coefficient — et une note par élève. On saisit donc l'en-tête une fois,
 * puis la colonne de notes. Saisir note par note dans un formulaire séparé
 * reviendrait à vingt formulaires pour un devoir.
 *
 * Laisser une case vide n'est pas un zéro : l'élève absent le jour du
 * devoir est simplement ignoré.
 */
export function GradeEntry({
  classes,
  students,
  grades,
  subjects,
  subjectsByClass,
  term,
  todayIso,
}: {
  classes: Cls[];
  students: Student[];
  grades: Grade[];
  subjects: string[];
  /** Enseignant : seules ces matières sont proposées, par classe. */
  subjectsByClass?: Record<string, string[]>;
  term: number;
  todayIso: string;
}) {
  const [open, setOpen] = useState(false);
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const roster = useMemo(
    () =>
      students
        .filter((s) => s.class_id === classId)
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [students, classId],
  );

  const rosterIds = useMemo(() => new Set(roster.map((s) => s.id)), [roster]);
  const classGrades = useMemo(
    () => grades.filter((g) => rosterIds.has(g.student_id)),
    [grades, rosterIds],
  );

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setDone(null);
    const fd = new FormData(e.currentTarget);
    fd.set("class_id", classId);
    fd.set("term", String(term));
    startTransition(async () => {
      const res = await saveGrades(fd);
      if (!res.ok) return setError(res.error);
      setDone(`${res.saved} note${res.saved > 1 ? "s" : ""} enregistrée${res.saved > 1 ? "s" : ""}.`);
      (e.target as HTMLFormElement).reset();
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="label">Classe</label>
        <select
          value={classId}
          onChange={(e) => {
            setClassId(e.target.value);
            setDone(null);
          }}
          className="input"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {!open ? (
        <button onClick={() => setOpen(true)} className="btn-primary w-full">
          <GraduationCap className="h-4 w-4" />
          Saisir une évaluation
        </button>
      ) : (
        <form onSubmit={onSubmit} className="card space-y-4 p-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Matière</label>
              {subjectsByClass ? (
                <select key={classId} name="subject" required className="input">
                  {(subjectsByClass[classId] ?? []).map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input
                    name="subject"
                    required
                    autoComplete="off"
                    list="subjects-list"
                    className="input"
                    placeholder="Mathématiques"
                  />
                  <datalist id="subjects-list">
                    {subjects.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </>
              )}
            </div>
            <div>
              <label className="label">Nature</label>
              <select name="kind" className="input" defaultValue={KINDS[0]}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Coefficient</label>
              <input
                name="coefficient"
                type="number"
                min={1}
                max={10}
                defaultValue={1}
                className="input"
              />
            </div>
            <div>
              <label className="label">Date</label>
              <input
                name="graded_on"
                type="date"
                defaultValue={todayIso}
                className="input"
              />
            </div>
          </div>

          {roster.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              Aucun élève dans cette classe.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
              {roster.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                    {s.full_name}
                  </span>
                  <input
                    name={`score_${s.id}`}
                    type="number"
                    min={0}
                    max={20}
                    step={0.25}
                    inputMode="decimal"
                    placeholder="—"
                    className="input w-20 shrink-0 px-2 py-1.5 text-center text-sm"
                  />
                  <span className="shrink-0 text-xs text-slate-400">/20</span>
                </li>
              ))}
            </ul>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          {done && (
            <div className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {done}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn-ghost"
            >
              Fermer
            </button>
            <button type="submit" disabled={pending} className="btn-primary">
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Enregistrer
            </button>
          </div>
          <p className="text-center text-[11px] leading-relaxed text-slate-400">
            Une case laissée vide n&apos;est pas un zéro : l&apos;élève est
            simplement non noté pour cette évaluation.
          </p>
        </form>
      )}

      <ClassGrades
        grades={classGrades}
        students={roster}
        onDeleted={() => setDone(null)}
      />
    </div>
  );
}

/** Ce qui a déjà été saisi pour la classe, par matière. */
function ClassGrades({
  grades,
  students,
  onDeleted,
}: {
  grades: Grade[];
  students: Student[];
  onDeleted: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const nameById = useMemo(
    () => new Map(students.map((s) => [s.id, s.full_name])),
    [students],
  );
  const groups = bySubject(grades);

  if (groups.length === 0) {
    return (
      <p className="card px-4 py-8 text-center text-sm text-slate-400">
        Aucune note pour ce trimestre.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {groups.map(({ subject, grades: list, average }) => (
        <section key={subject} className="card p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{subject}</h3>
            <span className="text-sm font-bold tabular-nums text-brand-700">
              {formatScore(average)}
              <span className="text-xs font-medium text-slate-400">/20</span>
            </span>
          </div>
          <ul className="mt-2 divide-y divide-slate-100">
            {list.map((g) => (
              <li
                key={g.id}
                className="flex items-center gap-2 py-1.5 text-xs"
              >
                <span className="min-w-0 flex-1 truncate text-slate-600">
                  {nameById.get(g.student_id) ?? "—"}
                </span>
                <span className="shrink-0 text-slate-400">
                  {g.kind ?? "—"}
                  {g.coefficient > 1 && ` ·  coef. ${g.coefficient}`}
                </span>
                <span className="w-12 shrink-0 text-right font-semibold tabular-nums text-slate-900">
                  {formatScore(Number(g.score))}
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      await deleteGrade(g.id);
                      onDeleted();
                    })
                  }
                  className="shrink-0 rounded-lg p-1 text-red-500 hover:bg-red-50"
                  aria-label="Supprimer la note"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
