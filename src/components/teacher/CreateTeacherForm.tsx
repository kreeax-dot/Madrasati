"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { createTeacher } from "@/app/actions/teachers";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

export function CreateTeacherForm() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ code: string; name: string } | null>(
    null,
  );

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createTeacher(fd);
      if (!res.ok) return setError(res.error);
      setIssued({ code: res.code, name: res.fullName });
      setOpen(false);
    });
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setError(null);
        }}
        className="btn-primary w-full"
      >
        <Plus className="h-4 w-4" />
        {open ? t("common.cancel") : t("teacher.add")}
      </button>

      {issued && !open && (
        <div className="card space-y-1 p-4 text-center">
          <p className="text-sm text-slate-600">
            {t("teacher.codeReady")} {issued.name}
          </p>
          <p
            dir="ltr"
            className="font-mono text-2xl font-bold tracking-widest text-brand-700"
          >
            {issued.code}
          </p>
          <p className="text-xs text-slate-500">{t("teacher.codeHint")}</p>
          <p className="text-xs text-slate-500">{t("teacher.afterCode")}</p>
        </div>
      )}

      {open && (
        <form onSubmit={onSubmit} className="card space-y-3 p-4">
          <div>
            <label className="label">{t("teacher.fullName")}</label>
            <input name="full_name" required className="input" />
          </div>
          <div>
            <label className="label">{t("teacher.email")}</label>
            <input name="email" type="email" required className="input" />
          </div>
          {error && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          <button type="submit" disabled={pending} className="btn-primary w-full">
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("teacher.createCode")}
          </button>
        </form>
      )}
    </div>
  );
}
