import { requireModule } from "@/lib/school";
import { GraduationCap } from "lucide-react";
import { st } from "@/lib/i18n/server";
import { TopBar } from "@/components/nav/TopBar";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { getStaffScope } from "@/lib/teaching";
import { NoClasses } from "@/components/teacher/NoClasses";
import { childIdsOf, NO_MATCH } from "@/lib/children";
import { currentTerm, type Grade } from "@/lib/grades";
import { GradeEntry } from "@/components/grades/GradeEntry";
import { GradeReport } from "@/components/grades/GradeReport";
import { TermTabs } from "@/components/grades/TermTabs";
import { ChildSwitcher } from "@/components/parent/ChildSwitcher";

export default async function GradesPage({
  searchParams,
}: {
  searchParams?: { term?: string; child?: string };
}) {
  const { profile } = await requireRole(["director", "teacher", "parent", "student"]);
  await requireModule("grades");
  const supabase = createClient();

  const term = [1, 2, 3].includes(Number(searchParams?.term))
    ? Number(searchParams?.term)
    : currentTerm();

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  // `grades` arrive avec la migration v20 : tant qu'elle n'est pas appliquée
  // la page affiche un écran vide plutôt qu'une erreur.
  const { data: gradesRaw, error: gradesErr } = await supabase
    .from("grades")
    .select("id, student_id, subject, term, score, coefficient, kind, graded_on")
    .eq("term", term);
  const schemaMissing = Boolean(
    gradesErr?.message?.toLowerCase().includes("could not find the table"),
  );
  const grades = (gradesRaw as Grade[] | null) ?? [];

  const header = (
    <>
      <TopBar
        subtitle={st("page.grades.subtitle")}
        title={st("page.grades.title")}
        icon={<GraduationCap className="h-5 w-5" />}
        accent="from-indigo-500 to-indigo-700"
      />
      <TermTabs term={term} basePath="/grades" extra={searchParams?.child} />
    </>
  );

  if (schemaMissing) {
    return (
      <div className="space-y-5">
        {header}
        <div className="card border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Module non installé</p>
          <p className="mt-0.5">
            Appliquez <code>supabase/migration_v20.sql</code> dans Supabase →
            SQL Editor pour activer les notes.
          </p>
        </div>
      </div>
    );
  }

  // ── Enseignant : ses classes, ses matières ────────────────────────────────
  if (profile.role === "teacher") {
    const scope = await getStaffScope();
    if (!scope || scope.classIds.length === 0) return <NoClasses />;
    const [{ data: classes }, { data: students }] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name")
        .in("id", scope.classIds.length ? scope.classIds : [NO_MATCH])
        .order("name"),
      supabase
        .from("students")
        .select("id, full_name, class_id")
        .in("class_id", scope.classIds)
        .order("full_name"),
    ]);
    const classOf = new Map<string, string>(
      ((students as any[]) ?? []).map((s) => [s.id, s.class_id]),
    );
    return (
      <div className="space-y-5">
        {header}
        <GradeEntry
          classes={(classes as any[]) ?? []}
          students={(students as any[]) ?? []}
          grades={grades.filter((g) => {
            const cls = classOf.get(g.student_id);
            return Boolean(cls) && scope.canWrite(cls!, g.subject);
          })}
          subjects={scope.allSubjects}
          subjectsByClass={Object.fromEntries(
            scope.classIds.map((c) => [c, scope.subjectsOf(c)]),
          )}
          term={term}
          todayIso={todayIso}
        />
      </div>
    );
  }

  // ── Directeur : saisie par classe ─────────────────────────────────────────
  if (profile.role === "director") {
    const [{ data: classes }, { data: students }, { data: schedules }] =
      await Promise.all([
        supabase.from("classes").select("id, name").order("name"),
        supabase.from("students").select("id, full_name, class_id").order("full_name"),
        supabase.from("schedules").select("subject"),
      ]);

    // Les matières proposées viennent de l'emploi du temps : ce sont celles
    // que l'école enseigne réellement, pas une liste générique.
    const subjects = Array.from(
      new Set(((schedules as any[]) ?? []).map((s) => s.subject as string)),
    ).sort();

    return (
      <div className="space-y-5">
        {header}
        <GradeEntry
          classes={(classes as any[]) ?? []}
          students={(students as any[]) ?? []}
          grades={grades}
          subjects={subjects}
          term={term}
          todayIso={todayIso}
        />
      </div>
    );
  }

  // ── Élève : son relevé ────────────────────────────────────────────────────
  if (profile.role === "student") {
    const mine = grades.filter((g) => g.student_id === profile.student_id);
    return (
      <div className="space-y-5">
        {header}
        <GradeReport grades={mine} />
      </div>
    );
  }

  // ── Parent : un enfant à la fois, le relevé n'a de sens que par élève ─────
  const ids = await childIdsOf(profile.id);
  const { data: kids } = ids.length
    ? await supabase
        .from("students")
        .select("id, full_name")
        .in("id", ids)
        .order("full_name")
    : { data: [] as any[] };
  const children = (kids as any[]) ?? [];
  const selected =
    children.find((c) => c.id === searchParams?.child) ?? children[0] ?? null;

  return (
    <div className="space-y-5">
      {header}
      {children.length > 1 && (
        <ChildSwitcher
          options={children.map((c) => ({ id: c.id, name: c.full_name }))}
          selectedId={selected?.id ?? null}
          basePath={`/grades?term=${term}&`.replace(/&$/, "")}
        />
      )}
      <GradeReport
        grades={selected ? grades.filter((g) => g.student_id === selected.id) : []}
      />
    </div>
  );
}
