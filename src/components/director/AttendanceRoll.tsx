"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, ClipboardCheck, Loader2, UserX } from "lucide-react";
import { recordAttendance } from "@/app/actions/director";

type Cls = { id: string; name: string };
type Student = { id: string; full_name: string; class_id: string | null };

/**
 * L'appel du jour, en un écran.
 *
 * Tous les élèves sont présents par défaut : dans une classe de vingt, on
 * coche deux absents, pas dix-huit présents. Le travail demandé à
 * l'enseignant correspond ainsi à la réalité qu'il constate.
 *
 * Enregistrer REMPLACE l'appel de ce jour pour cette classe. Refaire l'appel
 * corrige donc une erreur au lieu d'empiler des doublons.
 */
export function AttendanceRoll({
  classes,
  students,
  todayIso,
}: {
  classes: Cls[];
  students: Student[];
  /** Date du jour calculée côté serveur — l'hydratation doit concorder. */
  todayIso: string;
}) {
  const [open, setOpen] = useState(false);
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [date, setDate] = useState(todayIso);
  const [absent, setAbsent] = useState<Set<string>>(new Set());
  const [justified, setJustified] = useState<Set<string>>(new Set());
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

  function toggleAbsent(id: string) {
    setDone(null);
    setAbsent((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        setJustified((j) => {
          const k = new Set(j);
          k.delete(id);
          return k;
        });
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleJustified(id: string) {
    setJustified((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function save() {
    setError(null);
    setDone(null);
    const fd = new FormData();
    fd.set("class_id", classId);
    fd.set("date", date);
    fd.set("absent_ids", Array.from(absent).join(","));
    fd.set("justified_ids", Array.from(justified).join(","));
    startTransition(async () => {
      const res = await recordAttendance(fd);
      if (!res.ok) return setError(res.error);
      setDone(
        res.absent === 0
          ? "Appel enregistré — classe au complet."
          : `Appel enregistré — ${res.absent} absent${res.absent > 1 ? "s" : ""}.`,
      );
    });
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn-primary w-full">
        <ClipboardCheck className="h-4 w-4" />
        Faire l&apos;appel
      </button>
    );
  }

  return (
    <div className="card space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Appel de classe
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Tout le monde est présent — cochez seulement les absents.
          </p>
        </div>
        <button
          onClick={() => setOpen(false)}
          className="btn-ghost shrink-0 px-3 py-1.5 text-xs"
        >
          Fermer
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Classe</label>
          <select
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setAbsent(new Set());
              setJustified(new Set());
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
        <div>
          <label className="label">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setDone(null);
            }}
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
          {roster.map((s) => {
            const isAbsent = absent.has(s.id);
            return (
              <li key={s.id} className="flex items-center gap-2 px-3 py-2">
                <button
                  type="button"
                  onClick={() => toggleAbsent(s.id)}
                  aria-pressed={isAbsent}
                  className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1 text-left transition ${
                    isAbsent ? "opacity-100" : "opacity-90"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      isAbsent
                        ? "bg-red-100 text-red-600"
                        : "bg-emerald-50 text-emerald-600"
                    }`}
                  >
                    {isAbsent ? (
                      <UserX className="h-4 w-4" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                  </span>
                  <span
                    className={`truncate text-sm ${
                      isAbsent
                        ? "font-semibold text-red-700"
                        : "font-medium text-slate-700"
                    }`}
                  >
                    {s.full_name}
                  </span>
                </button>

                {isAbsent && (
                  <button
                    type="button"
                    onClick={() => toggleJustified(s.id)}
                    className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                      justified.has(s.id)
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {justified.has(s.id) ? "Justifiée" : "Justifier"}
                  </button>
                )}
              </li>
            );
          })}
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

      <button
        onClick={save}
        disabled={pending || roster.length === 0}
        className="btn-primary w-full disabled:opacity-60"
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Enregistrer l&apos;appel
        {absent.size > 0 && ` · ${absent.size} absent${absent.size > 1 ? "s" : ""}`}
      </button>
    </div>
  );
}
