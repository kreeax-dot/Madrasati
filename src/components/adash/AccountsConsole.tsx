"use client";

import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import {
  adminDeleteAccounts,
  adminResetPassword,
  adminSendOtp,
  adminUpdateAccountEmail,
} from "@/app/actions/console";

type School = { id: string; name: string };
type Account = {
  id: string;
  email: string;
  full_name: string;
  /** `null` = compte d'authentification sans profil (inscription interrompue). */
  role: string | null;
  school_id: string | null;
  created_at: string;
  lastSignIn: string | null;
};

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super-admin",
  director: "Directeur",
  teacher: "Enseignant",
  parent: "Parent",
  student: "Élève",
};

function fmt(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  });
}

export function AccountsConsole({
  accounts,
  schools,
  currentUserId,
  initialRole,
}: {
  accounts: Account[];
  schools: School[];
  currentUserId: string;
  initialRole: string;
}) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState(initialRole);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [panelId, setPanelId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const schoolName = useMemo(() => {
    const m = new Map(schools.map((s) => [s.id, s.name]));
    return (id: string | null) => (id ? (m.get(id) ?? "—") : "—");
  }, [schools]);

  const ghostCount = accounts.filter((a) => a.role === null).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((a) => {
      if (roleFilter === "ghost" ? a.role !== null : roleFilter && a.role !== roleFilter)
        return false;
      if (!q) return true;
      return (
        a.email.toLowerCase().includes(q) ||
        a.full_name.toLowerCase().includes(q)
      );
    });
  }, [accounts, query, roleFilter]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    const selectable = filtered
      .filter((a) => a.id !== currentUserId)
      .map((a) => a.id);
    setSelected((prev) =>
      selectable.every((id) => prev.has(id)) ? new Set() : new Set(selectable),
    );
  }

  function onDelete() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await adminDeleteAccounts(Array.from(selected));
      setConfirming(false);
      if (!res.ok) return setError(res.error);
      setSelected(new Set());
      setNotice(
        res.skipped.length
          ? `${res.deleted} compte(s) supprimé(s). ${res.skipped.length} refusé(s) : ${res.skipped[0]}`
          : `${res.deleted} compte(s) supprimé(s).`,
      );
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] font-extrabold text-encre">
            Comptes
          </h1>
          <p className="text-sm text-slate-500">
            {accounts.length} compte{accounts.length > 1 ? "s" : ""}
            {ghostCount > 0 && ` · ${ghostCount} sans profil`}
          </p>
        </div>
        {selected.size > 0 &&
          (confirming ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-600">
                Supprimer {selected.size} compte{selected.size > 1 ? "s" : ""} ?
                C&apos;est définitif.
              </span>
              <button
                onClick={onDelete}
                disabled={pending}
                className="btn bg-red-600 px-3 py-2 text-white"
              >
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirmer
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="btn-ghost px-3 py-2"
              >
                Annuler
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirming(true)}
              className="btn bg-red-50 px-3 py-2 text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" />
              Supprimer ({selected.size})
            </button>
          ))}
      </header>

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input pl-10"
            placeholder="Rechercher un email, un nom…"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="input w-auto min-w-[12rem]"
        >
          <option value="">Tous les rôles</option>
          <option value="super_admin">Super-admin</option>
          <option value="director">Directeur</option>
          <option value="parent">Parent</option>
          <option value="student">Élève</option>
          <option value="ghost">Sans profil</option>
        </select>
      </div>

      {error && (
        <div className="card flex items-start gap-2 border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div className="card border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="grid grid-cols-[1.5rem_1fr_2rem] items-center gap-4 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 lg:grid-cols-[1.5rem_1.6fr_8rem_1.2fr_6rem_6rem_2rem]">
          <input
            type="checkbox"
            onChange={toggleAll}
            checked={
              filtered.length > 0 &&
              filtered
                .filter((a) => a.id !== currentUserId)
                .every((a) => selected.has(a.id))
            }
            className="h-4 w-4"
            aria-label="Tout sélectionner"
          />
          <span>Compte</span>
          <span className="hidden lg:block">Rôle</span>
          <span className="hidden lg:block">École</span>
          <span className="hidden lg:block">Créé</span>
          <span className="hidden lg:block">Connexion</span>
          <span className="sr-only">Accès</span>
        </div>

        {filtered.length === 0 ? (
          <p className="px-5 py-16 text-center text-sm text-slate-400">
            Aucun compte ne correspond.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((a) => {
              const isSelf = a.id === currentUserId;
              return (
                <li
                  key={a.id}
                  className={selected.has(a.id) ? "bg-brand-50/40" : ""}
                >
                  <div className="grid grid-cols-[1.5rem_1fr_2rem] items-center gap-4 px-5 py-3 lg:grid-cols-[1.5rem_1.6fr_8rem_1.2fr_6rem_6rem_2rem]">
                  <input
                    type="checkbox"
                    checked={selected.has(a.id)}
                    onChange={() => toggle(a.id)}
                    disabled={isSelf}
                    className="h-4 w-4 disabled:opacity-30"
                    aria-label={`Sélectionner ${a.email}`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {a.full_name || a.email}
                      {isSelf && (
                        <span className="ml-2 text-[11px] font-normal text-slate-400">
                          vous
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">{a.email}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400 lg:hidden">
                      {a.role ? ROLE_LABEL[a.role] : "Sans profil"} ·{" "}
                      {schoolName(a.school_id)}
                    </p>
                  </div>
                  <span className="hidden lg:block">
                    {a.role ? (
                      <span className="badge-blue">{ROLE_LABEL[a.role]}</span>
                    ) : (
                      <span className="badge-amber">Sans profil</span>
                    )}
                  </span>
                  <span className="hidden truncate text-sm text-slate-600 lg:block">
                    {schoolName(a.school_id)}
                  </span>
                  <span className="hidden text-sm tabular-nums text-slate-500 lg:block">
                    {fmt(a.created_at)}
                  </span>
                  <span className="hidden text-sm tabular-nums text-slate-500 lg:block">
                    {a.lastSignIn ? fmt(a.lastSignIn) : "jamais"}
                  </span>
                  {a.role ? (
                    <button
                      onClick={() =>
                        setPanelId((v) => (v === a.id ? null : a.id))
                      }
                      className={`rounded-lg p-1.5 transition ${
                        panelId === a.id
                          ? "bg-brand-600 text-white"
                          : "text-slate-400 hover:bg-slate-100"
                      }`}
                      aria-label={`Gérer l'accès de ${a.email}`}
                      aria-expanded={panelId === a.id}
                    >
                      <Settings2 className="h-4 w-4" />
                    </button>
                  ) : (
                    <span />
                  )}
                  </div>

                  {panelId === a.id && a.role && (
                    <AccessPanel
                      account={a}
                      onClose={() => setPanelId(null)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="text-xs leading-relaxed text-slate-400">
        « Sans profil » désigne un compte créé dans l&apos;authentification mais
        dont l&apos;inscription ne s&apos;est jamais terminée : il ne peut rien
        faire dans l&apos;application. « Connexion » indique la dernière
        connexion réussie — « jamais » signale un compte qui n&apos;a jamais
        servi.
      </p>
    </div>
  );
}

/**
 * Panneau d'accès d'un compte : changer l'identifiant, remettre un mot de
 * passe, ou envoyer un code pour que la personne reprenne la main seule.
 *
 * Le mot de passe généré n'est affiché qu'ici et qu'une fois : il n'est
 * stocké nulle part en clair, donc le refermer sans l'avoir copié oblige à
 * en générer un autre. C'est dit explicitement plutôt que subi.
 */
function AccessPanel({
  account,
  onClose,
}: {
  account: Account;
  onClose: () => void;
}) {
  const [email, setEmail] = useState(account.email);
  const [pending, startTransition] = useTransition();
  const [password, setPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function run(fn: () => Promise<void>) {
    setMsg(null);
    setErr(null);
    startTransition(fn);
  }

  return (
    <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Accès du compte
        </p>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
          aria-label="Fermer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <div>
          <label className="label">Identifiant de connexion</label>
          <div className="flex gap-2">
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
              type="email"
            />
            <button
              disabled={pending || email.trim() === account.email}
              onClick={() =>
                run(async () => {
                  const res = await adminUpdateAccountEmail(
                    account.id,
                    email,
                  );
                  if (!res.ok) return setErr(res.error);
                  setMsg("Identifiant mis à jour.");
                })
              }
              className="btn-ghost shrink-0 px-3 py-2 text-xs disabled:opacity-40"
            >
              Enregistrer
            </button>
          </div>
        </div>

        <div className="flex items-end gap-2">
          <button
            disabled={pending}
            onClick={() =>
              run(async () => {
                const res = await adminResetPassword(account.id);
                if (!res.ok) return setErr(res.error);
                setPassword(res.password);
                setCopied(false);
              })
            }
            className="btn-ghost px-3 py-2 text-xs"
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" />
            )}
            Nouveau mot de passe
          </button>
          <button
            disabled={pending}
            onClick={() =>
              run(async () => {
                const res = await adminSendOtp(account.id);
                if (!res.ok) return setErr(res.error);
                setMsg(`Code à 6 chiffres envoyé à ${res.email}.`);
              })
            }
            className="btn-ghost px-3 py-2 text-xs"
          >
            <Mail className="h-3.5 w-3.5" />
            Envoyer un code
          </button>
        </div>
      </div>

      {password && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
            Affiché une seule fois
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="flex-1 break-all rounded-lg bg-white px-2.5 py-1.5 font-mono text-sm text-slate-900">
              {password}
            </code>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(password);
                setCopied(true);
              }}
              className="btn-ghost shrink-0 px-2.5 py-1.5 text-xs"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copié" : "Copier"}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-amber-800">
            Il n&apos;est enregistré nulle part en clair. Si tu fermes ce
            panneau sans l&apos;avoir copié, il faudra en générer un autre.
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
