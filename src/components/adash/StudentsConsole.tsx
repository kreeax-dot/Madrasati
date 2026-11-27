"use client";

import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  adminCreateStudent,
  adminDeleteStudent,
  adminUpdateStudent,
} from "@/app/actions/console";

type School = { id: string; name: string };
type Student = {
  id: string;
  school_id: string;
  full_name: string;
  class_name: string | null;
  date_of_birth: string | null;
};

export function StudentsConsole({
  schools,
  students,
  totalCount,
  maxRows,
}: {
  schools: School[];
  students: Student[];
  totalCount: number;
  maxRows: number;
}) {
  const [query, setQuery] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("");
  const [editing, setEditing] = useState<Student | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const schoolName = useMemo(() => {
    const m = new Map(schools.map((s) => [s.id, s.name]));
    return (id: string) => m.get(id) ?? "—";
  }, [schools]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (schoolFilter && s.school_id !== schoolFilter) return false;
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        (s.class_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [students, query, schoolFilter]);

  function onDelete(id: string) {
    setError(null);
    startTransition(async () => {
      const res = await adminDeleteStudent(id);
      if (!res.ok) setError(res.error);
      setConfirmId(null);
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Élèves
          </h1>
          <p className="text-sm text-slate-500">
            {filtered.length} affiché{filtered.length > 1 ? "s" : ""} sur{" "}
            {totalCount} au total
          </p>
        </div>
        <button
          onClick={() => {
            setCreating(true);
            setEditing(null);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          Ajouter un élève
        </button>
      </header>

      {totalCount > maxRows && (
        <div className="card flex items-start gap-2 border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          Seuls les {maxRows} premiers élèves sont chargés. Filtrez par école
          pour voir les autres.
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input pl-10"
            placeholder="Rechercher un nom, une classe…"
          />
        </div>
        <select
          value={schoolFilter}
          onChange={(e) => setSchoolFilter(e.target.value)}
          className="input w-auto min-w-[12rem]"
        >
          <option value="">Toutes les écoles</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="card flex items-start gap-2 border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {(creating || editing) && (
        <StudentForm
          schools={schools}
          student={editing}
          onDone={() => {
            setCreating(false);
            setEditing(null);
          }}
          onError={setError}
        />
      )}

      {filtered.length === 0 ? (
        <div className="card px-4 py-16 text-center text-sm text-slate-400">
          Aucun élève ne correspond.
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 lg:grid lg:grid-cols-[1.4fr_1.2fr_8rem_8rem_5rem] lg:gap-4">
            <span>Nom</span>
            <span>École</span>
            <span>Classe</span>
            <span>Naissance</span>
            <span className="text-right">Actions</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {filtered.map((s) => (
              <li
                key={s.id}
                className="px-5 py-3 lg:grid lg:grid-cols-[1.4fr_1.2fr_8rem_8rem_5rem] lg:items-center lg:gap-4"
              >
                <p className="truncate text-sm font-medium text-slate-900">
                  {s.full_name}
                </p>
                <p className="truncate text-xs text-slate-500 lg:text-sm">
                  {schoolName(s.school_id)}
                </p>
                <p className="hidden truncate text-sm text-slate-600 lg:block">
                  {s.class_name || "—"}
                </p>
                <p className="hidden text-sm tabular-nums text-slate-600 lg:block">
                  {s.date_of_birth || "—"}
                </p>
                <div className="mt-2 flex items-center gap-1 lg:mt-0 lg:justify-end">
                  <button
                    onClick={() => {
                      setEditing(s);
                      setCreating(false);
                    }}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                    aria-label={`Modifier ${s.full_name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {confirmId === s.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onDelete(s.id)}
                        disabled={pending}
                        className="rounded-lg bg-red-600 px-2 py-1 text-xs font-semibold text-white"
                      >
                        {pending ? "…" : "Confirmer"}
                      </button>
                      <button
                        onClick={() => setConfirmId(null)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                        aria-label="Annuler"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmId(s.id)}
                      className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                      aria-label={`Supprimer ${s.full_name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StudentForm({
  schools,
  student,
  onDone,
  onError,
}: {
  schools: School[];
  student: Student | null;
  onDone: () => void;
  onError: (msg: string | null) => void;
}) {
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = student
        ? await adminUpdateStudent(fd)
        : await adminCreateStudent(fd);
      if (!res.ok) return onError(res.error);
      onDone();
    });
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">
          {student ? `Modifier ${student.full_name}` : "Nouvel élève"}
        </h2>
        <button
          type="button"
          onClick={onDone}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          aria-label="Fermer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {student && <input type="hidden" name="id" value={student.id} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <label className="label">Nom complet</label>
          <input
            name="full_name"
            required
            defaultValue={student?.full_name ?? ""}
            className="input"
          />
        </div>
        <div>
          <label className="label">École</label>
          <select
            name="school_id"
            required
            defaultValue={student?.school_id ?? ""}
            className="input"
          >
            <option value="">Choisir…</option>
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Classe</label>
          <input
            name="class_name"
            defaultValue={student?.class_name ?? ""}
            className="input"
            placeholder="CP A"
          />
        </div>
        <div>
          <label className="label">Date de naissance</label>
          <input
            name="date_of_birth"
            type="date"
            defaultValue={student?.date_of_birth ?? ""}
            className="input"
          />
        </div>
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {student ? "Enregistrer" : "Créer l'élève"}
        </button>
        <button type="button" onClick={onDone} className="btn-ghost">
          Annuler
        </button>
      </div>
    </form>
  );
}
