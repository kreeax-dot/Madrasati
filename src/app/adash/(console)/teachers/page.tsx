import { requireSuperAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { st } from "@/lib/i18n/server";
import { TeacherSchools } from "@/components/teacher/TeacherSchools";
import { ActivityList } from "@/components/teacher/ActivityList";
import type { ActivityEntry } from "@/types/database";

export default async function ConsoleTeachersPage() {
  await requireSuperAdmin();
  const admin = createAdminClient();

  const [teachersRes, linksRes, schoolsRes, logRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email")
      .eq("role", "teacher")
      .order("full_name"),
    admin.from("teacher_schools").select("teacher_id, school_id"),
    admin.from("schools").select("id, name").order("name"),
    admin
      .from("activity_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  const schools = (schoolsRes.data as { id: string; name: string }[]) ?? [];
  const links = (linksRes.data as any[]) ?? [];
  const log = (logRes.data as ActivityEntry[]) ?? [];
  const teachers = (teachersRes.data as any[]) ?? [];
  const missing = linksRes.error?.message
    ?.toLowerCase()
    .includes("could not find the table");

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          {st("nav.teachers")}
        </h1>
        <p className="text-sm text-slate-500">{st("teacher.subtitle")}</p>
      </header>

      {missing ? (
        <div className="card border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {st("teacher.notInstalled")}
        </div>
      ) : teachers.length === 0 ? (
        <div className="card px-4 py-10 text-center text-sm text-slate-400">
          {st("teacher.empty")}
        </div>
      ) : (
        teachers.map((t) => {
          const mine = log.filter((e) => e.actor_id === t.id).slice(0, 30);
          return (
            <section key={t.id} className="card space-y-3 p-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{t.full_name}</p>
                <p className="text-xs text-slate-500">{t.email}</p>
              </div>
              <TeacherSchools
                teacherId={t.id}
                schools={schools}
                granted={schools.filter((s) =>
                  links.some((l) => l.teacher_id === t.id && l.school_id === s.id),
                )}
              />
              <details>
                <summary className="cursor-pointer text-sm font-medium text-brand-700">
                  {st("teacher.activity")} ({mine.length})
                </summary>
                <ActivityList entries={mine} />
              </details>
            </section>
          );
        })
      )}
    </div>
  );
}
