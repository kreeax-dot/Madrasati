import { localeTag } from "@/lib/i18n/locales";
import Link from "next/link";
import { features, type FeatureKey } from "@/lib/features";
import { getCurrentSchool } from "@/lib/school";
import { hasSocials, schoolSocials } from "@/lib/school-branding";
import { SchoolMark } from "@/components/school/SchoolMark";
import { SocialLinks } from "@/components/school/SocialLinks";
import { getServerLocale, st } from "@/lib/i18n/server";

/*
 * Les pièces de l'accueil, partagées par les quatre rôles.
 */

/** « Mardi 8 décembre » puis « Bonjour Sami ». */
export function Greeting({ name }: { name: string }) {
  const locale = getServerLocale();
  const date = new Date().toLocaleDateString(localeTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Algiers",
    numberingSystem: "latn",
  } as Intl.DateTimeFormatOptions);
  // « M. Belkacem » se salue en entier : le premier mot seul donnait
  // « Bonjour M. ». Sinon, le prénom suffit.
  const trimmed = name.trim();
  const first = /^(m|mr|mme|mlle|dr|pr|mrs|ms|السيد|السيدة|الأستاذ|الأستاذة)\.?\s/i.test(trimmed)
    ? trimmed
    : trimmed.split(/\s+/)[0];
  return (
    <section>
      <p className="text-sm text-texte-2 first-letter:uppercase">{date}</p>
      <h1 className="page-title mt-1 truncate">
        {st("dashboard.greeting")} {first}
      </h1>
    </section>
  );
}

/**
 * Un chiffre de l'accueil, en petite carte autocollant (v51, comme les
 * pastilles « Devoirs · Examen · Messages » des écrans du site). Le rouge
 * n'apparaît que pour l'urgent.
 */
export function Stat({
  label,
  value,
  urgent = false,
}: {
  label: string;
  value: number;
  urgent?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border-[1.5px] px-3 py-3 text-center ${
        urgent ? "border-[#F4CFC7] bg-marge-bg" : "border-trait bg-white"
      }`}
      style={{ boxShadow: `0 2px 0 ${urgent ? "#F4CFC7" : "var(--trait)"}` }}
    >
      <p
        className={`font-display text-[28px] font-extrabold leading-none tabular-nums ${
          urgent ? "text-marge" : "text-encre"
        }`}
      >
        {value}
      </p>
      <p
        className={`mt-1.5 truncate text-xs first-letter:uppercase ${
          urgent ? "font-semibold text-marge" : "text-texte-2"
        }`}
      >
        {label}
      </p>
    </div>
  );
}

/** « Mes accès » : le titre, le nombre de modules, la grille. */
export function ModulesGrid({ tiles }: { tiles: FeatureKey[] }) {
  return (
    <section data-tour="modules">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="section-heading">{st("dashboard.quickAccess")}</h2>
        <span className="text-xs text-texte-2">
          {tiles.length} {st("dashboard.modules")}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {tiles.map((k) => (
          <FeatureTile key={k} feature={k} />
        ))}
      </div>
    </section>
  );
}

/**
 * Tuile de module (v51) : carte autocollant, l'icône dans un carré teinté
 * de la couleur du module — comme les modules du site public. La couleur
 * aide à retrouver un module d'un coup d'œil, l'icône et le nom restent
 * ce qui le désigne.
 */
export function FeatureTile({ feature }: { feature: FeatureKey }) {
  const f = features[feature];
  const Icon = f.icon;
  return (
    <Link
      href={f.href}
      data-tour={`tile:${f.href}`}
      className="card card-hover flex min-h-[96px] flex-col gap-2.5 p-3"
    >
      <span
        className="grid h-10 w-10 place-items-center rounded-lg"
        style={{ color: f.color, backgroundColor: `color-mix(in srgb, ${f.color} 13%, white)` }}
      >
        <Icon className="h-5 w-5" strokeWidth={1.8} />
      </span>
      <span className="text-[13px] font-bold leading-tight text-texte">
        {st(f.labelKey)}
      </span>
    </Link>
  );
}


/**
 * « Suivre l'école » en bas de l'accueil, pour tous les rôles : les
 * enseignants comme les familles retrouvent les réseaux de leur école.
 * Rien ne s'affiche tant que l'école n'en a pas donné.
 */
export async function SchoolFollow() {
  const school = await getCurrentSchool();
  const socials = schoolSocials(school?.features);
  if (!school || !hasSocials(socials)) return null;
  return (
    <section className="card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <SchoolMark logoUrl={school.logo_url} size={36} />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-texte">{school.name}</p>
          <p className="text-xs text-texte-2">{st("school.follow")}</p>
        </div>
      </div>
      <SocialLinks socials={socials} websiteLabel={st("school.website")} />
    </section>
  );
}
