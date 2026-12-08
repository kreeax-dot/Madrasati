"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import {
  revokeTeacher,
  setTeacherAssignments,
} from "@/app/actions/teachers";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

type Line = { classId: string; subject: string };

/** L'écran montre l'état voulu : enregistrer remplace tout. */
export function AssignmentEditor({
  teacherId,
  classes,
  subjects,
  initial,
}: {
  teacherId: string;
  classes: { id: string; name: string }[];
  subjects: string[];
  initial: Line[];
}) {
  const { t } = useTranslation();
  const [lines, setLines] = useState<Line[]>(initial);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function change(next: Line[]) {
    setLines(next);
    setSaved(false);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await setTeacherAssignments(teacherId, lines);
      if (!res.ok) return setError(res.error);
      setSaved(true);
    });
  }

  function revoke() {
    if (!window.confirm(t("teacher.revokeConfirm"))) return;
    setError(null);
    startTransition(async () => {
      const res = await revokeTeacher(teacherId);
      if (!res.ok) return setError(res.error);
      change([]);
    });
  }

  if (classes.length === 0) {
    return (
      <div className="card px-4 py-8 text-center text-sm text-slate-500">
        {t("homework.classFirst")}
      </div>
    );
  }

  return (
    <div className="card space-y-3 p-4">
      <p className="text-xs text-slate-500">{t("teacher.assignmentsHint")}</p>

      {lines.map((line, i) => (
        <div key={i} className="flex items-center gap-2">
          <select
            aria-label={t("student.class")}
            className="input min-w-0 flex-1"
            value={line.classId}
            onChange={(e) =>
              change(
                lines.map((l, j) =>
                  j === i ? { ...l, classId: e.target.value } : l,
                ),
              )
            }
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            aria-label={t("teacher.subject")}
            placeholder={t("teacher.subject")}
            list="teacher-subjects"
            className="input min-w-0 flex-1"
            value={line.subject}
            onChange={(e) =>
              change(
                lines.map((l, j) =>
                  j === i ? { ...l, subject: e.target.value } : l,
                ),
              )
            }
          />
          <button
            type="button"
            aria-label={t("common.delete")}
            onClick={() => change(lines.filter((_, j) => j !== i))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      <datalist id="teacher-subjects">
        {subjects.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      <button
        type="button"
        onClick={() => change([...lines, { classId: classes[0].id, subject: "" }])}
        className="btn-ghost w-full"
      >
        <Plus className="h-4 w-4" />
        {t("teacher.addLine")}
      </button>

      {error && (
        <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {saved && (
        <div className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {t("teacher.saved")}
        </div>
      )}

      <button
        type="button"
        onClick={save}
        // Une ligne sans matière serait ignorée en silence par le serveur.
        disabled={pending || lines.some((l) => !l.subject.trim())}
        className="btn-primary w-full disabled:opacity-50"
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        {t("common.save")}
      </button>

      {initial.length > 0 && (
        <button
          type="button"
          onClick={revoke}
          disabled={pending}
          className="w-full py-2 text-sm font-medium text-red-600"
        >
          {t("teacher.revoke")}
        </button>
      )}
    </div>
  );
}
