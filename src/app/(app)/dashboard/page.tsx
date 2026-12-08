import Link from "next/link";
import { Users, GraduationCap } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { getSessionProfile } from "@/lib/auth";
import { getCurrentSchool } from "@/lib/school";
import { childIdsOf, NO_MATCH } from "@/lib/children";
import { features, type FeatureKey } from "@/lib/features";
import { formatCurrency, formatDate, initials } from "@/lib/utils";
import { Realtime } from "@/components/Realtime";
import { MigrationBanner } from "@/components/director/MigrationBanner";
import {
  AlertsPanel,
  type DirectorAlerts,
} from "@/components/director/AlertsPanel";
import {
  ChildTodayCard,
  type ChildToday,
} from "@/components/parent/ChildTodayCard";
import { st } from "@/lib/i18n/server";
import { getStaffScope } from "@/lib/teaching";
import { NoClasses } from "@/components/teacher/NoClasses";

export default async function DashboardPage() {
  const { profile } = await getSessionProfile();
  const supabase = createClient();
  const school = await getCurrentSchool();

  // L'enseignant a son propre accueil : ni paiements, ni effectifs de
  // l'école, ni messagerie.
  if (profile.role === "teacher") {
    const flags = (school?.features ?? {}) as unknown as Record<string, boolean>;
    const scope = await getStaffScope();
    const classIds = scope?.classIds ?? [];
    const { data: classes } = classIds.length
      ? await supabase
          .from("classes")
          .select("id, name")
          .in("id", classIds)
          .order("name")
      : { data: [] as any[] };
    const teacherTiles = (
      ["absences", "grades", "homework", "exams", "schedule"] as FeatureKey[]
    ).filter((k) => flags[k] !== false);

    return (
      <div className="space-y-6">
        <section className="rounded-3xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 p-5 text-white shadow-tile">
          <p className="truncate text-[11px] font-medium uppercase tracking-wider text-white/70">
            {school?.name}
          </p>
          <h1 className="mt-0.5 truncate text-2xl font-bold tracking-tight">
            {profile.full_name}
          </h1>
        </section>

        {classIds.length === 0 ? (
          <NoClasses />
        ) : (
          <section>
            <h2 className="section-title mb-2">{st("teacher.myClasses")}</h2>
            <ul className="card divide-y divide-slate-100">
              {((classes as any[]) ?? []).map((c) => (
                <li key={c.id} className="flex justify-between gap-3 p-4 text-sm">
                  <span className="font-medium text-slate-900">{c.name}</span>
                  <span className="text-slate-500">
                    {scope!.subjectsOf(c.id).join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {teacherTiles.map((k) => (
            <FeatureTile key={k} feature={k} />
          ))}
        </div>
      </div>
    );
  }

  const isDirector = profile.role === "director";
  const isStudent = profile.role === "student";

  // Enfants du parent connecté, résolus une seule fois : le compteur et les
  // cartes du jour s'en servent tous les deux.
  const parentChildIds =
    profile.role === "parent" ? await childIdsOf(profile.id) : [];

  // For director counters: admin client if available, user client otherwise.
  let reader: any = supabase;
  if (isDirector && profile.school_id && hasServiceRoleKey()) {
    try {
      reader = createAdminClient();
    } catch {
      reader = supabase;
    }
  }

  // Counters (role-aware students count).
  const studentsQ = isDirector
    ? (profile.school_id
        ? reader.from("students").select("id", { count: "exact", head: true }).eq("school_id", profile.school_id)
        : reader.from("students").select("id", { count: "exact", head: true }))
    : isStudent && profile.student_id
      ? supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("id", profile.student_id)
      : supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .in("id", parentChildIds.length ? parentChildIds : [NO_MATCH]);

  const paymentsQ = isDirector && profile.school_id
    ? reader.from("payments").select("id", { count: "exact", head: true }).eq("school_id", profile.school_id).neq("status", "paid")
    : supabase.from("payments").select("id", { count: "exact", head: true }).neq("status", "paid");

  const [
    { count: studentsCount },
    { count: pendingPayments },
    { count: unread },
    { data: nextHomework },
    { data: recentPayments },
  ] = await Promise.all([
    studentsQ,
    paymentsQ,
    // Unread must be scoped to ME as recipient. Without it a director (whose
    // RLS lets them read the whole school's messages) counted every unread
    // row in the school, including the ones they sent themselves.
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", profile.id)
      .is("read_at", null),
    supabase
      .from("homework")
      .select("id, subject, title, due_date, class_id")
      .gte("due_date", new Date().toISOString().slice(0, 10))
      .order("due_date")
      .limit(2),
    supabase
      .from("payments")
      .select("id, amount, status, due_date, description, student_id")
      .order("created_at", { ascending: false })
      .limit(3),
  ]);

  // Resolve class names + student names separately to avoid embedded-join
  // FK ambiguity (the previous syntax silently returned nulls on some
  // schema variants).
  const hwList = ((nextHomework as any[]) ?? []) as any[];
  const payList = ((recentPayments as any[]) ?? []) as any[];
  const classIds = Array.from(
    new Set(hwList.map((h) => h.class_id).filter(Boolean)),
  );
  const studentIds = Array.from(
    new Set(payList.map((p) => p.student_id).filter(Boolean)),
  );
  const [classNamesRes, studentNamesRes] = await Promise.all([
    classIds.length > 0
      ? supabase.from("classes").select("id, name").in("id", classIds)
      : Promise.resolve({ data: [] as any[] }),
    studentIds.length > 0
      ? supabase
          .from("students")
          .select("id, full_name")
          .in("id", studentIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);
  const classNameById = new Map<string, string>(
    ((classNamesRes as any).data ?? []).map((c: any) => [c.id, c.name]),
  );
  const studentNameById = new Map<string, string>(
    ((studentNamesRes as any).data ?? []).map((s: any) => [s.id, s.full_name]),
  );
  hwList.forEach((h) => {
    h.classes = h.class_id ? { name: classNameById.get(h.class_id) ?? "" } : null;
  });
  payList.forEach((p) => {
    p.students = p.student_id
      ? { full_name: studentNameById.get(p.student_id) ?? "—" }
      : null;
  });

  const enabled = (school?.features ?? {
    payments: true,
    messages: true,
    absences: true,
    schedule: true,
    parentAccounts: true,
    secondParent: false,
  }) as unknown as Record<string, boolean>;

  const directorTiles: FeatureKey[] = [
    "schedule",
    "homework",
    "grades",
    "exams",
    "remedials",
    "announcements",
    "photos",
    "absences",
    "payments",
    "canteen",
    "messages",
    "teachers",
  ];
  const userTiles: FeatureKey[] = [
    "schedule",
    "homework",
    "grades",
    "exams",
    "remedials",
    "announcements",
    "photos",
    "canteen",
    "absences",
    "payments",
    "messages",
  ];
  const alwaysOn = new Set<FeatureKey>([
    "homework",
    "canteen",
    "exams",
    "remedials",
    "photos",
    "announcements",
    "teachers",
  ]);
  const tiles = (isDirector ? directorTiles : userTiles).filter(
    (k) => enabled[k] !== false || alwaysOn.has(k),
  );

  // ── ALERTES DIRECTEUR ───────────────────────────────────────────────
  // Trois signaux calculés sur des données qu'on a déjà. On les calcule
  // seulement pour le directeur, et chaque requête est tolérante : une
  // alerte indisponible ne doit jamais casser le dashboard.
  let alerts: DirectorAlerts | null = null;
  if (isDirector && profile.school_id) {
    const today = new Date().toISOString().slice(0, 10);
    const since = new Date(Date.now() - 30 * 24 * 3600 * 1000)
      .toISOString()
      .slice(0, 10);

    const [overdueRes, absRes, noParentRes] = await Promise.allSettled([
      reader
        .from("payments")
        .select("amount")
        .eq("school_id", profile.school_id)
        .neq("status", "paid")
        .lt("due_date", today),
      reader
        .from("absences")
        .select("student_id")
        .eq("school_id", profile.school_id)
        .gte("date", since),
      reader
        .from("students")
        .select("id", { count: "exact", head: true })
        .eq("school_id", profile.school_id)
        .is("parent_id", null),
    ]);

    const overdueRows =
      overdueRes.status === "fulfilled"
        ? ((overdueRes.value as any).data as any[]) ?? []
        : [];

    // 3 absences ou plus sur 30 jours : le seuil où un directeur décroche
    // son téléphone.
    let repeated = 0;
    if (absRes.status === "fulfilled") {
      const byStudent = new Map<string, number>();
      (((absRes.value as any).data as any[]) ?? []).forEach((a) => {
        if (!a.student_id) return;
        byStudent.set(a.student_id, (byStudent.get(a.student_id) ?? 0) + 1);
      });
      byStudent.forEach((n) => {
        if (n >= 3) repeated++;
      });
    }

    alerts = {
      overdueCount: overdueRows.length,
      overdueTotal: overdueRows.reduce((sum, p) => sum + Number(p.amount), 0),
      repeatedAbsences: repeated,
      familiesWithoutAccount:
        noParentRes.status === "fulfilled"
          ? ((noParentRes.value as any).count ?? 0)
          : 0,
    };
  }

  // ── « AUJOURD'HUI » POUR LES PARENTS ────────────────────────────────
  // Une carte par enfant : présence du jour, menu de cantine, prochain
  // devoir. C'est le carnet de liaison numérique — la raison d'ouvrir
  // l'app tous les jours, et ce qu'aucun concurrent algérien ne propose.
  let children: ChildToday[] = [];
  if (profile.role === "parent") {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const dow = today.getUTCDay(); // 0 = dimanche, cohérent avec day_of_week

    const { data: kids } = parentChildIds.length
      ? await supabase
          .from("students")
          .select("id, full_name, class_id, avatar_url")
          .in("id", parentChildIds)
          .order("full_name")
      : { data: [] as any[] };

    const kidList = ((kids as any[]) ?? []).slice(0, 6);
    if (kidList.length > 0) {
      const kidIds = kidList.map((k) => k.id);
      const classIds = Array.from(
        new Set(kidList.map((k) => k.class_id).filter(Boolean)),
      );

      const [clsRes, absRes, hwRes, menuRes] = await Promise.allSettled([
        classIds.length
          ? supabase.from("classes").select("id, name").in("id", classIds)
          : Promise.resolve({ data: [] as any[] }),
        supabase
          .from("absences")
          .select("student_id, justified, reason")
          .in("student_id", kidIds)
          .eq("date", todayStr),
        classIds.length
          ? supabase
              .from("homework")
              .select("class_id, subject, title, due_date")
              .in("class_id", classIds)
              .gte("due_date", todayStr)
              .order("due_date")
          : Promise.resolve({ data: [] as any[] }),
        supabase
          .from("canteen_menus")
          .select("starter, main, dessert, day_of_week")
          .eq("day_of_week", dow)
          .order("week_start", { ascending: false })
          .limit(1),
      ]);

      const pick = (r: PromiseSettledResult<any>): any[] =>
        r.status === "fulfilled" ? ((r.value as any).data ?? []) : [];

      const classNameById = new Map<string, string>(
        pick(clsRes).map((c: any) => [c.id, c.name]),
      );
      const absByStudent = new Map<string, any>(
        pick(absRes).map((a: any) => [a.student_id, a]),
      );
      const hwByClass = new Map<string, any>();
      pick(hwRes).forEach((h: any) => {
        if (!hwByClass.has(h.class_id)) hwByClass.set(h.class_id, h);
      });
      const menuRow = pick(menuRes)[0];
      const canteenText = menuRow
        ? [menuRow.starter, menuRow.main, menuRow.dessert]
            .filter(Boolean)
            .join(" · ") || null
        : null;

      children = kidList.map((k: any) => {
        const abs = absByStudent.get(k.id);
        const hw = k.class_id ? hwByClass.get(k.class_id) : null;
        return {
          id: k.id,
          fullName: k.full_name,
          className: k.class_id
            ? classNameById.get(k.class_id) ?? null
            : null,
          avatarUrl: k.avatar_url ?? null,
          absentToday: abs
            ? { justified: !!abs.justified, reason: abs.reason ?? null }
            : null,
          canteen: canteenText,
          nextHomework: hw
            ? { subject: hw.subject, title: hw.title, dueDate: hw.due_date }
            : null,
        };
      });
    }
  }

  // Fetch student avatar for student dashboard.
  let studentAvatar: { url: string | null; name: string } | null = null;
  if (isStudent && profile.student_id) {
    const { data: me } = await supabase
      .from("students")
      .select("avatar_url, full_name")
      .eq("id", profile.student_id)
      .maybeSingle();
    if (me) {
      studentAvatar = {
        url: (me as any).avatar_url ?? null,
        name: (me as any).full_name ?? profile.full_name,
      };
    }
  }

  return (
    <div className="space-y-6">
      <Realtime tables={["payments", "messages", "homework", "absences", "schedules", "canteen_menus", "exams", "remedials", "photos"]} />

      {isDirector && <MigrationBanner />}

      {/* Hero "Hello" card — full-width gradient block inspired by the
          design mockups (Hello Anastasia / soft search bar). */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 p-5 text-white shadow-tile animate-slide-up">
        {/* Decorative blobs */}
        <span
          className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute -bottom-6 -right-3 h-20 w-20 rounded-full bg-white/10"
          aria-hidden
        />

        <div className="relative flex items-center gap-3">
          {studentAvatar && (
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl ring-2 ring-white/40 shadow-soft">
              {studentAvatar.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={studentAvatar.url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-white/20 text-base font-bold text-white">
                  {initials(studentAvatar.name)}
                </div>
              )}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-white/70 truncate">
              {school?.name ?? st("dashboard.greeting")}
            </p>
            <h1 className="mt-0.5 text-2xl font-bold leading-tight tracking-tight truncate">
              {(studentAvatar?.name ?? profile.full_name).split(" ")[0]}
            </h1>
          </div>
        </div>

        <div className="relative mt-4 grid grid-cols-3 gap-3">
          <Stat
            icon={<Users className="h-3.5 w-3.5 text-white/70" />}
            label={
              isDirector
                ? st("dashboard.stat.students")
                : isStudent
                  ? st("dashboard.stat.profile")
                  : st("dashboard.stat.children")
            }
            value={studentsCount ?? 0}
          />
          <Stat
            icon={<GraduationCap className="h-3.5 w-3.5 text-white/70" />}
            label={st("dashboard.stat.unpaid")}
            value={pendingPayments ?? 0}
          />
          <Stat
            icon={<GraduationCap className="h-3.5 w-3.5 text-white/70" />}
            label={st("dashboard.stat.messages")}
            value={unread ?? 0}
          />
        </div>
      </section>

      {alerts && <AlertsPanel alerts={alerts} />}

      {children.length > 0 && (
        <section className="animate-slide-up">
          <h2 className="section-title mb-2">{st("today.title")}</h2>
          <div className="space-y-3">
            {children.map((c) => (
              <ChildTodayCard key={c.id} child={c} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {st("dashboard.quickAccess")}
          </h2>
          <span className="text-xs font-medium text-slate-400">
            {tiles.length} {st("dashboard.modules")}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {tiles.map((k) => (
            <FeatureTile key={k} feature={k} />
          ))}
        </div>
      </section>

      {!isDirector && hwList.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">{st("dashboard.nextHomework")}</h2>
            <Link href="/homework" className="text-xs font-medium text-brand-600">
              {st("dashboard.seeAll")}
            </Link>
          </div>
          <ul className="space-y-2">
            {hwList.map((h: any) => (
              <li key={h.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-purple-600">
                      {h.subject}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-medium text-slate-900">
                      {h.title}
                    </p>
                  </div>
                  <span className="badge-blue shrink-0">{formatDate(h.due_date)}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {payList.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">Derniers paiements</h2>
            <Link href="/payments" className="text-xs font-medium text-brand-600">
              Voir tout
            </Link>
          </div>
          <div className="card divide-y divide-slate-100">
            {payList.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {p.description}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {p.students?.full_name ?? "—"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-900">
                    {formatCurrency(Number(p.amount))}
                  </p>
                  <StatusBadge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl bg-white/15 px-3 py-3 backdrop-blur-sm ring-1 ring-white/10">
      <p className="text-2xl font-bold leading-none">{value}</p>
      <p className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-white/80">
        {icon}
        {label}
      </p>
    </div>
  );
}

function FeatureTile({ feature }: { feature: FeatureKey }) {
  const f = features[feature];
  const Icon = f.icon;
  const label = st(f.labelKey);
  return (
    <Link
      href={f.href}
      className={`relative flex aspect-square flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-br ${f.gradient} p-3 text-white shadow-tile transition active:scale-[0.97]`}
    >
      {/* Decorative blobs — sticker-style backdrop. */}
      <span
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/15"
        aria-hidden
      />
      <span
        className="pointer-events-none absolute -bottom-6 -left-4 h-16 w-16 rounded-full bg-black/10"
        aria-hidden
      />

      {/* Big centered icon — main visual anchor of the tile. */}
      <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white/25 backdrop-blur-sm shadow-soft">
        <Icon className="h-8 w-8" strokeWidth={2} />
      </div>

      {/* Label below */}
      <p className="relative text-center text-sm font-bold leading-tight">
        {label}
      </p>
    </Link>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "paid")
    return (
      <span className="badge-green">{st("page.payments.status.paid")}</span>
    );
  if (status === "overdue")
    return (
      <span className="badge-red">{st("page.payments.status.overdue")}</span>
    );
  return (
    <span className="badge-amber">{st("page.payments.status.pending")}</span>
  );
}
