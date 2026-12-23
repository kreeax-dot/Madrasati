/* eslint-disable @next/next/no-img-element */
import { Check, Facebook, Instagram } from "lucide-react";
import type { SiteCopy } from "@/lib/i18n/site-copy";
import type { Locale } from "@/lib/i18n/locales";
import { st } from "@/lib/i18n/server";
import { features } from "@/lib/features";
import { FACEBOOK_URL, INSTAGRAM_URL } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { SiteLang } from "./SiteLang";
import { SiteMenu } from "./SiteMenu";

/**
 * Le site public (v71) : sobre, pour un directeur ou une directrice.
 *
 * Six blocs, un message par bloc : la promesse et l'application, trois
 * preuves, les modules, les quatre accès, la mise en place, la demande
 * d'essai. Aucune animation à l'arrivée ni au défilement : la page se lit.
 *
 * La charte reste celle de l'application (papier, encre, Nunito, boutons à
 * tranche) et passe par les mêmes classes Tailwind et les mêmes composants :
 * pas de feuille de style à part.
 *
 * Les captures (`public/site/app/`) sont de vraies images de l'application,
 * dans l'école de démonstration. Celles d'ordinateur n'existent qu'en
 * français ; l'accueil parent existe aussi en arabe.
 */

const WRAP = "mx-auto w-full max-w-[1160px] px-5 sm:px-8";
const H2 =
  "font-display text-[30px] font-extrabold leading-[1.12] tracking-[-0.02em] text-encre [text-wrap:balance] sm:text-[40px]";

const ROW_SHOTS = ["appel", "bulletin", "recu"];

