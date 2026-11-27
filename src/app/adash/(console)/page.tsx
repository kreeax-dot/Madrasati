import Link from "next/link";
import {
  AlertTriangle,
  GraduationCap,
  School as SchoolIcon,
  UserCog,
  Users,
} from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth";
import { OrphanDirectorsList } from "@/components/admin/OrphanDirectorsList";

type SchoolRow = { id: string; name: string; is_active: boolean | null };
type ProfileRow = {
  id: string;
  email: string;
  full_name: string;
  role: string;
  school_id: string | null;
};

export default async function ConsoleOverviewPage() {
  await requireSuperAdmin();
  const admin = createAdminClient();

  const [schoolsRes, profilesRes, studentsRes] = await Promise.all([
    admin.from("schools").select("*").order("created_at", { ascending: false }),
    admin
      .from("profiles")
      .select("id, email, full_name, role, school_id")
      .order("created_at", { ascending: false }),
    admin.from("students").select("id, school_id"),
  ]);

  const schemaError = schoolsRes.error?.message ?? null;

  const schools = ((schoolsRes.data ?? []) as SchoolRow[]).map((s) => ({
    ...s,
    is_active: s.is_active === false ? false : true,
  }));
  const profiles = (profilesRes.data ?? []) as ProfileRow[];
  const students = studentsRes.data ?? [];

  const byRole = (r: string) => profiles.filter((p) => p.role === r);
  const orphanDirectors = byRole("director").filter((p) => !p.school_id);

  const schoolsWithDirector = new Set(
    byRole("director")
      .map((p) => p.school_id)
      .filter(Boolean) as string[],
  );
  const schoolsWithoutDirector = schools.filter(
    (s) => !schoolsWithDirector.has(s.id),
  );
  const inactiveSchools = schools.filter((s) => !s.is_active);

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Vue d&apos;ensemble
        </h1>
        <p className="text-sm text-slate-500">
          L&apos;état du parc, toutes écoles confondues.
        </p>
      </header>

      {schemaError && (
        <div className="card flex items-start gap-3 border-amber-200 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">Schéma incomplet</p>
            <p className="mt-0.5">{schemaError}</p>
          </div>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Écoles actives"
          value={schools.filter((s) => s.is_active).length}
          total={schools.length}
          icon={<SchoolIcon className="h-4 w-4" />}
          href="/adash/schools"
        />
        <Stat
          label="Élèves"
          value={students.length}
          icon={<GraduationCap className="h-4 w-4" />}
          href="/adash/students"
        />
        <Stat
          label="Directeurs"
          value={byRole("director").length}
          icon={<UserCog className="h-4 w-4" />}
          href="/adash/accounts?role=director"
        />
        <Stat
          label="Comptes"
          value={profiles.length}
          icon={<Users className="h-4 w-4" />}
          href="/adash/accounts"
        />
      </section>

      {/* Les anomalies d'abord : c'est ce qui demande une action. Rien ne
          s'affiche quand tout va bien, plutôt qu'une section vide. */}
      {(orphanDirectors.length > 0 ||
        schoolsWithoutDirector.length > 0 ||
        inactiveSchools.length > 0) && (
        <section className="space-y-4">
          <h2 className="section-title">À traiter</h2>

          {schoolsWithoutDirector.length > 0 && (
            <div className="card p-4">
              <p className="text-sm font-semibold text-slate-900">
                {schoolsWithoutDirector.length} école
                {schoolsWithoutDirector.length > 1 ? "s" : ""} sans directeur
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Personne ne peut s&apos;y connecter tant qu&apos;un compte
                directeur n&apos;est pas créé.
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {schoolsWithoutDirector.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/adash/schools/${s.id}`}
                      className="inline-flex rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                    >
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {inactiveSchools.length > 0 && (
            <div className="card p-4">
              <p className="text-sm font-semibold text-slate-900">
                {inactiveSchools.length} école
                {inactiveSchools.length > 1 ? "s" : ""} désactivée
                {inactiveSchools.length > 1 ? "s" : ""}
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {inactiveSchools.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/adash/schools/${s.id}`}
                      className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                    >
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {orphanDirectors.length > 0 && (
            <div>
              <div className="mb-2 flex items-start gap-2">
                <UserCog className="mt-0.5 h-4 w-4 text-amber-600" />
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Directeurs orphelins
                  </p>
                  <p className="text-xs text-slate-500">
                    Sans école — réassignez ou supprimez.
                  </p>
                </div>
              </div>
              <OrphanDirectorsList
                directors={orphanDirectors.map((d) => ({
                  id: d.id,
                  email: d.email,
                  full_name: d.full_name,
                }))}
                schools={schools.map((s) => ({ id: s.id, name: s.name }))}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  total,
  icon,
  href,
}: {
  label: string;
  value: number;
  total?: number;
  icon: React.ReactNode;
  href: string;
}) {
  return (
    <Link href={href} className="card p-4 transition hover:shadow-card">
      <div className="flex items-center gap-2 text-slate-400">
        {icon}
        <span className="truncate text-[11px] font-semibold uppercase tracking-wider">
          {label}
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold leading-none tabular-nums text-slate-900">
        {value}
        {typeof total === "number" && total !== value && (
          <span className="text-base font-medium text-slate-400"> / {total}</span>
        )}
      </p>
    </Link>
  );
}
