import Link from "next/link";
import { UserPlus, Users } from "lucide-react";
import { TopBar } from "@/components/nav/TopBar";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { childIdsOf, NO_MATCH } from "@/lib/children";
import { st } from "@/lib/i18n/server";
import { StudentsExplorer } from "@/components/director/StudentsExplorer";
import { AddChildCard } from "@/components/parent/AddChildCard";

export default async function StudentsPage() {
  const { profile } = await requireRole(["director", "parent"]);

  const isDirector = profile.role === "director";

  // Director path uses the admin client so any RLS / current_school_id drift
  // can never hide students from the legitimate owner. We re-apply the
  // school_id filter ourselves — role + school check is done by requireRole
  // and the layout's NotProvisioned guard.
  const supabase = createClient();
  let reader: any = supabase;
  if (isDirector && profile.school_id && hasServiceRoleKey()) {
    try {
      reader = createAdminClient();
    } catch {
      reader = supabase;
    }
  }

  let studentsQuery = reader
    .from("students")
    .select("id, full_name, class_id, avatar_url, school_id")
    .order("full_name");

  if (isDirector && profile.school_id) {
    studentsQuery = studentsQuery.eq("school_id", profile.school_id);
  } else if (profile.role === "parent") {
    // Par la table de liaison : un second parent n'apparaît pas dans
    // `students.parent_id` et ne verrait aucun enfant.
    const ids = await childIdsOf(profile.id);
    studentsQuery = studentsQuery.in("id", ids.length ? ids : [NO_MATCH]);
  }

  const [studentsRes, classesRes] = await Promise.all([
    studentsQuery,
    profile.school_id
      ? reader
          .from("classes")
          .select("id, name")
          .eq("school_id", profile.school_id)
          .order("name")
      : reader.from("classes").select("id, name").order("name"),
  ]);

  const studentsRaw = (studentsRes.data as any[]) ?? [];
  const classes = (classesRes.data as any[]) ?? [];

  const classById = new Map<string, { id: string; name: string }>(
    classes.map((c: any) => [c.id, c]),
  );

  const students = studentsRaw.map((s) => ({
    id: s.id,
    full_name: s.full_name,
    class_id: s.class_id,
    avatar_url: s.avatar_url ?? null,
    classes: s.class_id ? classById.get(s.class_id) ?? null : null,
  }));

  return (
    <div className="space-y-5">
      <TopBar
        subtitle={
          isDirector
            ? `${students.length} ${st("page.students.subtitle.count")}`
            : st("page.students.subtitle.list")
        }
        title={st("page.students.title")}
        icon={<Users className="h-5 w-5" />}
        accent="from-emerald-500 to-emerald-700"
      />

      {isDirector && (
        <Link href="/students/new" className="btn-primary w-full">
          <UserPlus className="h-4 w-4" />
          {st("page.students.addCta")}
        </Link>
      )}

      {profile.role === "parent" && <AddChildCard />}

      <StudentsExplorer
        students={students}
        classes={classes}
        isDirector={isDirector}
      />
    </div>
  );
}
