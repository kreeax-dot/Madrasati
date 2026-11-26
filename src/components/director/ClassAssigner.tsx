"use client";

import { useState, useTransition } from "react";
import { assignStudentToClass } from "@/app/actions/director";

export function ClassAssigner({
  studentId,
  classId,
  classes,
}: {
  studentId: string;
  classId: string | null;
  classes: { id: string; name: string }[];
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const value = e.target.value || null;
    const previous = classId ?? "";
    setError(null);
    startTransition(async () => {
      const res = await assignStudentToClass(studentId, value);
      if (!res.ok) {
        setError(res.error);
        // Snap the <select> back: the assignment did not happen.
        e.target.value = previous;
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <select
        defaultValue={classId ?? ""}
        onChange={onChange}
        disabled={pending}
        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
      >
        <option value="">—</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      {error && (
        <span className="text-[11px] font-medium text-red-600">{error}</span>
      )}
    </div>
  );
}
