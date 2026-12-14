import { requireModule } from "@/lib/school";
import { GraduationCap, BookOpenCheck } from "lucide-react";
import { st } from "@/lib/i18n/server";
import { TopBar } from "@/components/nav/TopBar";
import { Realtime } from "@/components/Realtime";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { getStaffScope } from "@/lib/teaching";
import { NoClasses } from "@/components/teacher/NoClasses";
import { childIdsOf, NO_MATCH } from "@/lib/children";
import { ExamEditor } from "@/components/director/ExamEditor";
import { ExamPlanner } from "@/components/exams/ExamPlanner";

export default async function ExamsPage() {
  const { profile } = await requireRole(["director", "teacher", "parent", "student"]);
  await requireModule("exams");
  const supabase = createClient();

  // Un enseignant ne voit que les classes de son école active qui lui sont
  // confiées. La RLS seule laisserait passer celles de ses autres écoles.
  const teacher = profile.role === "teacher" ? await getStaffScope() : null;
  const myClassIds = teacher?.classIds.length ? teacher.classIds : [NO_MATCH];
  const subjectsByClass = teacher
    ? Object.fromEntries(teacher.classIds.map((c) => [c, teacher.subjectsOf(c)]))
    : undefined;

  let classesQuery = supabase.from("classes").select("id, name").order("name");
  let examsQuery = supabase
    .from("exams")
    .select("id, class_id, subject, exam_date, description")
    .order("exam_date", { ascending: true });
  if (teacher) {
    classesQuery = classesQuery.in("id", myClassIds);
    examsQuery = examsQuery.in("class_id", myClassIds);
  }
  const [{ data: classesRaw }, { data: examsRaw }] = await Promise.all([
    classesQuery,
    examsQuery,
  ]);

  // Date de référence du planning, calculée ici et passée aux composants
  // clients : eux la liraient différemment à l'hydratation.
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const classes = (classesRaw as any[]) ?? [];
  const examsList = (examsRaw as any[]) ?? [];
  const classNameById = new Map<string, string>(
    classes.map((c: any) => [c.id, c.name]),
  );
  const exams = examsList.map((e: any) => ({
    ...e,
    classes: e.class_id ? { name: classNameById.get(e.class_id) ?? "" } : null,
  }));

  if (teacher && teacher.classIds.length === 0) return <NoClasses />;

  if (profile.role === "director" || teacher) {
    return (
      <div className="space-y-5">
        <Realtime tables={["exams"]} />
        <TopBar
          subtitle={st("page.exams.subtitle.director")}
          title={st("page.exams.title")}
          icon={<BookOpenCheck className="h-5 w-5" />}
          accent="from-rose-500 to-rose-700"
        />
        <ExamEditor
          classes={classes}
          subjectsByClass={subjectsByClass}
          exams={
            teacher
              ? exams.filter((e: any) => teacher.canWrite(e.class_id, e.subject))
              : exams
          }
          todayIso={todayIso}
        />
      </div>
    );
  }

  // Filter for parent/student to their class only.
  let visible = exams;
  if (profile.role === "parent") {
    const ids = await childIdsOf(profile.id);
    const { data: kids } = ids.length
      ? await supabase.from("students").select("class_id").in("id", ids)
      : { data: [] as any[] };
    const classIds = new Set((kids ?? []).map((k: any) => k.class_id).filter(Boolean));
    visible = visible.filter((s: any) => classIds.has(s.class_id));
  } else if (profile.role === "student" && profile.student_id) {
    const { data: me } = await supabase
      .from("students")
      .select("class_id")
      .eq("id", profile.student_id)
      .maybeSingle();
    visible = me?.class_id ? visible.filter((s: any) => s.class_id === me.class_id) : [];
  }

  // Pas de filtre sur la date : le planning navigue de semaine en semaine,
  // y compris vers le passé — « j'ai eu quoi la semaine dernière ? » est une
  // question légitime, et masquer les examens passés rendrait la navigation
  // arrière vide sans raison apparente.
  return (
    <div className="space-y-5">
      <Realtime tables={["exams"]} />
      <TopBar
        subtitle={st("page.exams.subtitle.user")}
        title={st("page.exams.title")}
        icon={<BookOpenCheck className="h-5 w-5" />}
        accent="from-rose-500 to-rose-700"
      />
      {visible.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-4 py-10 text-slate-400">
          <GraduationCap className="h-6 w-6" />
          <p className="text-sm">{st("page.exams.empty")}</p>
        </div>
      ) : (
        <ExamPlanner
          todayIso={todayIso}
          exams={visible.map((e: any) => ({
            id: e.id,
            subject: e.subject,
            exam_date: e.exam_date,
            description: e.description ?? null,
            className: e.classes?.name ?? null,
          }))}
        />
      )}
    </div>
  );
}
