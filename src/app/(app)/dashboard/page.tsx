import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { getSessionProfile } from "@/lib/auth";
import { getCurrentSchool } from "@/lib/school";
import { childIdsOf, familyClassIds, NO_MATCH } from "@/lib/children";
import type { FeatureKey } from "@/lib/features";
import { formatCurrency, formatDate } from "@/lib/utils";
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
import { st, getServerLocale } from "@/lib/i18n/server";
import { algiersNow, weekKeyOf } from "@/lib/week";
import { subjectColor } from "@/lib/subject-color";
import { TodayTimeline } from "@/components/schedule/TodayTimeline";
import { Greeting, ModulesGrid, SchoolFollow, Stat } from "@/components/dashboard/parts";
import { getStaffScope } from "@/lib/teaching";
import { NoClasses } from "@/components/teacher/NoClasses";
import { HomePrompts } from "@/components/install/HomePrompts";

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
        <Greeting name={profile.full_name} />

        <HomePrompts />

        {classIds.length === 0 ? (
          <NoClasses />
        ) : (
          <section>
            <h2 className="section-heading mb-2">{st("teacher.myClasses")}</h2>
            <ul className="card divide-y divide-trait">
              {((classes as any[]) ?? []).map((c) => (
                <li key={c.id} className="flex justify-between gap-3 px-4 py-3 text-sm">
                  <span className="font-semibold text-texte">{c.name}</span>
                  <span className="truncate text-texte-2">
                    {scope!.subjectsOf(c.id).join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <ModulesGrid tiles={teacherTiles} />

        <SchoolFollow />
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

  const now = algiersNow();

  // Devoirs : seulement ceux de la classe de la famille (voir children.ts).
  const familyClasses = isDirector ? null : await familyClassIds(profile as any, parentChildIds);

  const [
    { count: studentsCount },
    { count: pendingPayments },
    { count: unread },
    { data: nextHomework },
    { data: recentPayments },
    { count: upcomingHomework },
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
    (() => {
      let q = supabase
        .from("homework")
        .select("id, subject, title, due_date, class_id")
        .gte("due_date", now.iso)
        .order("due_date")
        .limit(2);
      if (familyClasses) q = q.in("class_id", familyClasses);
      return q;
    })(),
    supabase
      .from("payments")
      .select("id, amount, status, due_date, description, student_id")
      .order("created_at", { ascending: false })
      .limit(3),
    // Devoirs à venir : le premier chiffre de l'accueil d'un élève. La RLS
    // le borne déjà à sa classe ; le directeur ne l'affiche pas.
    isDirector
      ? Promise.resolve({ count: 0 } as any)
      : supabase
          .from("homework")
          .select("id", { count: "exact", head: true })
          .in("class_id", familyClasses ?? [NO_MATCH])
          .gte("due_date", now.iso),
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
  // Tous les modules se règlent par école (préréglage crèche, v46) : seul
  // l'écran des enseignants n'en dépend pas.
  const alwaysOn = new Set<FeatureKey>(["teachers"]);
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
      // École de démonstration (features.demo) : ses familles n'ont pas de
      // compte parent par construction (on n'en fabrique jamais), l'alerte
      // n'y a pas de sens et polluerait les vidéos.
      familiesWithoutAccount:
        enabled.demo === true
          ? 0
          : noParentRes.status === "fulfilled"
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
          // CETTE semaine : trier par semaine décroissante affichait le menu
          // de la semaine prochaine dès qu'il était saisi à l'avance.
          .eq("week_start", weekKeyOf(new Date(`${todayStr}T12:00:00`)))
          .eq("day_of_week", dow)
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

  // Élève : sa photo, et sa journée de cours.
  let studentAvatar: { url: string | null; name: string } | null = null;
  let todaySlots: any[] = [];
  if (isStudent && profile.student_id) {
    const { data: me } = await supabase
      .from("students")
      .select("avatar_url, full_name, class_id")
      .eq("id", profile.student_id)
      .maybeSingle();
    if (me) {
      studentAvatar = {
        url: (me as any).avatar_url ?? null,
        name: (me as any).full_name ?? profile.full_name,
      };
      const classId = (me as any).class_id as string | null;
      if (classId) {
        const { data: slots } = await supabase
          .from("schedules")
          .select("id, start_time, end_time, subject, teacher")
          .eq("class_id", classId)
          .eq("day_of_week", now.dow)
          .order("start_time");
        todaySlots = (slots as any[]) ?? [];
      }
    }
  }

  const firstStat = isDirector
    ? { value: studentsCount ?? 0, label: st("dashboard.stat.students") }
    : isStudent
      ? { value: upcomingHomework ?? 0, label: st("dashboard.stat.homework") }
      : { value: studentsCount ?? 0, label: st("dashboard.stat.children") };

  return (
    <div className="space-y-6">
      <Realtime tables={["payments", "messages", "homework", "absences", "schedules", "canteen_menus", "exams", "remedials", "photos"]} />

      {isDirector && <MigrationBanner />}

      <Greeting name={studentAvatar?.name ?? profile.full_name} />

      {/* Ajouter à l'accueil (v64), puis notifications (v55). */}
      <HomePrompts />

      {/* Trois chiffres sur une ligne. Le rouge n'apparaît que s'il y a
          vraiment des impayés : c'est la marge, réservée à l'urgent. */}
      <section data-tour="stats" className="grid grid-cols-3 gap-2">
        <Stat value={firstStat.value} label={firstStat.label} />
        <Stat
          value={pendingPayments ?? 0}
          label={st("dashboard.stat.unpaid")}
          urgent={(pendingPayments ?? 0) > 0}
        />
        <Stat value={unread ?? 0} label={st("dashboard.stat.messages")} />
      </section>

      {alerts && (
        <div data-tour="alerts" className="empty:hidden">
          <AlertsPanel alerts={alerts} />
        </div>
      )}

      {isStudent && todaySlots.length > 0 && (
        <section data-tour="today">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="section-heading">{st("today.title")}</h2>
            <Link href="/schedule" className="text-xs font-medium text-bleu">
              {st("nav.schedule")}
            </Link>
          </div>
          <TodayTimeline
            slots={todaySlots}
            nowMinutes={now.minutes}
            inProgressLabel={st("schedule.inProgress")}
            pauseLabel={st("schedule.pause")}
            untilLabel={st("schedule.until")}
          />
        </section>
      )}

      {children.length > 0 && (
        <section data-tour="today">
          <h2 className="section-heading mb-2">{st("today.title")}</h2>
          <div className="space-y-3">
            {children.map((c) => (
              <ChildTodayCard key={c.id} child={c} />
            ))}
          </div>
        </section>
      )}

      <ModulesGrid tiles={tiles} />

      {!isDirector && hwList.length > 0 && (
        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="section-heading">{st("dashboard.nextHomework")}</h2>
            <Link href="/homework" className="text-xs font-medium text-bleu">
              {st("dashboard.seeAll")}
            </Link>
          </div>
          <ul className="space-y-2">
            {hwList.map((h: any) => (
              <li
                key={h.id}
                className="card relative overflow-hidden px-4 py-3 ps-5"
              >
                {/* Liseré de la couleur de la matière, comme sur le site. */}
                <span
                  aria-hidden
                  className="absolute inset-y-0 start-0 w-1"
                  style={{ backgroundColor: subjectColor(h.subject) }}
                />
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-texte">{h.subject}</p>
                    <p className="truncate text-[13px] text-texte-2">{h.title}</p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-texte-2">
                    {formatDate(h.due_date, getServerLocale())}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {payList.length > 0 && (
        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="section-heading">{st("dashboard.recentPayments")}</h2>
            <Link href="/payments" className="text-xs font-medium text-bleu">
              {st("dashboard.seeAll")}
            </Link>
          </div>
          <div className="card divide-y divide-trait">
            {payList.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {p.description}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {p.students?.full_name ?? "—"}
                  </p>
                </div>
                <div className="shrink-0 text-end">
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
      <SchoolFollow />
    </div>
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