export function Landing({
  copy: t,
  locale,
  account,
  year,
}: {
  copy: SiteCopy;
  locale: Locale;
  account: { href: string; label: string };
  year: number;
}) {
  const links = [
    { href: "#fonctionnalites", label: t.nav.features },
    { href: "#pour-qui", label: t.nav.who },
    { href: "#comment", label: t.nav.how },
  ];
  const parent = locale === "ar" ? { src: "parent-ar", h: 1080 } : { src: "parent-fr", h: 980 };

  return (
    <div id="top" className="min-h-dvh bg-papier text-[17px] leading-relaxed text-texte">
      <header className="sticky top-0 z-40 border-b border-trait bg-papier">
        <div className={cn(WRAP, "flex h-[72px] items-center justify-between gap-3 max-[350px]:gap-1.5 max-[350px]:px-3")}>
          <a href="#top" aria-label={t.nav.home} className="shrink-0">
            <Logo size={32} />
          </a>
          <nav aria-label={t.nav.main} className="hidden gap-7 lg:flex">
            {links.map((l) => (
              <a key={l.href} href={l.href} className="whitespace-nowrap text-[15px] font-medium text-texte-2 hover:text-encre">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2 lg:gap-3">
            <SiteLang label={t.nav.language} />
            <a href={account.href} className="hidden whitespace-nowrap px-2 text-[15px] font-semibold text-encre hover:text-bleu lg:block">
              {account.label}
            </a>
            <a href="/demo" className="btn-primary hidden whitespace-nowrap text-[15px] lg:inline-flex">
              {t.nav.trial}
            </a>
            <SiteMenu
              links={links}
              account={account}
              trial={t.nav.trialLong}
              labels={{ open: t.nav.open, close: t.nav.close, nav: t.nav.main }}
            />
          </div>
        </div>
      </header>

      <main>
        {/* ── La promesse, puis l'application ── */}
        <section className="relative overflow-hidden border-b border-trait pb-14 pt-12 sm:pb-20 sm:pt-20">
          <div className="seyes-grid absolute inset-0" aria-hidden />
          <div className={cn(WRAP, "relative")}>
            <div className="mx-auto max-w-[780px] text-center">
              <h1 className="font-display text-[38px] font-black leading-[1.06] tracking-[-0.03em] text-encre [text-wrap:balance] sm:text-[60px]">
                {t.hero.title[0]}
                <em className="text-bleu rtl:not-italic">{t.hero.title[1]}</em>
                {t.hero.title[2]}
              </h1>
              <p className="mx-auto mt-5 max-w-[620px] text-[17px] text-slate-600 [text-wrap:pretty] sm:text-[19px]">
                {t.hero.lead}
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <a href="/demo" className="btn-primary h-[50px] px-6 text-base">
                  {t.nav.trialLong}
                </a>
                <a href="#fonctionnalites" className="btn-secondary h-[50px] px-6 text-base">
                  {t.hero.more}
                </a>
              </div>
              <p className="mt-5 inline-flex items-center gap-2 text-[15px] text-slate-600">
                <Check className="h-4 w-4 shrink-0 text-[#2E9E5B]" strokeWidth={2.4} aria-hidden />
                {t.hero.note}
              </p>
            </div>

            {/* La capture garde son sens de lecture dans toutes les langues. */}
            <div dir="ltr" className="relative mt-12 sm:mt-16 lg:pe-[150px]">
              <picture>
                <source media="(max-width: 639px)" srcSet="/site/app/direction-m-900.webp" width={900} height={716} />
                <img
                  src="/site/app/direction-1200.webp"
                  srcSet="/site/app/direction-1200.webp 1200w, /site/app/direction-2200.webp 2200w"
                  sizes="(min-width: 1160px) 946px, 92vw"
                  width={1200}
                  height={706}
                  alt={t.hero.dashboardAlt}
                  className="h-auto w-full rounded-lg border-[1.5px] border-trait-d bg-white"
                />
              </picture>
              <img
                src={`/site/app/${parent.src}.webp`}
                width={560}
                height={parent.h}
                alt={t.hero.parentAlt}
                className="absolute -bottom-6 right-0 hidden h-auto w-[214px] rounded-[22px] border-[7px] border-encre bg-white lg:block"
              />
            </div>
          </div>
        </section>

        {/* ── Trois preuves ── */}
        <section id="fonctionnalites" className="scroll-mt-[72px] py-16 sm:py-24">
          <div className={WRAP}>
            <h2 className={cn(H2, "max-w-[620px]")}>{t.features.title}</h2>
            <div className="mt-12 grid gap-14 sm:mt-16 sm:gap-20">
              {t.features.rows.map((row, i) => (
                <div
                  key={row.title}
                  className={cn("grid items-center gap-7 lg:gap-16", i === 1 ? "lg:grid-cols-[7fr_5fr]" : "lg:grid-cols-[5fr_7fr]")}
                >
                  <div className={cn(i === 1 && "lg:order-2")}>
                    <h3 className="font-display text-[24px] font-extrabold leading-tight tracking-[-0.015em] text-encre [text-wrap:balance] sm:text-[28px]">
                      {row.title}
                    </h3>
                    <p className="mt-3 max-w-[440px] text-slate-600">{row.body}</p>
                    {i === 0 && (
                      <div className="mt-6 flex max-w-[340px] items-center gap-3 rounded-lg border-[1.5px] border-trait bg-white p-3">
                        <LogoMark size={36} flat />
                        <p className="text-[15px] leading-snug">
                          <b className="block font-semibold">{t.features.push[0]}</b>
                          <span className="text-texte-2">{t.features.push[1]}</span>
                        </p>
                      </div>
                    )}
                  </div>
                  <picture>
                    {/* Sur téléphone, le relevé vu sur téléphone : lisible sans zoomer. */}
                    {i === 1 && (
                      <source media="(max-width: 639px)" srcSet="/site/app/notes-m-760.webp" width={760} height={956} />
                    )}
                    <img
                      src={`/site/app/${ROW_SHOTS[i]}-700.webp`}
                      srcSet={`/site/app/${ROW_SHOTS[i]}-700.webp 700w, /site/app/${ROW_SHOTS[i]}-1300.webp 1300w`}
                      sizes="(min-width: 1024px) 600px, 92vw"
                      width={1300}
                      height={782}
                      loading="lazy"
                      alt={row.alt}
                      className="h-auto w-full rounded-lg border-[1.5px] border-trait-d bg-white"
                    />
                  </picture>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Les modules ── */}
        <section className="border-y border-trait bg-creme py-14 sm:py-20">
          <div className={WRAP}>
            <h2 className={H2}>{t.features.modulesTitle}</h2>
            <p className="mt-3 text-slate-600">{t.features.modulesLead}</p>
            <ul className="mt-9 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
              {Object.values(features).map((f) => (
                <li key={f.href} className="flex items-center gap-3 text-[15px] font-semibold sm:text-base">
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-lg"
                    style={{ color: f.color, background: `color-mix(in srgb, ${f.color} 14%, white)` }}
                  >
                    <f.icon className="h-5 w-5" strokeWidth={1.7} aria-hidden />
                  </span>
                  {st(f.labelKey)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Les quatre accès ── */}
        <section id="pour-qui" className="scroll-mt-[72px] py-16 sm:py-24">
          <div className={WRAP}>
            <h2 className={H2}>{t.roles.title}</h2>
            <dl className="mt-9 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
              {t.roles.items.map(([who, what]) => (
                <div key={who} className="border-t-2 border-encre pt-4">
                  <dt className="font-display text-[20px] font-extrabold text-encre">{who}</dt>
                  <dd className="mt-1.5 text-base text-slate-600">{what}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── La mise en place ── */}
        <section id="comment" className="scroll-mt-[72px] border-t border-trait py-16 sm:py-24">
          <div className={WRAP}>
            <h2 className={H2}>{t.steps.title}</h2>
            <ol className="mt-9 grid gap-8 lg:grid-cols-3 lg:gap-12">
              {t.steps.items.map(([title, body], i) => (
                <li key={title} className="flex gap-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-seyes font-display text-[20px] font-black text-encre">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="pt-1.5 text-[18px] font-semibold leading-snug">{title}</h3>
                    <p className="mt-1.5 text-base text-slate-600">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── La demande d'essai ── */}
        <section id="essai" className="bg-encre py-16 text-creme sm:py-20">
          <div className={cn(WRAP, "flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between")}>
            <div>
              <h2 className={cn(H2, "text-creme")}>{t.closing.title}</h2>
              <p className="mt-3 max-w-[560px] text-seyes">{t.closing.lead}</p>
            </div>
            <a
              href="/demo"
              className="btn h-[52px] shrink-0 bg-creme px-6 text-base text-encre shadow-[0_3px_0_#C9BFA8] hover:bg-white active:shadow-none"
            >
              {t.nav.trialLong}
            </a>
          </div>
        </section>
      </main>

      <footer className={cn(WRAP, "flex flex-col gap-5 py-8 text-[15px] text-texte-2 sm:flex-row sm:items-center sm:justify-between")}>
        <p>
          © {year} Madrasati · {t.footer.legal}
        </p>
        <nav aria-label={t.footer.label} className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <a href={account.href} className="font-medium hover:text-encre">
            {account.label}
          </a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium hover:text-encre">
            <Instagram className="h-4 w-4" strokeWidth={1.8} aria-hidden />
            Instagram
          </a>
          <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium hover:text-encre">
            <Facebook className="h-4 w-4" strokeWidth={1.8} aria-hidden />
            Facebook
          </a>
        </nav>
      </footer>
    </div>
  );
}
