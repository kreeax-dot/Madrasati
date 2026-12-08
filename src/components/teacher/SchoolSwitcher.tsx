"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { switchTeacherSchool } from "@/app/actions/teachers";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

export function SchoolSwitcher({
  schools,
  currentId,
}: {
  schools: { id: string; name: string }[];
  currentId: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="mb-4">
      <label className="label">{t("teacher.switchSchool")}</label>
      <select
        className="input"
        value={currentId}
        disabled={pending}
        onChange={(e) => {
          const id = e.target.value;
          setError(null);
          startTransition(async () => {
            const res = await switchTeacherSchool(id);
            if (!res.ok) return setError(res.error);
            router.refresh();
          });
        }}
      >
        {schools.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
