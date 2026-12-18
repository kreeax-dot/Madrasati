import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Facebook, Instagram, SlidersHorizontal, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { FACEBOOK_URL, INSTAGRAM_URL } from "@/lib/site";
import { st } from "@/lib/i18n/server";
import type { DictionaryKey } from "@/lib/i18n/dictionary";
import { features, type FeatureKey } from "@/lib/features";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { Greeting, Stat } from "@/components/dashboard/parts";
import { TodayTimeline } from "@/components/schedule/TodayTimeline";

/**
 * Le site public — ce que voit une école qui tape l'adresse de Madrasati.
 *
 * Volontairement court : une promesse, ce que fait l'application, à qui
 * elle sert, comment on démarre, et comment nous joindre. Pas de prix, pas
 * de chiffres inventés, pas de témoignages : rien qu'on ne puisse montrer.
 *
 * L'aperçu du téléphone est fait des VRAIS composants de l'application
 * (accueil, journée, modules) avec des données d'exemple : il ne peut pas
 * dater comme une capture d'écran, et il suit la charte d'office.
 *
 * Un compte connecté voit aussi cette page, avec « Mon espace » (vers
 * /dashboard, qui renvoie le super-admin sur /adash) à la place de « Se
 * connecter ». L'application installée démarre sur /login.
 */

export function generateMetadata(): Metadata {
  return {
    title: st("site.metaTitle"),
    description: st("site.metaDescription"),
  };
}

const INSTAGRAM = INSTAGRAM_URL;
const FACEBOOK = FACEBOOK_URL;

/**
 * Les fonctionnalités, rangées en trois thèmes plutôt qu'en une longue
 * grille de cartes identiques : on lit trois idées, pas neuf vignettes.
 */
const GROUPS: { title: DictionaryKey; items: { key: FeatureKey; body: DictionaryKey }[] }[] = [
  {
    title: "site.g.daily",
    items: [
      { key: "schedule", body: "site.f.schedule" },
      { key: "absences", body: "site.f.absences" },
      { key: "canteen", body: "site.f.canteen" },
    ],
  },
  {
    title: "site.g.school",
    items: [
      { key: "homework", body: "site.f.homework" },
      { key: "grades", body: "site.f.grades" },
      { key: "teachers", body: "site.f.teachers" },
    ],
  },
  {
    title: "site.g.family",
    items: [
      { key: "messages", body: "site.f.messages" },
      { key: "photos", body: "site.f.photos" },
      { key: "payments", body: "site.f.payments" },
    ],
  },
];

const WHO: { title: DictionaryKey; body: DictionaryKey }[] = [
  { title: "site.who.director", body: "site.who.directorBody" },
  { title: "site.who.teacher", body: "site.who.teacherBody" },
  { title: "site.who.parent", body: "site.who.parentBody" },
  { title: "site.who.student", body: "site.who.studentBody" },
];

const STEPS: DictionaryKey[] = ["site.how1", "site.how2", "site.how3"];

