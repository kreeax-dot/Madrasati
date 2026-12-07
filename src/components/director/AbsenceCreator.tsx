"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { createAbsence } from "@/app/actions/director";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { StudentPicker } from "@/components/director/StudentPicker";

type Cls = { id: string; name: string };
type Student = { id: string; full_name: string; class_id: string | null };

/**
 * Saisie d'une absence isolée — l'appel de classe reste le geste quotidien,
 * celui-ci sert à corriger ou à rattraper un cas particulier.
 *
 * Le choix de l'élève passe par `StudentPicker` : recherche par nom OU filtre
 * par classe. Une liste déroulante de toute l'école était impraticable.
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
  const [studentId, setStudentId] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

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
          <StudentPicker
            students={students}
            classes={classes}
            value={studentId}
            onChange={setStudentId}
          />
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
          {/* `required` ne s'applique pas au champ caché du sélecteur :
              c'est ce bouton qui garde l'invariant « un élève est choisi ». */}
          <button
            type="submit"
            disabled={pending || !studentId}
            className="btn-primary w-full disabled:opacity-50"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("common.save")}
          </button>
        </form>
      )}
    </div>
  );
}
