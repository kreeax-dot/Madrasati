"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { createAbsence } from "@/app/actions/director";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

type Cls = { id: string; name: string };
type Student = { id: string; full_name: string; class_id: string | null };

/**
 * Saisie d'une absence isolée — l'appel de classe reste le geste quotidien,
 * celui-ci sert à corriger ou à rattraper un cas particulier.
 *
 * La classe se choisit AVANT l'élève : une école de deux cents élèves rendait
 * la liste déroulante unique impossible à parcourir sur téléphone. Le filtre
 * est facultatif ; « toutes les classes » reste disponible, et dans ce mode
 * la classe s'affiche à côté du nom pour départager deux homonymes.
 */
export function AbsenceCreator({
  students,
  classes = [],
}: {
  students: Student[];
  classes?: Cls[];
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [classId, setClassId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const classNameById = useMemo(
    () => new Map(classes.map((c) => [c.id, c.name])),
    [classes],
  );

  const roster = useMemo(
    () =>
      students
        .filter((s) => !classId || s.class_id === classId)
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [students, classId],
  );

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      try {
        const res = await createAbsence(fd);
        if (!res.ok) return setError(res.error);
        form.reset();
        setClassId("");
        setStudentId("");
        setOpen(false);
      } catch (err: any) {
        setError(err?.message ?? "Erreur");
      }
    });
  }

  return (
    <div className="space-y-3">
      <button onClick={() => setOpen((v) => !v)} className="btn-primary w-full">
        <Plus className="h-4 w-4" />
        {open ? t("common.cancel") : t("absence.recordCta")}
      </button>
      {open && (
        <form onSubmit={onSubmit} className="card space-y-3 p-4">
          {classes.length > 0 && (
            <div>
              <label className="label">{t("student.class")}</label>
              <select
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  // L'élève sélectionné peut ne plus être dans la liste.
                  setStudentId("");
                }}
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
            <select
              name="student_id"
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="input"
            >
              <option value="">{t("common.select")}</option>
              {roster.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                  {!classId && s.class_id && classNameById.has(s.class_id)
                    ? ` · ${classNameById.get(s.class_id)}`
                    : ""}
                </option>
              ))}
            </select>
            {roster.length === 0 && (
              <p className="mt-1.5 text-xs text-slate-500">
                {t("absence.noStudentInClass")}
              </p>
            )}
          </div>
          <div>
            <label className="label">{t("common.date")}</label>
            <input name="date" type="date" required className="input" />
          </div>
          <div>
            <label className="label">{t("common.reason")}</label>
            <input name="reason" className="input" placeholder="Maladie" />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="justified" className="h-4 w-4" />
            {t("absence.justifiedCheckbox")}
          </label>
          {error && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={pending || roster.length === 0}
            className="btn-primary w-full"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("common.save")}
          </button>
        </form>
      )}
    </div>
  );
}
