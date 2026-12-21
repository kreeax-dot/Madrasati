import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSessionProfile } from "@/lib/auth";
import { getCurrentSchool } from "@/lib/school";
import { signOut } from "@/app/actions/auth";
import { BottomNav } from "@/components/nav/BottomNav";
import { SideNav } from "@/components/nav/SideNav";
import { AppHeader } from "@/components/nav/AppHeader";
import { st, hasChosenLocale } from "@/lib/i18n/server";
import { schoolLanguages } from "@/lib/school-languages";
import { disabledModules } from "@/lib/modules";
import { LocaleGuard } from "@/components/i18n/LocaleGuard";
import { schoolsOfTeacher } from "@/lib/teaching";
import { SchoolSwitcher } from "@/components/teacher/SchoolSwitcher";
import { OnboardingTour } from "@/components/onboarding/OnboardingTour";
import { InstallGuide } from "@/components/install/InstallGuide";
import { AppSplash } from "@/components/brand/AppSplash";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await getSessionProfile();

  // super_admin never sees the end-user app — full route isolation.
  if (profile.role === "super_admin") redirect("/adash");

  // Every non-admin role MUST be tied to an active school. Otherwise we
  // render a clean "account not ready" screen rather than broken empty pages.
  if (!profile.school_id) {
    return <NotProvisioned reason="no_school" />;
  }

  const school = await getCurrentSchool();
  if (!school) {
    return <NotProvisioned reason="no_school" />;
  }
  if (!school.is_active) {
    return <NotProvisioned reason="inactive_school" schoolName={school.name} />;
  }

  const roleLabel =
    profile.role === "director"
      ? st("role.director")
      : profile.role === "student"
        ? st("role.student")
        : profile.role === "parent"
          ? st("role.parent")
          : profile.role === "teacher"
            ? st("role.teacher")
            : st("role.super_admin");

  const langs = schoolLanguages(school.features);
  const offModules = disabledModules(school.features);

  // Un vacataire qui sert deux écoles choisit celle qu'il consulte.
  const teacherSchools =
    profile.role === "teacher" ? await schoolsOfTeacher(profile.id) : [];

  /**
   * Une seule application, deux mises en page.
   *
   * Jusqu'à `lg` : la colonne mobile de 448 px et la barre du bas, inchangées.
   * À partir de `lg` : barre latérale fixe et contenu large. Un directeur
   * devant le PC de son école, un parent sur son portable et un élève sur la
   * tablette de la classe voient les mêmes pages avec les mêmes droits — ce
   * n'est pas une « version pro », c'est la même app qui occupe l'écran
   * qu'on lui donne.
   */
  return (
    <div className="min-h-dvh bg-papier lg:flex">
      {/* Animation de lancement, une fois par session (v51). */}
      <AppSplash />
      {/* `no-print` : à l'impression d'un reçu, la navigation disparaît. */}
      {/* Langues de l'école : retire une langue désactivée, applique la
          langue par défaut à qui n'a rien choisi. */}
      <LocaleGuard
        enabled={langs.enabled}
        defaultLocale={langs.defaultLocale}
        chosen={hasChosenLocale()}
      />
      <div className="no-print">
        <SideNav
          role={profile.role}
          disabled={offModules}
          logoUrl={school.logo_url ?? null}
          schoolName={school.name}
          roleLabel={roleLabel}
        />
      </div>

      <div className="mx-auto w-full max-w-md pb-24 lg:mx-0 lg:min-w-0 lg:max-w-none lg:pb-0">
        <div className="no-print">
          <AppHeader />
        </div>
        <main className="px-5 pt-2 pb-6 lg:mx-auto lg:max-w-5xl lg:px-10 lg:py-6">
          {teacherSchools.length > 1 && (
            <SchoolSwitcher schools={teacherSchools} currentId={school.id} />
          )}
          {children}
        </main>
        <div className="no-print">
          <BottomNav role={profile.role} disabled={offModules} />
        </div>
        {/* « Ajouter à l'accueil » : ouvert par la carte ou le menu profil. */}
        <InstallGuide />
        {/* Guide de première visite : familles, élèves et direction. */}
        {(profile.role === "parent" ||
          profile.role === "student" ||
          profile.role === "director") && (
          <OnboardingTour
            role={profile.role}
            userId={profile.id}
            accountCreatedAt={profile.created_at}
          />
        )}
      </div>
    </div>
  );
}

function NotProvisioned({
  reason,
  schoolName,
}: {
  reason: "no_school" | "inactive_school";
  schoolName?: string;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 text-center safe-top safe-bottom">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <h1 className="mt-5 font-display text-[22px] font-extrabold text-encre">
        {st("app.notProvisioned")}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        {reason === "no_school"
          ? st("app.notProvisionedBody")
          : `${schoolName ?? st("app.yourSchool")} — ${st("app.schoolDisabled")}`}
      </p>
      <form action={signOut} className="mt-8 w-full">
        <button type="submit" className="btn-primary w-full">
          {st("auth.signout")}
        </button>
      </form>
    </div>
  );
}
