import { st } from "@/lib/i18n/server";

/** Un enseignant sans affectation : on le dit, plutôt qu'un écran vide. */
export function NoClasses() {
  return (
    <div className="card px-4 py-10 text-center text-sm text-slate-500">
      {st("teacher.noClasses")}
    </div>
  );
}
