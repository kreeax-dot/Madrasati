"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { createSchedule, deleteSchedule } from "@/app/actions/director";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { ScheduleViewer } from "@/components/schedule/ScheduleViewer";

// School week is Sun-Thu — Friday/Saturday were dropped per spec.
const DAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi"] as const;

type Cls = { id: string; name: string };
type Slot = {
  id: string;
  class_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject: string;
  teacher: string | null;
  room: string | null;
};

export function ScheduleEditor({
  classes,
  schedules,
  exams = [],
  todayIso,
}: {
  classes: Cls[];
  schedules: Slot[];
  exams?: { id: string; class_id: string; subject: string; exam_date: string }[];
  todayIso: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [selected, setSelected] = useState<string>(classes[0]?.id ?? "");
  /**
   * Créneau pré-rempli depuis la grille.
   *
   * Le formulaire est non contrôlé : on le remonte avec une `key` pour que
   * les `defaultValue` soient repris. Changer la valeur d'un champ non
   * contrôlé après coup ne ferait rien.
   */
  const [prefill, setPrefill] = useState<{
    day: number;
    start: string;
    end: string;
  } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [optimisticDeleted, setOptimisticDeleted] = useState<Set<string>>(new Set());

  const filtered = useMemo(
    () =>
      schedules.filter(
        (s) => s.class_id === selected && !optimisticDeleted.has(s.id),
      ),
    [schedules, selected, optimisticDeleted],
  );

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("class_id", selected);
    startTransition(async () => {
      try {
        const res = await createSchedule(fd);
        if (!res.ok) return setError(res.error);
        (e.target as HTMLFormElement).reset();
        setShowForm(false);
      } catch (err: any) {
        setError(err?.message ?? "Erreur");
      }
    });
  }

  function onDelete(id: string) {
    setError(null);
    setOptimisticDeleted((prev) => new Set(prev).add(id));
    startTransition(async () => {
      const res = await deleteSchedule(id);
      if (!res.ok) {
        // The row is still there — put it back in view and say why.
        setOptimisticDeleted((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  if (classes.length === 0) {
    return (
      <div className="card px-4 py-10 text-center text-sm text-slate-500">
        Créez d&apos;abord une classe dans <span className="font-medium">Classes</span>.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="label">Classe</label>
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="input"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={() => setShowForm((v) => !v)}
        className="btn-primary w-full"
      >
        <Plus className="h-4 w-4" />
        {showForm ? t("common.cancel") : t("schedule.addCta")}
      </button>

      {showForm && (
        <form
          key={prefill ? `${prefill.day}-${prefill.start}` : "vierge"}
          onSubmit={onSubmit}
          className="card space-y-3 p-4"
        >
          <div>
            <label className="label">Matière</label>
            <input name="subject" required autoComplete="off" className="input" placeholder="Mathématiques" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Jour</label>
              <select
                name="day_of_week"
                required
                className="input"
                defaultValue={prefill?.day ?? 0}
              >
                {DAYS.map((d, i) => (
                  <option key={i} value={i}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Salle</label>
              <input name="room" autoComplete="off" className="input" placeholder="A12" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Début</label>
              <input
                name="start_time"
                type="time"
                required
                className="input"
                defaultValue={prefill?.start}
              />
            </div>
            <div>
              <label className="label">Fin</label>
              <input
                name="end_time"
                type="time"
                required
                className="input"
                defaultValue={prefill?.end}
              />
            </div>
          </div>
          <div>
            <label className="label">Enseignant</label>
            <input name="teacher" autoComplete="off" className="input" placeholder="M. Belkacem" />
          </div>
          {error && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          <button type="submit" disabled={pending} className="btn-primary w-full">
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("common.save")}
          </button>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="card px-4 py-10 text-center text-sm text-slate-400">
          {t("schedule.emptyClass")}
        </div>
      ) : (
        <>
          {/* La grille d'abord : le directeur doit voir le cours qu'il vient
              d'ajouter tomber dans sa case, pas le chercher dans une liste.
              La liste reste en dessous, parce qu'elle seule permet de
              supprimer — on ne met pas de corbeille dans une case de
              planning qu'on tape au pouce. */}
          <ScheduleViewer
            schedules={filtered}
            todayIso={todayIso}
            exams={exams.filter((e) => e.class_id === selected)}
            onPickSlot={(day, hour) => {
              const two = (n: number) => String(n).padStart(2, "0");
              setPrefill({
                day,
                start: `${two(hour)}:00`,
                end: `${two(hour + 1)}:00`,
              });
              setShowForm(true);
            }}
          />

          <h2 className="section-title pt-1">Gérer les créneaux</h2>
        <ul className="card divide-y divide-slate-100">
          {filtered
            .sort(
              (a, b) =>
                a.day_of_week - b.day_of_week ||
                a.start_time.localeCompare(b.start_time),
            )
            .map((s) => (
              <li key={s.id} className="flex items-center gap-3 p-3">
                <div className="w-16 text-xs font-medium text-slate-500">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">
                    {DAYS[s.day_of_week].slice(0, 3)}
                  </p>
                  {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {s.subject}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {s.teacher ?? "—"} · {s.room ?? "—"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(s.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600"
                  aria-label={t("common.delete")}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
        </ul>
        </>
      )}
    </div>
  );
}
