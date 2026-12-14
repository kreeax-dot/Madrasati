import Link from "next/link";
import { headers } from "next/headers";
import { getSessionProfile } from "@/lib/auth";
import { getCurrentSchool } from "@/lib/school";
import { fetchNotifications } from "@/lib/notifications";
import { APP_BUILD_LABEL } from "@/lib/version";
import { st } from "@/lib/i18n/server";
import { SchoolMark } from "@/components/school/SchoolMark";
import { SchoolIdentityButton } from "@/components/school/SchoolIdentityButton";
import { schoolSocials, hasSocials } from "@/lib/school-branding";
import { schoolLanguages } from "@/lib/school-languages";
import { NotificationBell } from "./NotificationBell";
import { UserMenu } from "./UserMenu";

/**
 * Top app bar shown on every (app)/* page.
 *
 * On the home page (/dashboard) it shows the full identity strip
 * (school logo + school name + version badge). On every other page it
 * collapses to just the back-affording chrome so the school name doesn't
 * repeat on every screen.
 *
 * La barre d'actions ne porte que deux boutons : les notifications et le
 * menu profil. La langue et la déconnexion vivaient AUSSI dans le bandeau
 * alors qu'elles sont déjà dans ce menu — sur un écran de 375 px, ces deux
 * doublons mangeaient 72 px et tronquaient le nom de l'école en « École… ».
 * Or le nom de l'établissement est la première chose qui rassure un
 * directeur quand il ouvre l'application.
 */
export async function AppHeader() {
  const [{ profile, userId, email }, school, notifications] = await Promise.all([
    getSessionProfile(),
    getCurrentSchool(),
    fetchNotifications(),
  ]);

  // Read the current request pathname server-side. Vercel + Next.js expose
  // it via the middleware-injected `x-next-pathname` header (we already
  // proxy through middleware). Fallback to "/" if absent.
  const h = headers();
  const pathname =
    h.get("x-next-pathname") ?? h.get("x-pathname") ?? h.get("referer") ?? "";
  // Logo de l'école (sinon celui de Madrasati) ; s'il y a des réseaux, le
  // toucher les ouvre.
  const socials = schoolSocials(school?.features);
  const withSocials = hasSocials(socials);
  const logoUrl = school?.logo_url ?? null;
  const mark = withSocials ? (
    <SchoolIdentityButton
      logoUrl={logoUrl}
      schoolName={school?.name ?? "Madrasati"}
      socials={socials}
    />
  ) : null;

  const isDashboard =
    pathname.endsWith("/dashboard") || pathname === "/" || pathname === "";

  const subtitle =
    profile.role === "director"
      ? st("role.director")
      : profile.role === "student"
        ? st("role.student")
        : profile.role === "parent"
          ? st("role.parent")
          : profile.role === "teacher"
            ? st("role.teacher")
            : st("role.super_admin");

  // Version badge is a dev affordance — visible to director only.
  // Student / parent see just the school name.
  const showVersionBadge = profile.role === "director";

  return (
    // Fond papier plein, sans flou : la charte est à plat. Le menu profil
    // passe toujours par un portail (voir UserMenu), ce qui le rend
    // indépendant de ce conteneur de toute façon.
    <div className="sticky top-0 z-20 w-full bg-papier safe-top">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-5 py-2.5 lg:max-w-5xl lg:px-10">
        {/* Sur grand écran, l'identité de l'école est portée par la barre
            latérale : la répéter ici ne ferait que doubler l'information. */}
        <div className="min-w-0 lg:hidden">
          {isDashboard ? (
            <div className="flex min-w-0 items-center gap-2.5">
              {mark ?? (
                <Link href="/dashboard" aria-label="Accueil">
                  <SchoolMark logoUrl={logoUrl} size={32} />
                </Link>
              )}
              <Link href="/dashboard" className="min-w-0">
                <p className="text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-texte-2">
                  {subtitle}
                </p>
                <p className="mt-1 flex items-center gap-1.5 truncate text-[15px] font-semibold leading-tight text-texte">
                  <span className="truncate">{school?.name ?? "Madrasati"}</span>
                  {showVersionBadge && (
                    <span
                      className="shrink-0 rounded bg-seyes px-1.5 py-px text-[9px] font-semibold uppercase tracking-wider text-encre"
                      title={APP_BUILD_LABEL}
                    >
                      {APP_BUILD_LABEL}
                    </span>
                  )}
                </p>
              </Link>
            </div>
          ) : (
            // Autres pages : le symbole seul — il ramène à l'accueil, ou ouvre
            // les réseaux de l'école si elle en a.
            mark ?? (
              <Link href="/dashboard" aria-label="Accueil" className="block">
                <SchoolMark logoUrl={logoUrl} size={32} />
              </Link>
            )
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 lg:ml-auto">
          <NotificationBell items={notifications} userId={userId} />
          <UserMenu
            fullName={profile.full_name}
            email={email}
            role={profile.role}
            languages={schoolLanguages(school?.features).enabled}
          />
        </div>
      </div>
    </div>
  );
}
