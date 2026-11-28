"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Loader2, RefreshCw, UserPlus, Users } from "lucide-react";
import { generateParentCode } from "@/app/actions/director";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

/**
 * Accès parent d'un élève, côté directeur.
 *
 * Trois états :
 *   • un parent est déjà rattaché  → on montre qui, rien à faire
 *   • un code est en attente        → on le remontre pour pouvoir le redonner
 *   • rien                          → bouton de génération
 *
 * Le code reste affiché après génération : le directeur doit pouvoir le
 * recopier sur un papier ou le dicter au téléphone.
 */
export function ParentAccessCard({
  studentId,
  parents,
  existingCode,
  allowSecond = false,
}: {
  studentId: string;
  /** Tous les parents rattachés — un, deux, ou aucun. */
  parents: { full_name: string; email: string }[];
  existingCode: string | null;
  /** `features.secondParent` de l'école : autorise un second compte. */
  allowSecond?: boolean;
}) {
  const { t } = useTranslation();
  const [code, setCode] = useState<string | null>(existingCode);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function generate() {
    setError(null);
    startTransition(async () => {
      const res = await generateParentCode(studentId);
      if (!res.ok) return setError(res.error);
      setCode(res.code);
      setCopied(false);
    });
  }

  function copy() {
    if (!code) return;
    navigator.clipboard?.writeText(code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      },
      () => setError(t("common.error")),
    );
  }

  const linked = (
    <div className="card border-emerald-200 bg-emerald-50 p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <Users className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
            {parents.length > 1 ? t("parent.linkedPlural") : t("parent.linked")}
          </p>
          <ul className="mt-0.5 space-y-1.5">
            {parents.map((p) => (
              <li key={p.email} className="min-w-0">
                <p className="truncate text-sm font-medium text-emerald-900">
                  {p.full_name}
                </p>
                <p className="truncate text-xs text-emerald-800">{p.email}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );

  // Un parent rattaché et l'école n'autorise pas le second : il n'y a plus
  // rien à faire, on affiche seulement qui a l'accès.
  if (parents.length > 0 && (!allowSecond || parents.length >= 2)) {
    return linked;
  }

  return (
    <div className="space-y-3">
      {parents.length > 0 && linked}
    <div className="card space-y-3 p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <UserPlus className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            {t("parent.accessTitle")}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{t("parent.accessHint")}</p>
        </div>
      </div>

      {code && (
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-center font-mono text-2xl font-bold tracking-[0.25em] text-slate-900">
            {code}
          </p>
          <button
            type="button"
            onClick={copy}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-white py-2 text-xs font-medium text-slate-700 shadow-soft"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? t("code.copied") : t("common.copy")}
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={generate}
        disabled={pending}
        className="btn-ghost w-full disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <RefreshCw className="h-4 w-4" />
        )}
        {code
          ? t("parent.regenerateCode")
          : parents.length > 0
            ? t("parent.generateSecondCode")
            : t("parent.generateCode")}
      </button>

      {code && (
        <p className="text-center text-[11px] text-slate-400">
          {t("parent.codeHint")}
        </p>
      )}
      </div>
    </div>
  );
}
