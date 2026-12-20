"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { createExam, deleteExam } from "@/app/actions/director";
import { formatDate } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { ExamPlanner } from "@/components/exams/ExamPlanner";

type Cls = { id: string; name: string };
type Exam = {
  id: string;
  class_id: string;
  subject: string;
  exam_date: string;
  description: string | null;
  classes?: { name: string };
};

export function ExamEditor({
  classes,
  exams,
  subjectsByClass,
  todayIso,
}: {
  classes: Cls[];
  /** Enseignant : seules ces matières sont proposées, par classe. */
  subjectsByClass?: Record<string, string[]>;
  exams: Exam[];
  /** Date du jour calculée côté serveur — voir ExamPlanner. */
  todayIso: string;
}) {
  const { t, locale } = useTranslation();
  const [open, setOpen] = useState(false);
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [optimisticDeleted, setOptimisticDeleted] = useState<Set<string>>(new Set());

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        const res = await createExam(fd);
        if (!res.ok) return setError(res.error);
        (e.target as HTMLFormElement).reset();
        setOpen(false);
      } catch (err: any) {
        setError(err?.message ?? "Erreur");
      }
    });
  }

  function onDelete(id: string) {
    setError(null);
    setOptimisticDeleted((prev) => new Set(prev).add(id));
    startTransition(async () => {
      const res = await deleteExam(id);
      if (!res.ok) {
        setOptimisticDeleted((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setError(res.error);
      }
    });
  }

  const visible = exams.filter((h) => !optimisticDeleted.has(h.id));

  if (classes.length === 0) {
    return (
      <div className="card px-4 py-10 text-center text-sm text-slate-500">
        {t("exam.classFirst")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button onClick={() => setOpen((v) => !v)} className="btn-primary w-full">
        <Plus className="h-4 w-4" />
        {open ? t("common.cancel") : t("exam.scheduleCta")}
      </button>

      {open && (
        <form onSubmit={onSubmit} className="card space-y-3 p-4">
          <div>
            <label className="label">Classe</label>
            <select
              name="class_id"
              required
              className="input"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Matière</label>
              {subjectsByClass ? (
                <select key={classId} name="subject" required className="input">
                  {(subjectsByClass[classId] ?? []).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <input name="subject" required autoComplete="off" className="input" placeholder="Math" />
              )}
            </div>
            <div>
              <label className="label">Date</label>
              <input name="exam_date" type="date" required className="input" />
            </div>
          </div>
          <div>
            <label className="label">À réviser</label>
            <textarea
              name="description"
              rows={3}
              className="input resize-none"
              placeholder={t("exam.toRevisePlaceholder")}
            />
          </div>
          {error && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          <button type="submit" disabled={pending} className="btn-primary w-full">
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("common.publish")}
          </button>
        </form>
      )}

      {visible.length === 0 ? (
        <div className="card px-4 py-10 text-center text-sm text-slate-400">
          {t("page.exams.empty")}
        </div>
      ) : (
        <>
          {/* L'agenda d'abord : c'est la question du directeur comme celle des
              familles — « qu'est-ce qui tombe cette semaine, et quel jour ».
              La liste reste en dessous parce qu'elle seule permet de
              supprimer, et qu'on ne met pas un bouton de suppression dans
              une case de planning qu'on tape au pouce. */}
          <ExamPlanner
            todayIso={todayIso}
            exams={visible.map((e) => ({
              id: e.id,
              subject: e.subject,
              exam_date: e.exam_date,
              description: e.description ?? null,
              className: e.classes?.name ?? null,
            }))}
          />

          <h2 className="section-title pt-2">Gérer les examens</h2>
        <ul className="space-y-3">
          {visible.map((h) => (
            <li key={h.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-texte-2">
                    {h.subject} · {h.classes?.name ?? ""}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatDate(h.exam_date, locale)}
                  </p>
                  {h.description && (
                    <p className="mt-1 text-sm text-slate-600">{h.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(h.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600"
                  aria-label={t("common.delete")}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
        </>
      )}
    </div>
  );
}
