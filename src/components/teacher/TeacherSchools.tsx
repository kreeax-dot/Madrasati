"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { setTeacherSchool } from "@/app/actions/teachers";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

type School = { id: string; name: string };

/** Console : les écoles où un enseignant a le droit d'exercer. */
export function TeacherSchools({
  teacherId,
  granted,
  schools,
}: {
  teacherId: string;
  granted: School[];
  schools: School[];
}) {
  const { t } = useTranslation();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const others = schools.filter((s) => !granted.some((g) => g.id === s.id));

  function set(schoolId: string, value: boolean) {
    setError(null);
    startTransition(async () => {
      const res = await setTeacherSchool(teacherId, schoolId, value);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {t("teacher.schools")}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {granted.map((s) => (
          <span key={s.id} className="badge-blue inline-flex items-center gap-1">
            {s.name}
            <button
              type="button"
              disabled={pending}
              aria-label={`${t("teacher.removeSchool")} ${s.name}`}
              onClick={() => {
                if (window.confirm(t("teacher.removeSchoolConfirm"))) {
                  set(s.id, false);
                }
              }}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {others.length > 0 && (
          <select
            aria-label={t("teacher.grantSchool")}
            className="input w-auto py-1.5 text-sm"
            value=""
            disabled={pending}
            onChange={(e) => e.target.value && set(e.target.value, true)}
          >
            <option value="">{t("teacher.grantSchool")}</option>
            {others.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
