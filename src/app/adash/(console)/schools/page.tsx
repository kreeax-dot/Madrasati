import Link from "next/link";
import { ChevronRight, Plus, School as SchoolIcon } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth";

type SchoolRow = {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  is_active: boolean | null;
  created_at: string | null;
};

export default async function ConsoleSchoolsPage() {
  await requireSuperAdmin();
  const admin = createAdminClient();

  // `select("*")` et non une liste de colonnes : si une migration n'est pas
  // passée, on préfère une colonne absente à une liste vide inexpliquée.
  const [schoolsRes, studentsRes, profilesRes] = await Promise.all([
    admin.from("schools").select("*").order("created_at", { ascending: false }),
    admin.from("students").select("id, school_id"),
    admin.from("profiles").select("id, role, school_id"),
  ]);

  const schools = ((schoolsRes.data ?? []) as SchoolRow[]).map((s) => ({
    ...s,
    is_active: s.is_active === false ? false : true,
  }));

  // Agrégation côté serveur plutôt qu'une requête count par école : une école
  // de plus ne doit pas coûter une requête de plus.
  const studentsBySchool = new Map<string, number>();
  for (const s of studentsRes.data ?? []) {
    const k = (s as any).school_id as string | null;
    if (k) studentsBySchool.set(k, (studentsBySchool.get(k) ?? 0) + 1);
  }
  const directorsBySchool = new Map<string, number>();
  for (const p of profilesRes.data ?? []) {
    const row = p as any;
    if (row.role === "director" && row.school_id) {
      directorsBySchool.set(
        row.school_id,
        (directorsBySchool.get(row.school_id) ?? 0) + 1,
      );
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Écoles
          </h1>
          <p className="text-sm text-slate-500">
            {schools.length} école{schools.length > 1 ? "s" : ""} enregistrée
            {schools.length > 1 ? "s" : ""}
          </p>
        </div>
        <Link href="/adash/schools/new" className="btn-primary">
          <Plus className="h-4 w-4" />
          Créer une école
        </Link>
      </header>

      {schools.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-4 py-16 text-slate-400">
          <SchoolIcon className="h-6 w-6" />
          <p className="text-sm">Aucune école pour le moment.</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          {/* En-tête de tableau réservé au desktop : sur mobile chaque ligne
              se lit comme une carte. */}
          <div className="hidden border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 lg:grid lg:grid-cols-[1fr_7rem_7rem_6rem_1.5rem] lg:gap-4">
            <span>École</span>
            <span className="text-right">Élèves</span>
            <span className="text-right">Directeurs</span>
            <span className="text-right">Statut</span>
            <span />
          </div>
          <ul className="divide-y divide-slate-100">
            {schools.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/adash/schools/${s.id}`}
                  className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50 lg:grid lg:grid-cols-[1fr_7rem_7rem_6rem_1.5rem]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {s.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {s.address || "Aucune adresse"}
                    </p>
                  </div>
                  <span className="hidden text-right text-sm tabular-nums text-slate-700 lg:block">
                    {studentsBySchool.get(s.id) ?? 0}
                  </span>
                  <span className="hidden text-right text-sm tabular-nums text-slate-700 lg:block">
                    {directorsBySchool.get(s.id) ?? 0}
                  </span>
                  <span className="text-right">
                    {s.is_active ? (
                      <span className="badge-green">Active</span>
                    ) : (
                      <span className="badge-amber">Désactivée</span>
                    )}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
