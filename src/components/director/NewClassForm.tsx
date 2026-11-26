"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClass } from "@/app/actions/director";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

/**
 * Client form for class creation.
 *
 * `createClass` used to `redirect()` straight from the action, which meant
 * any validation or Supabase error surfaced as an opaque Next.js digest.
 * The action now returns a result and navigation happens here, so the
 * director actually sees what went wrong.
 */
export function NewClassForm() {
  const router = useRouter();
  const { t } = useTranslation();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        const res = await createClass(fd);
        if (!res.ok) return setError(res.error);
        router.push("/classes");
        router.refresh();
      } catch (err: any) {
        setError(err?.message ?? t("common.error"));
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="label">{t("class.name")}</label>
        <input
          name="name"
          required
          maxLength={60}
          className="input"
          placeholder="CE1 — A"
        />
      </div>
      <div>
        <label className="label">{t("class.level")}</label>
        <input
          name="level"
          maxLength={60}
          className="input"
          placeholder={t("class.levelPlaceholder")}
        />
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="btn-primary w-full disabled:opacity-60"
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        {t("page.classes.addCta")}
      </button>
    </form>
  );
}
