"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus } from "lucide-react";
import { linkAnotherChild } from "@/app/actions/parent-signup";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

/**
 * Rattachement d'un enfant supplémentaire, côté parent.
 *
 * Un parent de deux élèves reçoit deux codes du directeur. Le premier crée
 * son compte ; les suivants ne doivent PAS refaire une inscription complète
 * ni repasser par un OTP — il est déjà authentifié, il lui suffit de saisir
 * le code.
 */
export function AddChildCard() {
  const router = useRouter();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const fd = new FormData();
    fd.set("code", code);
    startTransition(async () => {
      const res = await linkAnotherChild(fd);
      if (!res.ok) return setError(res.error);
      setSuccess(
        res.studentName
          ? `${t("parent.childLinked")} ${res.studentName}`
          : t("parent.childLinked"),
      );
      setCode("");
      router.refresh();
      setTimeout(() => setOpen(false), 1500);
    });
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setError(null);
          setSuccess(null);
        }}
        className="btn-ghost w-full"
      >
        <Plus className="h-4 w-4" />
        {open ? t("common.cancel") : t("parent.addChild")}
      </button>

      {open && (
        <form onSubmit={onSubmit} className="card space-y-3 p-4">
          <p className="text-xs text-slate-500">{t("parent.addChildHint")}</p>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="input tracking-[0.3em] font-mono uppercase"
            placeholder="ABC1234"
            maxLength={10}
          />

          {error && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <Check className="h-4 w-4 shrink-0" />
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={pending}
            className="btn-primary w-full disabled:opacity-60"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("common.add")}
          </button>
        </form>
      )}
    </div>
  );
}
