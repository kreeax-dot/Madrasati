import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth";
import { StudentsConsole } from "@/components/adash/StudentsConsole";

/** Plafond de chargement : au-delà, la console avertit plutôt que de
 *  tronquer en silence. */
const MAX_ROWS = 1000;

export default async function ConsoleStudentsPage() {
  await requireSuperAdmin();
  const admin = createAdminClient();

  const [schoolsRes, studentsRes] = await Promise.all([
    admin.from("schools").select("id, name").order("name"),
    admin
      .from("students")
      .select("id, school_id, full_name, class_name, date_of_birth", {
        count: "exact",
      })
      .order("full_name")
      .limit(MAX_ROWS),
  ]);

  const schools = (schoolsRes.data ?? []) as { id: string; name: string }[];
  const students = (studentsRes.data ?? []) as any[];

  return (
    <StudentsConsole
      schools={schools}
      students={students.map((s) => ({
        id: s.id,
        school_id: s.school_id,
        full_name: s.full_name,
        class_name: s.class_name ?? null,
        date_of_birth: s.date_of_birth ?? null,
      }))}
      totalCount={studentsRes.count ?? students.length}
      maxRows={MAX_ROWS}
    />
  );
}
