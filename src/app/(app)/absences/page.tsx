import { requireModule } from "@/lib/school";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { TopBar } from "@/components/nav/TopBar";
import { st, getServerLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { getStaffScope } from "@/lib/teaching";
import { NoClasses } from "@/components/teacher/NoClasses";
import { NO_MATCH } from "@/lib/children";
import { formatDate } from "@/lib/utils";
import { AttendanceRoll } from "@/components/director/AttendanceRoll";
import { AbsenceCreator } from "@/components/director/AbsenceCreator";
import { Realtime } from "@/components/Realtime";

/** Lignes par page côté directeur. */
const PAGE_SIZE = 100;

export default async function AbsencesPage({
  searchParams,
}: {
  searchParams?: { page?: string };
}) {
  const { profile } = await requireRole(["director", "teacher", "parent", "student"]);
  await requireModule("absences");
  const supabase = createClient();
  const isDirector = profile.role === "director";
  const teacher = profile.role === "teacher" ? await getStaffScope() : null;
  const isStaff = isDirector || Boolean(teacher);
  const myClassIds = teacher?.classIds.length ? teacher.classIds : [NO_MATCH];

  // Les élèves sont lus d'abord : pour un enseignant, ce sont eux qui bornent
  // la liste des absences. `class_id` sert à l'appel de classe.
  let studentsQuery = supabase
    .from("students")
    .select("id, full_name, class_id")
    .order("full_name");
  let classesQuery = supabase.from("classes").select("id, name").order("name");
  if (teacher) {
    studentsQuery = studentsQuery.in("class_id", myClassIds);
    classesQuery = classesQuery.in("id", myClassIds);
  }
  const [{ data: students }, { data: classes }] = isStaff
    ? await Promise.all([studentsQuery, classesQuery])
    : [{ data: [] as any[] }, { data: [] as any[] }];

  // Une école de 200 élèves accumule ~3000 absences par an. Les charger
  // toutes et les rendre d'un bloc rendait la page inutilisable sur mobile
  // dès la deuxième année.
  const page = Math.max(1, Number(searchParams?.page ?? 1) || 1);
  const from = (page - 1) * PAGE_SIZE;

  let absencesQuery = supabase
    .from("absences")
    .select(
      "id, date, reason, justified, student_id",
      isStaff ? { count: "exact" } : {},
    )
    .order("date", { ascending: false });
  // Un parent ne voit que ses enfants : la liste est courte, on ne la coupe pas.
  if (isStaff) absencesQuery = absencesQuery.range(from, from + PAGE_SIZE - 1);
  if (teacher) {
    const ids = ((students as any[]) ?? []).map((s) => s.id as string);
    absencesQuery = absencesQuery.in("student_id", ids.length ? ids : [NO_MATCH]);
  }

  const { data: absencesRaw, count: totalCount } = await absencesQuery;
  const totalPages = Math.max(1, Math.ceil((totalCount ?? 0) / PAGE_SIZE));
  // Calculée ici et non dans le composant : un composant client est aussi
  // rendu côté serveur, et deux « aujourd'hui » différents cassent
  // l'hydratation.
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;


  // Resolve student names without the embedded FK join.
  const rawList = (absencesRaw as any[]) ?? [];
  let studentNameById = new Map<string, string>();
  const ids = Array.from(
    new Set(rawList.map((a) => a.student_id).filter(Boolean)),
  );
  if (ids.length > 0) {
    const { data: sts } = await supabase
      .from("students")
      .select("id, full_name")
      .in("id", ids);
    (sts ?? []).forEach((s: any) => studentNameById.set(s.id, s.full_name));
  }
  const absences = rawList.map((a) => ({
    ...a,
    students: a.student_id
      ? { full_name: studentNameById.get(a.student_id) ?? "—" }
      : null,
  }));

  return (
    <div className="space-y-5">
      <Realtime tables={["absences"]} />
      <TopBar
        subtitle={st("page.absences.subtitle")}
        title={st("page.absences.title")}
        icon={<ClipboardList className="h-5 w-5" />}
        accent="from-red-500 to-red-700"
      />

      {teacher && teacher.classIds.length === 0 && <NoClasses />}

      {isStaff && !(teacher && teacher.classIds.length === 0) && (
        <>
          {/* L'appel d'abord : c'est le geste quotidien. La saisie unitaire
              reste en dessous pour corriger un cas isolé. */}
          <AttendanceRoll
            classes={(classes as any[]) ?? []}
            students={(students as any[]) ?? []}
            todayIso={todayIso}
          />
          <AbsenceCreator
            students={(students as any[]) ?? []}
            classes={(classes as any[]) ?? []}
          />
        </>
      )}

      <ul className="card divide-y divide-slate-100">
        {absences.length === 0 ? (
          <li className="px-4 py-10 text-center text-sm text-slate-400">
            {st("page.absences.empty")}
          </li>
        ) : (
          absences.map((a: any) => (
            <li key={a.id} className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">
                  {a.students?.full_name ?? "—"}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {formatDate(a.date, getServerLocale())} · {a.reason ?? st("page.absences.noReason")}
                </p>
              </div>
              {a.justified ? (
                <span className="badge-green">
                  {st("page.absences.justified")}
                </span>
              ) : (
                <span className="badge-amber">
                  {st("page.absences.unjustified")}
                </span>
              )}
            </li>
          ))
        )}
      </ul>

      {isStaff && totalPages > 1 && (
        <nav className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link
              href={`/absences?page=${page - 1}`}
              scroll={false}
              className="btn-ghost px-4 py-2 text-sm"
            >
              ‹
            </Link>
          ) : (
            <span className="px-4 py-2 text-sm opacity-30">‹</span>
          )}
          <span className="text-xs font-medium text-slate-500">
            {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={`/absences?page=${page + 1}`}
              scroll={false}
              className="btn-ghost px-4 py-2 text-sm"
            >
              ›
            </Link>
          ) : (
            <span className="px-4 py-2 text-sm opacity-30">›</span>
          )}
        </nav>
      )}
    </div>
  );
}
