"use client";

import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  adminCreateStudent,
  adminDeleteStudent,
  adminGenerateParentCode,
  adminGenerateStudentCode,
  adminResetPassword,
  adminSendOtp,
  adminUpdateStudent,
} from "@/app/actions/console";

type School = { id: string; name: string };
type LinkedAccount = { id: string; email: string };
type Student = {
  id: string;
  school_id: string;
  full_name: string;
  class_name: string | null;
  date_of_birth: string | null;
  /** Compte de l'élève lui-même (profiles.student_id). */
  account?: LinkedAccount | null;
  /** Compte du parent rattaché (students.parent_id). */
  parentAccount?: LinkedAccount | null;
  /** Code d'inscription élève encore valable, s'il y en a un. */
  studentCode?: string | null;
  /** Code d'inscription parent encore valable, s'il y en a un. */
  parentCode?: string | null;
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
  const [accessId, setAccessId] = useState<string | null>(null);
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
          <h1 className="font-display text-[22px] font-extrabold text-encre">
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
          <div className="hidden border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 lg:grid lg:grid-cols-[1.4fr_1.1fr_6rem_7rem_7rem_6rem] lg:gap-4">
            <span>Nom</span>
            <span>École</span>
            <span>Classe</span>
            <span>Naissance</span>
            <span>Compte</span>
            <span className="text-right">Actions</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {filtered.map((s) => (
              <li key={s.id}>
                <div className="px-5 py-3 lg:grid lg:grid-cols-[1.4fr_1.1fr_6rem_7rem_7rem_6rem] lg:items-center lg:gap-4">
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
                <span className="hidden lg:block">
                  {s.account ? (
                    <span className="badge-green">Élève</span>
                  ) : s.studentCode ? (
                    <span className="badge-blue">Code émis</span>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </span>
                <div className="mt-2 flex items-center gap-1 lg:mt-0 lg:justify-end">
                  <button
                    onClick={() =>
                      setAccessId((v) => (v === s.id ? null : s.id))
                    }
                    className={`rounded-lg p-2 transition ${
                      accessId === s.id
                        ? "bg-brand-600 text-white"
                        : "text-slate-500 hover:bg-slate-100"
                    }`}
                    aria-label={`Accès de ${s.full_name}`}
                    aria-expanded={accessId === s.id}
                  >
                    <Settings2 className="h-4 w-4" />
                  </button>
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
                </div>

                {accessId === s.id && (
                  <StudentAccessPanel
                    student={s}
                    onClose={() => setAccessId(null)}
                  />
                )}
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

/**
 * Panneau « accès » d'un élève : tout ce qu'il faut pour mettre un élève ou
 * son parent en situation de se connecter, et pour les dépanner ensuite.
 *
 * Il réunit délibérément deux mondes que l'app sépare : les codes
 * d'inscription (avant qu'un compte existe) et la reprise en main d'un
 * compte (une fois qu'il existe). Du point de vue de l'opérateur, c'est la
 * même question — « pourquoi cette famille n'arrive pas à entrer ? » — et la
 * réponse ne devrait pas dépendre de l'écran sur lequel on se trouve.
 */
function StudentAccessPanel({
  student,
  onClose,
}: {
  student: Student;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [studentCode, setStudentCode] = useState(student.studentCode ?? null);
  const [parentCode, setParentCode] = useState(student.parentCode ?? null);
  const [password, setPassword] = useState<{ who: string; value: string } | null>(
    null,
  );
  const [copied, setCopied] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function run(fn: () => Promise<void>) {
    setMsg(null);
    setErr(null);
    startTransition(fn);
  }

  function copy(value: string, tag: string) {
    navigator.clipboard?.writeText(value);
    setCopied(tag);
  }

  return (
    <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Accès — {student.full_name}
        </p>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
          aria-label="Fermer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ── Élève ─────────────────────────────────────────────────────── */}
        <section className="card p-3">
          <p className="text-xs font-semibold text-slate-900">Compte élève</p>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            {student.account ? student.account.email : "Aucun compte créé"}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const res = await adminGenerateStudentCode(student.id);
                  if (!res.ok) return setErr(res.error);
                  setStudentCode(res.code);
                })
              }
              className="btn-ghost px-2.5 py-1.5 text-xs"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {studentCode ? "Nouveau code" : "Générer un code"}
            </button>

            {student.account && (
              <>
                <button
                  disabled={pending}
                  onClick={() =>
                    run(async () => {
                      const res = await adminResetPassword(student.account!.id);
                      if (!res.ok) return setErr(res.error);
                      setPassword({ who: res.email, value: res.password });
                      setCopied(null);
                    })
                  }
                  className="btn-ghost px-2.5 py-1.5 text-xs"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Mot de passe
                </button>
                <button
                  disabled={pending}
                  onClick={() =>
                    run(async () => {
                      const res = await adminSendOtp(student.account!.id);
                      if (!res.ok) return setErr(res.error);
                      setMsg(`Code envoyé à ${res.email}.`);
                    })
                  }
                  className="btn-ghost px-2.5 py-1.5 text-xs"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Envoyer un code
                </button>
              </>
            )}
          </div>

          {studentCode && (
            <CodeChip
              code={studentCode}
              copied={copied === "student"}
              onCopy={() => copy(studentCode, "student")}
            />
          )}
        </section>

        {/* ── Parent ────────────────────────────────────────────────────── */}
        <section className="card p-3">
          <p className="text-xs font-semibold text-slate-900">Compte parent</p>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            {student.parentAccount
              ? student.parentAccount.email
              : "Aucun parent rattaché"}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const res = await adminGenerateParentCode(student.id);
                  if (!res.ok) return setErr(res.error);
                  setParentCode(res.code);
                })
              }
              className="btn-ghost px-2.5 py-1.5 text-xs"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {parentCode ? "Nouveau code" : "Générer un code"}
            </button>

            {student.parentAccount && (
              <>
                <button
                  disabled={pending}
                  onClick={() =>
                    run(async () => {
                      const res = await adminResetPassword(
                        student.parentAccount!.id,
                      );
                      if (!res.ok) return setErr(res.error);
                      setPassword({ who: res.email, value: res.password });
                      setCopied(null);
                    })
                  }
                  className="btn-ghost px-2.5 py-1.5 text-xs"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Mot de passe
                </button>
                <button
                  disabled={pending}
                  onClick={() =>
                    run(async () => {
                      const res = await adminSendOtp(student.parentAccount!.id);
                      if (!res.ok) return setErr(res.error);
                      setMsg(`Code envoyé à ${res.email}.`);
                    })
                  }
                  className="btn-ghost px-2.5 py-1.5 text-xs"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Envoyer un code
                </button>
              </>
            )}
          </div>

          {parentCode && (
            <CodeChip
              code={parentCode}
              copied={copied === "parent"}
              onCopy={() => copy(parentCode, "parent")}
            />
          )}
        </section>
      </div>

      {password && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
            Affiché une seule fois — {password.who}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="flex-1 break-all rounded-lg bg-white px-2.5 py-1.5 font-mono text-sm">
              {password.value}
            </code>
            <button
              onClick={() => copy(password.value, "pwd")}
              className="btn-ghost shrink-0 px-2.5 py-1.5 text-xs"
            >
              {copied === "pwd" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied === "pwd" ? "Copié" : "Copier"}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-amber-800">
            Rien n&apos;en est conservé en clair : fermer sans copier oblige à
            en générer un autre.
          </p>
        </div>
      )}

      {msg && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {msg}
        </p>
      )}
      {err && (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </p>
      )}
    </div>
  );
}

function CodeChip({
  code,
  copied,
  onCopy,
}: {
  code: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="mt-2.5 flex items-center gap-2">
      <code className="rounded-lg bg-brand-50 px-2.5 py-1 font-mono text-sm font-semibold tracking-wider text-brand-800">
        {code}
      </code>
      <button
        onClick={onCopy}
        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200"
        aria-label="Copier le code"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
