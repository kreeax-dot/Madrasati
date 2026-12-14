import { requireModule } from "@/lib/school";
import { Images } from "lucide-react";
import { TopBar } from "@/components/nav/TopBar";
import { st } from "@/lib/i18n/server";
import { Realtime } from "@/components/Realtime";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { PhotoUploader } from "@/components/director/PhotoUploader";
import { PhotosGallery } from "@/components/PhotosGallery";

export default async function PhotosPage() {
  const { profile } = await requireRole(["director", "parent", "student"]);
  await requireModule("photos");
  const supabase = createClient();
  const isDirector = profile.role === "director";

  // Les noms de classe et d'élève sont résolus à part, jamais par jointure
  // embarquée (voir CLAUDE.md). La RLS borne chaque liste à ce que la
  // personne a le droit de voir : un parent ne reçoit que les photos de la
  // classe de son enfant et celles de son enfant (migration v23).
  const [{ data: classes }, { data: students }, { data: photos }] = await Promise.all([
    supabase.from("classes").select("id, name").order("name"),
    supabase.from("students").select("id, full_name").order("full_name"),
    supabase
      .from("photos")
      .select("id, url, caption, class_id, student_id, created_at")
      .order("created_at", { ascending: false }),
  ]);

  const classNameById = new Map<string, string>(
    ((classes as any[]) ?? []).map((c) => [c.id, c.name]),
  );
  const studentNameById = new Map<string, string>(
    ((students as any[]) ?? []).map((s) => [s.id, s.full_name]),
  );
  const all = ((photos as any[]) ?? []).map((p) => ({
    ...p,
    classes: p.class_id ? { name: classNameById.get(p.class_id) ?? "" } : null,
    students: p.student_id
      ? { full_name: studentNameById.get(p.student_id) ?? "" }
      : null,
  }));
  const classPhotos = all.filter((p) => p.class_id);
  const individualPhotos = all.filter((p) => p.student_id);

  return (
    <div className="space-y-5">
      <Realtime tables={["photos"]} />
      <TopBar
        subtitle={st("page.photos.subtitle")}
        title={st("page.photos.title")}
        icon={<Images className="h-5 w-5" />}
        accent="from-cyan-500 to-cyan-700"
      />

      {isDirector && (
        <PhotoUploader
          classes={(classes as any[]) ?? []}
          students={(students as any[]) ?? []}
        />
      )}

      <PhotosGallery
        classPhotos={classPhotos}
        individualPhotos={individualPhotos}
        canDelete={isDirector}
      />
    </div>
  );
}
