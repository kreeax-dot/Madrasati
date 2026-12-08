import { st } from "@/lib/i18n/server";
import type { ActivityEntry } from "@/types/database";

/** Le journal d'un enseignant, lu tel qu'il a été écrit. */
export function ActivityList({ entries }: { entries: ActivityEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="py-3 text-sm text-slate-400">{st("teacher.noActivity")}</p>
    );
  }
  return (
    <ul className="divide-y divide-slate-100">
      {entries.map((e) => (
        <li key={e.id} className="py-2">
          <p className="text-sm text-slate-800">{e.summary}</p>
          <p className="text-[11px] text-slate-400">
            {new Date(e.created_at).toLocaleString("fr-FR", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Africa/Algiers",
            })}
          </p>
        </li>
      ))}
    </ul>
  );
}
