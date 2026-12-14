import { requireModule } from "@/lib/school";
import { CalendarRange } from "lucide-react";
import { TopBar } from "@/components/nav/TopBar";
import { st } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { getStaffScope } from "@/lib/teaching";
import { NoClasses } from "@/components/teacher/NoClasses";
import { childIdsOf } from "@/lib/children";
import { ScheduleEditor } from "@/components/director/ScheduleEditor";
import { ScheduleViewer } from "@/components/schedule/ScheduleViewer";
import { Realtime } from "@/components/Realtime";
import { ChildSwitcher } from "@/components/parent/ChildSwitcher";

export default async function SchedulePage({
  searchParams,
}: {
  searchParams?: { child?: string };
}) {
  const { profile } = await requireRole(["director", "teacher", "parent", "student"]);
  await requireModule("schedule");
  const supabase = createClient();

  // Une seule vague : les trois lectures partent ensemble.
  const [{ data: classes }, { data: schedules }, { data: examsRaw }] =
    await Promise.all([
      supabase.from("classes").select("id, name").order("name"),
      supabase
        .from("schedules")
        .select("id, class_id, day_of_week, start_time, end_time, subject, teacher, room")
        .order("day_of_week")
        .order("start_time"),
      // Les examens sont ce qui distingue une semaine d'une autre dans une
      // grille qui, elle, se répète.
      supabase.from("exams").select("id, class_id, subject, exam_date"),
    ]);

  const allExams = (examsRaw as any[]) ?? [];

  // Date de référence côté serveur : un composant client est aussi rendu
  // côté serveur, et deux « aujourd'hui » différents cassent l'hydratation.
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  if (profile.role === "director") {
    return (
      <div className="space-y-5">
        <Realtime tables={["schedules"]} />
        <TopBar
          subtitle={st("page.schedule.subtitle.director")}
          title={st("page.schedule.title.director")}
          icon={<CalendarRange className="h-5 w-5" />}
          accent="from-orange-500 to-orange-700"
        />
        <ScheduleEditor
          classes={(classes as any[]) ?? []}
          schedules={(schedules as any[]) ?? []}
          exams={allExams}
          todayIso={todayIso}
        />
      </div>
    );
  }

  // Enseignant : la grille d'une de ses classes à la fois. Superposer deux
  // classes dans la même grille donnerait deux cours à 8 h.
  if (profile.role === "teacher") {
    const scope = await getStaffScope();
    const mine = ((classes as any[]) ?? []).filter((c) =>
      scope?.classIds.includes(c.id),
    );
    const chosen =
      mine.find((c) => c.id === searchParams?.child) ?? mine[0] ?? null;
    return (
      <div className="space-y-5">
        <Realtime tables={["schedules"]} />
        <TopBar
          subtitle={st("teacher.myClasses")}
          title={st("page.schedule.title.user")}
          icon={<CalendarRange className="h-5 w-5" />}
          accent="from-orange-500 to-orange-700"
        />
        {!chosen && <NoClasses />}
        {mine.length > 1 && (
          <ChildSwitcher
            options={mine.map((c) => ({ id: c.id, name: c.name }))}
            selectedId={chosen?.id ?? null}
            basePath="/schedule"
          />
        )}
        {chosen && (
          <ScheduleViewer
            schedules={((schedules as any[]) ?? []).filter(
              (s) => s.class_id === chosen.id,
            )}
            todayIso={todayIso}
            exams={allExams.filter((e) => e.class_id === chosen.id)}
          />
        )}
      </div>
    );
  }

  // For parent/student: filter to their own class only.
  let visible = (schedules as any[]) ?? [];
  /**
   * Enfants d'un parent, pour le sélecteur.
   *
   * Partout ailleurs — paiements, absences — les lignes portent le nom de
   * l'enfant, donc tout afficher ensemble se lit très bien. Un emploi du
   * temps, non : superposer deux classes dans la même grille donne deux
   * cours à 8 h et plus personne ne sait de qui on parle. C'est le seul
   * écran qui a besoin qu'on choisisse un enfant.
   */
  let children: { id: string; full_name: string; class_id: string | null }[] = [];
  let selectedChildId: string | null = null;

  if (profile.role === "parent") {
    const ids = await childIdsOf(profile.id);
    const { data: kids } = ids.length
      ? await supabase
          .from("students")
          .select("id, full_name, class_id")
          .in("id", ids)
          .order("full_name")
      : { data: [] as any[] };
    children = (kids as any[]) ?? [];

    // Un seul enfant : aucun sélecteur, rien à choisir.
    const requested = searchParams?.child;
    const chosen =
      children.find((c) => c.id === requested) ?? children[0] ?? null;
    selectedChildId = chosen?.id ?? null;

    const classIds = new Set(
      (chosen?.class_id ? [chosen.class_id] : []).filter(Boolean),
    );
    visible = visible.filter((s) => classIds.has(s.class_id));
  } else if (profile.role === "student" && profile.student_id) {
    const { data: me } = await supabase
      .from("students")
      .select("class_id")
      .eq("id", profile.student_id)
      .maybeSingle();
    if (me?.class_id) visible = visible.filter((s) => s.class_id === me.class_id);
    else visible = [];
  }

  return (
    <div className="space-y-5">
      <Realtime tables={["schedules"]} />
      <TopBar
        subtitle={st("page.schedule.subtitle.user")}
        title={st("page.schedule.title.user")}
        icon={<CalendarRange className="h-5 w-5" />}
        accent="from-orange-500 to-orange-700"
      />
      {children.length > 1 && (
        <ChildSwitcher
          options={children.map((c) => ({ id: c.id, name: c.full_name }))}
          selectedId={selectedChildId}
          basePath="/schedule"
        />
      )}
      <ScheduleViewer
        schedules={visible}
        todayIso={todayIso}
        exams={allExams.filter((e) =>
          visible.some((s: any) => s.class_id === e.class_id),
        )}
      />
    </div>
  );
}
