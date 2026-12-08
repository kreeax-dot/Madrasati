import { BookOpen } from "lucide-react";
import { TopBar } from "@/components/nav/TopBar";
import { st } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { getStaffScope } from "@/lib/teaching";
import { NoClasses } from "@/components/teacher/NoClasses";
import { NO_MATCH } from "@/lib/children";
import { formatDate } from "@/lib/utils";
import { HomeworkEditor } from "@/components/director/HomeworkEditor";
import { Realtime } from "@/components/Realtime";

export default async function HomeworkPage() {
  const { profile } = await requireRole(["director", "teacher", "parent", "student"]);
  const supabase = createClient();

  // Un enseignant ne voit que les classes de son école active qui lui sont
  // confiées. La RLS seule laisserait passer celles de ses autres écoles.
  const teacher = profile.role === "teacher" ? await getStaffScope() : null;
  const myClassIds = teacher?.classIds.length ? teacher.classIds : [NO_MATCH];
  const subjectsByClass = teacher
    ? Object.fromEntries(teacher.classIds.map((c) => [c, teacher.subjectsOf(c)]))
    : undefined;

  let classesQuery = supabase.from("classes").select("id, name").order("name");
  let homeworkQuery = supabase
    .from("homework")
    .select("id, class_id, subject, title, description, due_date")
    .order("due_date", { ascending: true });
  if (teacher) {
    classesQuery = classesQuery.in("id", myClassIds);
    homeworkQuery = homeworkQuery.in("class_id", myClassIds);
  }
  const [{ data: classesRaw }, { data: homeworkRaw }] = await Promise.all([
    classesQuery,
    homeworkQuery,
  ]);

  const classes = (classesRaw as any[]) ?? [];
  const classNameById = new Map<string, string>(
    classes.map((c: any) => [c.id, c.name]),
  );
  const homework = ((homeworkRaw as any[]) ?? []).map((h: any) => ({
    ...h,
    classes: h.class_id ? { name: classNameById.get(h.class_id) ?? "" } : null,
  }));

  if (teacher && teacher.classIds.length === 0) return <NoClasses />;

  if (profile.role === "director" || teacher) {
    return (
      <div className="space-y-5">
        <TopBar
          subtitle={st("page.homework.subtitle")}
          title={st("page.homework.title.director")}
          icon={<BookOpen className="h-5 w-5" />}
          accent="from-purple-500 to-purple-700"
        />
        <HomeworkEditor
          classes={classes}
          subjectsByClass={subjectsByClass}
          // Un enseignant ne gère que les devoirs de SA matière.
          homework={
            teacher
              ? homework.filter((h: any) => teacher.canWrite(h.class_id, h.subject))
              : homework
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Realtime tables={["homework"]} />
      <TopBar
        subtitle={st("page.homework.subtitle")}
        title={st("page.homework.title.user")}
        icon={<BookOpen className="h-5 w-5" />}
        accent="from-purple-500 to-purple-700"
      />
      {homework.length === 0 ? (
        <div className="card px-4 py-10 text-center text-sm text-slate-400">
          {st("homework.empty")}
        </div>
      ) : (
        <ul className="space-y-3">
          {homework.map((h: any) => {
            const due = new Date(h.due_date);
            const isPast = due < new Date(new Date().toDateString());
            return (
              <li key={h.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-brand-600">
                      {h.subject}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {h.title}
                    </p>
                    {h.description && (
                      <p className="mt-1 text-sm text-slate-600">{h.description}</p>
                    )}
                  </div>
                  <span className={isPast ? "badge-red" : "badge-blue"}>
                    {formatDate(h.due_date)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
