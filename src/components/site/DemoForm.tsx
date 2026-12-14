"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { submitDemoRequest } from "@/app/actions/demo";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { DictionaryKey } from "@/lib/i18n/dictionary";

const ERRORS: Record<string, DictionaryKey> = {
  required: "demo.err.required",
  contact: "demo.err.contact",
  email: "demo.err.email",
  server: "demo.err.server",
};

/**
 * Le formulaire de demande de démonstration.
 *
 * Court à dessein : qui est l'école, qui écrit, comment la joindre. Le
 * reste se dit au téléphone. Un email OU un téléphone suffit — beaucoup de
 * directeurs répondent plus vite au téléphone qu'aux emails.
 */
export function DemoForm() {
  const { t } = useTranslation();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function submit(fd: FormData) {
    setError(null);
    start(async () => {
      const res = await submitDemoRequest(fd);
      if (!res.ok) return setError(t(ERRORS[res.error] ?? "demo.err.server"));
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div className="card flex flex-col items-start gap-3 p-6">
        <CheckCircle2 className="h-7 w-7 text-emerald-700" strokeWidth={1.6} />
        <h2 className="text-[20px] font-semibold text-encre">{t("demo.sentTitle")}</h2>
        <p className="text-[15px] leading-relaxed text-texte">{t("demo.sentBody")}</p>
      </div>
    );
  }

  const opt = <span className="font-normal normal-case tracking-normal text-slate-400"> · {t("demo.optional")}</span>;

  return (
    <form action={submit} className="card space-y-4 p-5 sm:p-6" noValidate>
      {/* Champ piège pour les robots : hors écran, ignoré des lecteurs. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="demo-school">{t("demo.schoolName")}</label>
          <input id="demo-school" name="school_name" required className="input" autoComplete="organization" />
        </div>
        <div>
          <label className="label" htmlFor="demo-kind">{t("demo.kind")}{opt}</label>
          <select id="demo-kind" name="school_kind" className="input" defaultValue="">
            <option value="">—</option>
            <option value="creche">{t("demo.kind.creche")}</option>
            <option value="primaire">{t("demo.kind.primaire")}</option>
            <option value="cem">{t("demo.kind.cem")}</option>
            <option value="lycee">{t("demo.kind.lycee")}</option>
            <option value="multi">{t("demo.kind.multi")}</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="demo-students">{t("demo.students")}{opt}</label>
          <input id="demo-students" name="students" inputMode="numeric" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="demo-name">{t("demo.contactName")}</label>
          <input id="demo-name" name="contact_name" required className="input" autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="demo-role">{t("demo.role")}{opt}</label>
          <input id="demo-role" name="role" className="input" placeholder={t("demo.rolePlaceholder")} />
        </div>
        <div>
          <label className="label" htmlFor="demo-email">{t("demo.email")}</label>
          <input id="demo-email" name="email" type="email" dir="ltr" className="input" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="demo-phone">{t("demo.phone")}</label>
          <input id="demo-phone" name="phone" type="tel" dir="ltr" className="input" autoComplete="tel" />
        </div>
        <p className="-mt-2 text-xs text-texte-2 sm:col-span-2">{t("demo.contactHint")}</p>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="demo-city">{t("demo.city")}{opt}</label>
          <input id="demo-city" name="city" className="input" autoComplete="address-level2" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="demo-message">{t("demo.message")}{opt}</label>
          <textarea id="demo-message" name="message" rows={4} className="input resize-none" />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-marge-bg px-3 py-2 text-sm text-marge">
          {error}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        {t("demo.submit")}
      </button>
    </form>
  );
}
