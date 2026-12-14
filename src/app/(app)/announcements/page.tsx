import { requireModule } from "@/lib/school";
import { Megaphone } from "lucide-react";
import { TopBar } from "@/components/nav/TopBar";
import { Realtime } from "@/components/Realtime";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { st, getServerLocale } from "@/lib/i18n/server";
import { formatDate } from "@/lib/utils";
import { AnnouncementComposer } from "@/components/announcements/AnnouncementComposer";
import { AnnouncementDeleteButton } from "@/components/announcements/AnnouncementDeleteButton";

export default async function AnnouncementsPage() {
  const { profile } = await requireRole(["director", "parent", "student"]);
  await requireModule("announcements");
  const supabase = createClient();
  const isDirector = profile.role === "director";

  // Defensive read: if migration_v12 hasn't been applied yet (PGRST205)
  // we render an empty list with a clear hint rather than crashing.
  let items: any[] = [];
  let schemaMissing = false;
  // `class_id` arrive avec la v22. Tant qu'elle n'est pas appliquée, la
  // colonne manque : on relit sans elle plutôt que d'afficher une liste vide.
  const read = (cols: string) =>
    supabase
      .from("announcements")
      .select(cols)
      .order("created_at", { ascending: false });
  let { data, error } = await read("id, title, body, created_at, created_by, class_id");
  if (error && ["42703", "PGRST204"].includes((error as any).code)) {
    ({ data, error } = await read("id, title, body, created_at, created_by"));
  }
  if (error) {
    schemaMissing = (error as any).code === "PGRST205";
    if (!schemaMissing) {
      console.error("[announcements] select failed:", error.message);
    }
  } else {
    items = data ?? [];
  }

  // Resolve author names in one batch query (no embedded FK join).
  const authorById = new Map<string, string>();
  const authorIds = Array.from(
    new Set(items.map((a) => a.created_by).filter(Boolean)),
  );
  if (authorIds.length > 0) {
    const { data: authors } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", authorIds);
    (authors ?? []).forEach((p: any) => authorById.set(p.id, p.full_name));
  }

  // Noms des classes : celles du directeur pour le formulaire, et celles
  // visées par les annonces affichées pour l'étiquette.
  const classIds = Array.from(
    new Set(items.map((a) => a.class_id).filter(Boolean)),
  ) as string[];
  const classesQuery = isDirector
    ? supabase.from("classes").select("id, name").order("name")
    : classIds.length > 0
      ? supabase.from("classes").select("id, name").in("id", classIds)
      : null;
  const { data: classRows } = classesQuery ? await classesQuery : { data: [] };
  const classes = ((classRows as any[]) ?? []).map((c) => ({
    id: c.id as string,
    name: c.name as string,
  }));
  const classNameById = new Map(classes.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-5">
      <Realtime tables={["announcements"]} />
      <TopBar
        subtitle={
          isDirector
            ? st("page.announcements.subtitle.director")
            : st("page.announcements.subtitle.user")
        }
        title={st("page.announcements.title")}
        icon={<Megaphone className="h-5 w-5" />}
        accent="from-fuchsia-500 to-fuchsia-700"
      />

      {isDirector && <AnnouncementComposer classes={classes} />}

      {schemaMissing && (
        <div className="card border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Migration manquante</p>
          <p className="mt-0.5 text-xs">
            Appliquez{" "}
            <code className="rounded bg-white/60 px-1 py-px text-[11px]">
              supabase/migration_v12.sql
            </code>{" "}
            dans Supabase pour activer les annonces.
          </p>
        </div>
      )}

      {!schemaMissing && items.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-4 py-10 text-slate-400">
          <Megaphone className="h-6 w-6" />
          <p className="text-sm">{st("page.announcements.empty")}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => {
            const className = a.class_id ? classNameById.get(a.class_id) : null;
            const author = a.created_by ? authorById.get(a.created_by) : null;
            return (
              <li key={a.id} className="card p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-trait bg-white text-encre">
                    <Megaphone className="h-[18px] w-[18px]" strokeWidth={1.6} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="min-w-0 text-[15px] font-semibold leading-snug text-texte">
                        {a.title}
                      </p>
                      <span className="shrink-0 text-[11px] text-texte-2">
                        {formatDate(a.created_at, getServerLocale())}
                      </span>
                    </div>
                    {/* À qui elle s'adresse : une classe, ou toute l'école. */}
                    <p className="mt-1">
                      <span className={a.class_id ? "badge-blue" : "badge-neutral"}>
                        {a.class_id
                          ? className ?? st("announcement.oneClass")
                          : st("announcement.wholeSchool")}
                      </span>
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {a.body}
                    </p>
                    {(author || isDirector) && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="min-w-0 truncate text-[11px] uppercase tracking-[0.08em] text-texte-2">
                          {author ? `— ${author}` : ""}
                        </p>
                        {isDirector && <AnnouncementDeleteButton id={a.id} />}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