export default async function HomePage() {
  // Seule question posée à la base : y a-t-il une session ? Aucune donnée
  // du compte n'est lue ici.
  let signedIn = false;
  try {
    const { data } = await createClient().auth.getUser();
    signedIn = !!data.user;
  } catch {
    signedIn = false;
  }
  const account = signedIn
    ? { href: "/dashboard", label: st("site.mySpace") }
    : { href: "/login", label: st("site.signin") };

  return (
    <div className="min-h-dvh bg-papier text-texte">
      {/* ── En-tête ─────────────────────────────────────────────────── */}
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4 lg:px-8">
        <Link href="/" aria-label="Madrasati">
          <Logo size={34} />
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitch className="hidden sm:inline-flex" />
          <Link href={account.href} className="btn-primary px-3.5 py-2">
            {signedIn && <UserRound className="h-4 w-4" strokeWidth={1.6} aria-hidden />}
            {account.label}
          </Link>
        </div>
        <div className="flex w-full justify-end sm:hidden">
          <LanguageSwitch />
        </div>
      </header>

      <main>
        {/* ── Promesse ──────────────────────────────────────────────── */}
        <section className="mx-auto grid w-full max-w-5xl items-center gap-10 px-5 pb-16 pt-6 lg:grid-cols-[1.1fr_1fr] lg:px-8 lg:pt-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-texte-2">
              {st("site.eyebrow")}
            </p>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.1] text-encre sm:text-[44px]">
              {st("site.title")}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-700">
              {st("site.lead")}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/demo" className="btn-primary">
                {st("site.ctaDemo")}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.8} />
              </Link>
              <Link href={account.href} className="btn-secondary">
                {account.label}
              </Link>
            </div>
            <p className="mt-3 text-sm text-texte-2">{st("site.trialNote")}</p>
          </div>

          <AppPreview />
        </section>

        {/* ── Ce que fait l'application ─────────────────────────────── */}
        <section className="border-t border-trait bg-white">
          <div className="mx-auto w-full max-w-5xl px-5 py-16 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-[28px] font-semibold leading-tight text-encre sm:text-[32px]">
                {st("site.featuresTitle")}
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-texte-2">
                {st("site.featuresLead")}
              </p>
            </div>

            <div className="mt-10 grid gap-4 lg:grid-cols-3">
              {GROUPS.map((g, gi) => (
                <section key={g.title} className="rounded-xl border border-trait bg-papier p-5">
                  {/* Un vrai titre de groupe, séparé de ses fonctionnalités par
                      un trait : sur téléphone, les trois blocs s'empilent et
                      doivent se distinguer d'un coup d'œil. */}
                  <h3 className="flex items-center gap-3 border-b border-trait pb-4 text-[17px] font-semibold text-encre">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-encre text-sm text-white">
                      {gi + 1}
                    </span>
                    {st(g.title)}
                  </h3>
                  <ul className="mt-5 space-y-5">
                    {g.items.map(({ key, body }) => {
                      const Icon = features[key].icon;
                      return (
                        <li key={key} className="flex gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-seyes text-encre">
                            <Icon className="h-5 w-5" strokeWidth={1.6} aria-hidden />
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-[15px] font-semibold text-texte">
                              {st(features[key].labelKey)}
                            </h4>
                            <p className="mt-0.5 text-sm leading-relaxed text-texte-2">{st(body)}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>

            {/* Tout est modulable : dit une fois, clairement. */}
            <div className="mx-auto mt-8 flex max-w-3xl flex-col items-center gap-3 rounded-xl border border-encre/20 bg-seyes/50 px-6 py-6 text-center">
              <SlidersHorizontal className="h-6 w-6 text-encre" strokeWidth={1.6} aria-hidden />
              <h3 className="text-[19px] font-semibold text-encre">{st("site.modularTitle")}</h3>
              <p className="max-w-2xl text-[15px] leading-relaxed text-texte">
                {st("site.modularBody")}
              </p>
            </div>
          </div>
        </section>

        {/* ── À qui elle sert ───────────────────────────────────────── */}
        <section className="mx-auto w-full max-w-5xl px-5 py-14 lg:px-8">
          <h2 className="text-[26px] font-semibold leading-tight text-encre">
            {st("site.whoTitle")}
          </h2>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {WHO.map((w) => (
              <li key={w.title} className="card p-4">
                <h3 className="text-[15px] font-semibold text-encre">{st(w.title)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-texte-2">{st(w.body)}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ── Comment on démarre ────────────────────────────────────── */}
        <section className="border-t border-trait bg-white">
          <div className="mx-auto w-full max-w-5xl px-5 py-14 lg:px-8">
            <h2 className="text-[26px] font-semibold leading-tight text-encre">
              {st("site.howTitle")}
            </h2>
            <ol className="mt-8 grid gap-6 lg:grid-cols-3">
              {STEPS.map((k, i) => (
                <li key={k} className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-encre text-sm font-semibold text-white"
                  >
                    {i + 1}
                  </span>
                  <p className="pt-1.5 text-[15px] leading-relaxed text-texte">{st(k)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Contact ───────────────────────────────────────────────── */}
        {/*
          Les textes reposent SUR les lignes du cahier : le papier est ligné
          tous les 28 px, chaque texte occupe des lignes de 28 px, et un petit
          décalage vertical pose la ligne de base du texte sur le trait.
        */}
        <section id="contact" className="mx-auto w-full max-w-5xl scroll-mt-6 px-5 py-14 lg:px-8">
          <div className="paper-ruled rounded-xl border border-trait pb-7 pe-6 ps-14 pt-7 sm:pe-10">
            <h2 className="relative top-[2px] text-[22px] font-semibold leading-[28px] text-encre sm:text-[24px]">
              {st("site.contactTitle")}
            </h2>
            <p className="relative top-[4px] max-w-xl text-[15px] leading-[28px] text-texte">
              {st("site.contactBody")}
            </p>
            <div className="mt-[28px] flex min-h-[56px] flex-wrap items-center gap-3">
              <Link href="/demo" className="btn-primary">
                {st("site.ctaDemo")}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" strokeWidth={1.8} />
              </Link>
            </div>
            <p className="relative top-[4px] mt-[28px] text-[15px] leading-[28px] text-texte">
              {st("site.contactSocial")}
            </p>
            {/* Écart franc avant les boutons : sur téléphone, la phrase passe
                sur deux lignes et venait toucher le bouton Instagram. */}
            <div className="mt-4 flex min-h-[56px] flex-wrap items-center gap-3">
              <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                <Instagram className="h-4 w-4" strokeWidth={1.8} aria-hidden />
                Instagram · madrasati.dz
              </a>
              <a href={FACEBOOK} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                <Facebook className="h-4 w-4" strokeWidth={1.8} aria-hidden />
                Facebook · madrasati.dz
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-trait">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-texte-2 lg:px-8">
          <span className="inline-flex items-center gap-2">
            <LogoMark size={24} />
            © {new Date().getFullYear()} Madrasati · {st("site.footer")}
          </span>
          <Link href={account.href} className="font-medium text-bleu hover:underline">
            {account.label}
          </Link>
        </div>
      </footer>
    </div>
  );
}

/**
 * Un téléphone qui montre l'accueil d'un élève, fait des composants de
 * l'application. Décoratif : masqué aux lecteurs d'écran, et sans aucun
 * lien — rien ici ne mène vers une page qui demanderait une connexion.
 */
function AppPreview() {
  const slots = [
    { id: "a", start_time: "08:00:00", end_time: "09:00:00", subject: st("site.demo.s1"), teacher: "Mme Benatia" },
    { id: "b", start_time: "09:00:00", end_time: "10:00:00", subject: st("site.demo.s2"), teacher: "M. Larbi" },
    { id: "c", start_time: "10:00:00", end_time: "11:00:00", subject: st("site.demo.s3"), teacher: "Mme Khelifi" },
  ];
  const tiles: FeatureKey[] = ["schedule", "homework", "grades", "exams", "absences", "messages"];

  return (
    <div className="paper-ruled flex justify-center rounded-xl border border-trait px-3 py-8 sm:px-6">
      <div
        aria-hidden
        className="pointer-events-none w-full max-w-[300px] select-none overflow-hidden rounded-[28px] border-[6px] border-texte bg-papier"
      >
        <div className="flex items-center gap-2 px-4 pb-1 pt-3">
          <LogoMark size={26} />
          <span className="text-[13px] font-semibold text-texte">{st("app.yourSchool")}</span>
        </div>
        <div className="space-y-4 px-4 pb-5 pt-1 [&_h1]:text-[22px]">
          <Greeting name="Sami" />
          <div className="card grid grid-cols-3 divide-x divide-trait rtl:divide-x-reverse [&_.px-4]:px-2.5">
            <Stat value={3} label={st("dashboard.stat.homework")} />
            <Stat value={1} label={st("dashboard.stat.unpaid")} urgent />
            <Stat value={2} label={st("dashboard.stat.messages")} />
          </div>
          <TodayTimeline
            slots={slots}
            nowMinutes={8 * 60 + 20}
            inProgressLabel={st("schedule.inProgress")}
            pauseLabel={st("schedule.pause")}
            untilLabel={st("schedule.until")}
          />
          <div className="grid grid-cols-3 gap-2">
            {tiles.map((k) => {
              const Icon = features[k].icon;
              return (
                <div key={k} className="card flex min-h-[70px] flex-col gap-2 p-2.5">
                  <Icon className="h-4 w-4 text-encre" strokeWidth={1.6} />
                  <span className="text-[11px] font-medium leading-tight text-texte">
                    {st(features[k].labelKey)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
