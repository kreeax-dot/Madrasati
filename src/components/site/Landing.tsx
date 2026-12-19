import type { CSSProperties, ReactNode } from "react";
import type { SiteCopy } from "@/lib/i18n/site-copy";
import { FACEBOOK_URL, INSTAGRAM_URL } from "@/lib/site";
import { SiteLang } from "./SiteLang";
import { SiteMotion } from "./SiteMotion";

/**
 * Le site public (v51), d'après la maquette « Madrasati 2 ».
 *
 * Tout le balisage est rendu côté serveur, dans la langue choisie ; les
 * animations (GSAP, Lenis) et les petites interactions sont posées après
 * coup par <SiteMotion>, qui ne rend rien. Sans JavaScript, la page reste
 * entière et lisible.
 *
 * Le style vit dans `app/site.css`, entièrement préfixé par `.mz` : il
 * réutilise des noms (`.btn`, `.badge`, `.lead`…) qui existent aussi dans
 * l'application, et ne doit jamais déborder sur elle.
 */

const c = (v: string) => ({ "--c": `var(--c-${v})` }) as CSSProperties;

function Ico({ id, sm, className }: { id: string; sm?: boolean; className?: string }) {
  return (
    <svg className={["ico", sm && "ico-sm", className].filter(Boolean).join(" ")} aria-hidden>
      <use href={`#i-${id}`} />
    </svg>
  );
}

function LogoInline({ dark, size, label }: { dark?: boolean; size?: number; label?: string }) {
  return (
    <span
      className={dark ? "logo logo--dark" : "logo"}
      style={size ? ({ "--s": `${size}px` } as CSSProperties) : undefined}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      dir="ltr"
    >
      <span className="logo-mark" aria-hidden>
        <span className="logo-trait" />
        <span className="logo-m">m</span>
      </span>
      <span className="logo-words" aria-hidden>
        <span className="logo-fr">
              madrasat<span className="logo-i">ı</span>
            </span>
        <span className="logo-ar" lang="ar">
          مدرستي
        </span>
      </span>
    </span>
  );
}

/** [avant, mot, après] → le mot en italique bleu. */
function EmText({ t, extra }: { t: readonly [string, string, string]; extra?: ReactNode }) {
  return (
    <>
      {t[0]}
      <em>
        {t[1]}
        {extra}
      </em>
      {t[2]}
    </>
  );
}

export function Landing({
  copy: t,
  account,
  today,
  year,
}: {
  copy: SiteCopy;
  account: { href: string; label: string; signedIn: boolean };
  today: string;
  year: number;
}) {
  const subjects = ["cyan", "vert", "violet", "jaune"];
  const avatars = ["cyan", "jaune", "violet", "vert", "rose", "orange"];
  const initials = (n: string) =>
    n
      .replace(/\.$/, "")
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .toUpperCase();

  const ribbonColors = ["cyan", "jaune", "violet", "vert", "orange", "rose", "cyan", "jaune", "violet"];
  const ribbonGroup = (
    <span className="rb-group">
      {t.ribbon.map((r, i) => (
        <span key={r}>
          <i style={c(ribbonColors[i % ribbonColors.length])} />
          {r}
        </span>
      ))}
    </span>
  );

  const mods: { key: keyof SiteCopy["adapt"]["modules"]; icon: string; color: string }[] = [
    { key: "emploi", icon: "calendar", color: "cyan" },
    { key: "absences", icon: "userx", color: "vert" },
    { key: "cantine", icon: "utensils", color: "orange" },
    { key: "devoirs", icon: "book", color: "jaune" },
    { key: "notes", icon: "file", color: "violet" },
    { key: "examens", icon: "clipboard", color: "rose" },
    { key: "messages", icon: "message", color: "cyan" },
    { key: "photos", icon: "images", color: "rose" },
    { key: "paiements", icon: "wallet", color: "vert" },
  ];

  const chapterIcons = [
    [
      ["calendar", "cyan"],
      ["userx", "vert"],
      ["utensils", "orange"],
    ],
    [
      ["book", "jaune"],
      ["file", "violet"],
      ["usercheck", "cyan"],
    ],
    [
      ["message", "cyan"],
      ["images", "rose"],
      ["wallet", "vert"],
    ],
  ];

  return (
    <div className="mz is-loading" id="mz-root" suppressHydrationWarning>
      {/* Avant le premier affichage : intro déjà vue → pas d'écran d'intro. */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{if(sessionStorage.getItem('mz-intro')==='1')document.getElementById('mz-root').classList.add('intro-seen')}catch(e){}",
        }}
      />
      <noscript>
        <style>{".mz .loader,.mz .loader-logo{display:none!important}.mz .nav-logo .logo{opacity:1!important}"}</style>
      </noscript>
      <Sprite />

      <div className="progress" aria-hidden>
        <span />
      </div>

      {/* Intro */}
      <div className="loader" aria-hidden>
        <div className="loader-lines">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="loader-margin" />
      </div>
      <span className="loader-logo-wrap" aria-hidden>
        <span className="logo logo--dark loader-logo" dir="ltr">
          <span className="logo-mark">
            <span className="logo-trait" />
            <span className="logo-m">m</span>
          </span>
          <span className="logo-words">
            <span className="logo-fr">
              madrasat<span className="logo-i">ı</span>
            </span>
            <span className="logo-ar" lang="ar">
              مدرستي
            </span>
          </span>
        </span>
      </span>

      {/* Navigation */}
      <header className="nav">
        <div className="container nav-inner">
          <a className="nav-logo" href="#top" aria-label={t.nav.home}>
            <LogoInline label="Madrasati — مدرستي" />
          </a>
          <nav className="nav-links" aria-label={t.nav.main}>
            <a href="#fonctionnalites">{t.nav.features}</a>
            <a href="#sur-mesure">{t.nav.adapt}</a>
            <a href="#pour-qui">{t.nav.who}</a>
            <a href="#comment">{t.nav.how}</a>
          </nav>
          <div className="nav-actions">
            <SiteLang variant="quick" label={t.nav.language} />
            <SiteLang variant="menu" label={t.nav.language} />
            <a className="btn btn-ghost btn-sm nav-login" href={account.href}>
              {account.signedIn && <Ico id="user" sm />}
              {account.label}
            </a>
            <a className="btn btn-primary btn-sm magnetic" href="/demo">
              {t.nav.trial}
            </a>
            <button
              className="burger"
              type="button"
              aria-label={t.nav.open}
              aria-expanded="false"
              data-label-open={t.nav.open}
              data-label-close={t.nav.close}
            >
              <Ico id="menu" />
            </button>
          </div>
        </div>
      </header>

      <div className="mmenu" aria-hidden="true">
        <div className="mmenu-lines seyes-dark" />
        <nav className="mmenu-links" aria-label={t.nav.mobile}>
          <a href="#fonctionnalites">{t.nav.features}</a>
          <a href="#sur-mesure">{t.nav.adapt}</a>
          <a href="#pour-qui">{t.nav.who}</a>
          <a href="#comment">{t.nav.how}</a>
          <a href={account.href}>{account.label}</a>
        </nav>
        <div className="mmenu-foot">
          <a className="btn btn-cream" href="/demo">
            {t.nav.trialLong} <Ico id="arrow" className="btn-arrow" />
          </a>
          <SiteLang variant="inline" label={t.nav.language} />
        </div>
      </div>

      <main>
        {/* ============ HERO ============ */}
        <section className="hero" id="top">
          <div className="hero-bg seyes" aria-hidden />
          <div className="hero-margin" aria-hidden />

          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow hero-eyebrow">
                <span className="crayons" aria-hidden />
                {t.hero.eyebrow}
              </p>
              <h1 className="hero-title">
                {t.hero.title[0]}
                <em className="hero-em">
                  {t.hero.title[1]}
                  <svg className="scribble" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden>
                    <path d="M4 15 C 60 5, 130 6, 185 11 S 268 19, 296 7" />
                  </svg>
                </em>
                {t.hero.title[2]}
              </h1>
              <p className="hero-lead">{t.hero.lead}</p>
              <div className="hero-ctas">
                <a className="btn btn-primary magnetic" href="/demo">
                  {t.nav.trialLong} <Ico id="arrow" className="btn-arrow" />
                </a>
                <a className="btn btn-ghost" href={account.href}>
                  {account.label}
                </a>
              </div>
              <p className="hero-note">
                <Ico id="check" sm />
                {t.hero.note}
              </p>
            </div>

            <div className="hero-visual">
              <div className="hero-phone-wrap">
                <div className="hero-phone-par">
                  <div className="phone hero-phone" role="img" aria-label={t.hero.phoneLabel}>
                    <div className="screen">
                      <div className="notch" />
                      <div className="status" dir="ltr">
                        <span>08:24</span>
                        <span className="status-r">
                          <i />
                          <i />
                          <i />
                        </span>
                      </div>
                      <div
                        className="notif"
                        data-notifs={JSON.stringify(
                          t.phone.notifs.map(([title, sub], i) => ({
                            t: title,
                            s: sub,
                            badge: i === 1 ? "devoirs" : "messages",
                          })),
                        )}
                      >
                        <span className="notif-ico">
                          <Ico id="message" />
                        </span>
                        <span>
                          <b>{t.phone.notifs[0][0]}</b>
                          <small>{t.phone.notifs[0][1]}</small>
                        </span>
                      </div>
                      <div className="app">
                        <div className="app-top">
                          <span className="app-school">
                            <Ico id="school" />
                            {t.phone.school}
                          </span>
                          <span className="app-bell">
                            <Ico id="bell" />
                            <i />
                          </span>
                        </div>
                        <p className="app-date">{today}</p>
                        <p className="app-hello">{t.phone.hello}</p>
                        <div className="app-badges">
                          <span className="badge">
                            <b data-badge="devoirs">3</b>
                            {t.phone.homework}
                          </span>
                          <span className="badge badge--urgent">
                            <b>1</b>
                            {t.phone.exams}
                          </span>
                          <span className="badge">
                            <b data-badge="messages">2</b>
                            {t.phone.messages}
                          </span>
                        </div>
                        <p className="app-h">{t.phone.today}</p>
                        <ul className="tt">
                          {t.phone.slots.map(([subject, teacher], i) => (
                            <li key={subject} className={i === 0 ? "tt-row is-now" : "tt-row"} style={c(subjects[i])}>
                              <span className="tt-time" dir="ltr">
                                {`${String(8 + i).padStart(2, "0")}h`}
                                <br />
                                {`${String(9 + i).padStart(2, "0")}h`}
                              </span>
                              <span className="tt-main">
                                <b>{subject}</b>
                                <small>{teacher}</small>
                              </span>
                              {i === 0 && (
                                <>
                                  <span className="tt-tag">{t.phone.now}</span>
                                  <span className="tt-progress">
                                    <i />
                                  </span>
                                </>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="tabbar">
                        {["calendar", "book", "file", "message"].map((icon, i) => (
                          <span key={icon} className={i === 0 ? "is-active" : undefined}>
                            <Ico id={icon} />
                            {t.phone.tabs[i]}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {[
                { cls: "st-1", depth: "1.3", icon: "userx", urgent: true },
                { cls: "st-2", depth: "0.8", icon: "file", color: "jaune" },
                { cls: "st-3", depth: "1.6", icon: "message" },
                { cls: "st-4", depth: "1", icon: "receipt", color: "vert" },
              ].map((s, i) => (
                <div key={s.cls} className={`st ${s.cls}`} data-depth={s.depth}>
                  <div className="st-in">
                    <div className="sticker">
                      <span
                        className={s.urgent ? "st-ico st-ico--urgent" : "st-ico"}
                        style={s.color ? c(s.color) : undefined}
                      >
                        <Ico id={s.icon} />
                      </span>
                      <span>
                        <b>{t.stickers[i][0]}</b>
                        <small>{t.stickers[i][1]}</small>
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              <div className="st st-pencil" data-depth="2" aria-hidden>
                <div className="st-in">
                  <div className="sticker sticker--art">
                    <svg viewBox="0 0 124 32" width="150">
                      <g stroke="#1E3A7B" strokeWidth="2.5" strokeLinejoin="round">
                        <path d="M16 5h78v22H16z" fill="#F4B400" />
                        <path d="M16 12.3h78M16 19.6h78" fill="none" strokeWidth="1.5" />
                        <path d="M16 5H8a5 5 0 0 0-5 5v12a5 5 0 0 0 5 5h8z" fill="#E86A9A" />
                        <path d="M94 5l26 11-26 11z" fill="#F5F1E8" />
                        <path d="M110 11.8l10 4.2-10 4.2z" fill="#1E3A7B" />
                      </g>
                    </svg>
                  </div>
                </div>
              </div>
              <div className="st st-plane" data-depth="2.4" aria-hidden>
                <div className="st-in">
                  <div className="sticker sticker--art">
                    <svg viewBox="0 0 120 80" width="104">
                      <path
                        d="M4 70c18-4 30-14 40-26"
                        fill="none"
                        stroke="#1E3A7B"
                        strokeWidth="2"
                        strokeDasharray="4 6"
                        strokeLinecap="round"
                      />
                      <g stroke="#1E3A7B" strokeWidth="2.5" strokeLinejoin="round">
                        <path d="M44 40 116 6 96 64 76 48z" fill="#fff" />
                        <path d="M116 6 76 48l-2 20 12-14" fill="#DCE5F3" />
                      </g>
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <a className="hero-scroll" href="#manifeste" aria-label={t.hero.scrollLabel}>
            <span>{t.hero.scroll}</span>
            <i />
          </a>
        </section>

        {/* ============ RUBAN ============ */}
        <div className="ribbons ribbons--single" aria-hidden>
          <div className="ribbon ribbon--a">
            <div className="ribbon-track">
              {ribbonGroup}
              {ribbonGroup}
            </div>
          </div>
        </div>

        {/* ============ MANIFESTE ============ */}
        <section className="manifesto" id="manifeste">
          <div className="container manifesto-inner">
            <p className="eyebrow" data-reveal>
              {t.manifesto.eyebrow}
            </p>
            <p className="manifesto-text">
              <EmText t={t.manifesto.text} />
            </p>
            <div className="manifesto-sign" data-reveal>
              <span className="logo" style={{ "--s": "26px" } as CSSProperties} aria-hidden>
                <span className="logo-mark">
                  <span className="logo-trait" />
                  <span className="logo-m">m</span>
                </span>
              </span>
              <span>{t.manifesto.sign}</span>
            </div>
          </div>
        </section>

        {/* ============ FONCTIONNALITÉS ============ */}
        <section className="features" id="fonctionnalites">
          <div className="container features-head">
            <p className="eyebrow" data-reveal>
              {t.features.eyebrow}
            </p>
            <h2 className="display" data-split>
              <EmText t={t.features.title} />
            </h2>
            <p className="lead" data-reveal>
              {t.features.lead}
            </p>
          </div>

          <div className="feat-stage">
            <div className="container feat-grid">
              <div className="feat-left">
                <div className="feat-rail" aria-hidden>
                  {t.features.chapters.map((ch, i) => (
                    <span key={ch.rail} className={i === 0 ? "rail-item is-active" : "rail-item"}>
                      <i />
                      {ch.rail}
                    </span>
                  ))}
                </div>

                {t.features.chapters.map((ch, i) => (
                  <article className="chapter" data-i={i} key={ch.title}>
                    <p className="ch-num ch-anim" dir="ltr">
                      <b>{`0${i + 1}`}</b> / 03
                    </p>
                    <h3 className="ch-title ch-anim">{ch.title}</h3>
                    <p className="ch-lead ch-anim">{ch.lead}</p>
                    <ul className="ch-list">
                      {ch.items.map(([title, body], k) => (
                        <li className="ch-item ch-anim" key={title}>
                          <span className="ch-ico" style={c(chapterIcons[i][k][1])}>
                            <Ico id={chapterIcons[i][k][0]} />
                          </span>
                          <div>
                            <h4>{title}</h4>
                            <p>{body}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>

              <div className="feat-right">
                <div className="feat-bignum" aria-hidden dir="ltr">
                  <span className="is-active">01</span>
                  <span>02</span>
                  <span>03</span>
                </div>
                <div className="feat-tabs" role="tablist" aria-label={t.features.tabsLabel}>
                  {t.features.chapters.map((ch, i) => (
                    <button
                      key={ch.tab}
                      type="button"
                      role="tab"
                      className={i === 0 ? "is-active" : undefined}
                      aria-selected={i === 0}
                      data-i={i}
                    >
                      {ch.tab}
                    </button>
                  ))}
                </div>
                <div className="phone feat-phone" role="img" aria-label={t.features.phoneLabel}>
                  <div className="screen">
                    <div className="notch" />
                    <div className="status" dir="ltr">
                      <span>10:05</span>
                      <span className="status-r">
                        <i />
                        <i />
                        <i />
                      </span>
                    </div>

                    {/* Écran 1 : appel */}
                    <div className="feat-screen fs-0">
                      <div className="app">
                        <div className="app-top">
                          <span className="app-back">{t.screens.roll.klass}</span>
                          <span className="app-chip">{t.screens.roll.chip}</span>
                        </div>
                        <p className="app-hello">{t.screens.roll.title}</p>
                        <p className="app-date">{t.screens.roll.sub}</p>
                        <ul className="roll">
                          {t.screens.roll.students.map((name, i) => (
                            <li key={name} className="roll-row" data-absent={i === 1 || i === 4 ? "" : undefined}>
                              <span className="av" style={c(avatars[i])}>
                                {initials(name)}
                              </span>
                              <b>{name}</b>
                              <span className="tog">
                                <i />
                              </span>
                            </li>
                          ))}
                        </ul>
                        <span className="app-btn roll-btn">{t.screens.roll.submit}</span>
                        <div className="canteen">
                          <p className="app-h">
                            <Ico id="utensils" />
                            {t.screens.roll.canteen}
                          </p>
                          <div className="canteen-days">
                            {t.screens.roll.days.map(([d, dish]) => (
                              <span key={d}>
                                <b>{d}</b>
                                {dish}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="app-toast roll-toast">
                          <Ico id="check" />
                          {t.screens.roll.toast}
                        </div>
                      </div>
                    </div>

                    {/* Écran 2 : notes */}
                    <div className="feat-screen fs-1">
                      <div className="app">
                        <div className="app-top">
                          <span className="app-back">{t.screens.grades.back}</span>
                          <span className="app-chip">{t.screens.grades.chip}</span>
                        </div>
                        <p className="app-hello">{t.screens.grades.who}</p>
                        <div className="avg">
                          <span>{t.screens.grades.average}</span>
                          <b dir="ltr">
                            <span className="avg-num">14,59</span>
                            <small>/20</small>
                          </b>
                        </div>
                        <ul className="grades">
                          {t.screens.grades.subjects.map(([name, coef], i) => (
                            <li
                              key={name}
                              style={
                                {
                                  ...c(["jaune", "vert", "violet", "orange"][i]),
                                  "--v": [0.8, 0.725, 0.65, 0.75][i],
                                } as CSSProperties
                              }
                            >
                              <span className="g-name">
                                {name}
                                <small>{coef}</small>
                              </span>
                              <span className="g-bar">
                                <i />
                              </span>
                              <b>{["16", "14,5", "13", "15"][i]}</b>
                            </li>
                          ))}
                        </ul>
                        <span className="app-btn app-btn--ghost">
                          <Ico id="filedown" />
                          {t.screens.grades.report}
                        </span>
                        <div className="hw">
                          <p className="app-h">
                            <Ico id="book" />
                            {t.screens.grades.homework}
                          </p>
                          {t.screens.grades.hw.map(([s, w, d], i) => (
                            <div className="hw-row" style={c(i === 0 ? "jaune" : "violet")} key={s}>
                              <b>{s}</b>
                              <span>{w}</span>
                              <em>{d}</em>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Écran 3 : messages */}
                    <div className="feat-screen fs-2">
                      <div className="app">
                        <div className="app-top">
                          <span className="app-back">{t.screens.messages.back}</span>
                          <span className="app-chip">{t.screens.messages.chip}</span>
                        </div>
                        <div className="msg msg--announce">
                          <p className="msg-from">
                            <span className="logo" style={{ "--s": "16px" } as CSSProperties} aria-hidden>
                              <span className="logo-mark">
                                <span className="logo-trait" />
                                <span className="logo-m">m</span>
                              </span>
                            </span>
                            {t.screens.messages.from}
                          </p>
                          <p>{t.screens.messages.announce}</p>
                          <div className="msg-photos">
                            {/* Les photos de l'école de démonstration. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/site/photo-s1.jpg" alt="" loading="lazy" />
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/site/photo-r1.jpg" alt="" loading="lazy" />
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/site/photo-s2.jpg" alt="" loading="lazy" />
                          </div>
                        </div>
                        <div className="msg msg--bubble">
                          <p className="msg-from">{t.screens.messages.teacher}</p>
                          <p>{t.screens.messages.teacherMsg}</p>
                        </div>
                        <div className="msg msg--me">
                          <p>{t.screens.messages.reply}</p>
                        </div>
                        <p className="app-h">
                          <Ico id="wallet" />
                          {t.screens.messages.payments}
                        </p>
                        <div className="pay">
                          <span className="pay-ico">
                            <Ico id="check" />
                          </span>
                          <span>
                            <b>{t.screens.messages.paid[0]}</b>
                            <small>{t.screens.messages.paid[1]}</small>
                          </span>
                          <em>{t.screens.messages.paid[2]}</em>
                        </div>
                        <div className="pay pay--next">
                          <span className="pay-ico">
                            <Ico id="receipt" />
                          </span>
                          <span>
                            <b>{t.screens.messages.next[0]}</b>
                            <small>{t.screens.messages.next[1]}</small>
                          </span>
                          <em>{t.screens.messages.next[2]}</em>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ SUR MESURE ============ */}
        <section className="adapt" id="sur-mesure">
          <div className="adapt-bg seyes" aria-hidden />
          <div className="container adapt-grid">
            <div className="adapt-copy">
              <p className="eyebrow" data-reveal>
                <Ico id="sliders" sm />
                {t.adapt.eyebrow}
              </p>
              <h2 className="display" data-split>
                <EmText t={t.adapt.title} />
              </h2>
              <p className="lead" data-reveal>
                {t.adapt.lead}
              </p>
              <div className="seg" role="radiogroup" aria-label={t.adapt.segLabel} data-reveal>
                <span className="seg-ind" aria-hidden />
                <button type="button" role="radio" aria-checked="false" data-type="creche">
                  {t.adapt.creche}
                </button>
                <button type="button" role="radio" aria-checked="true" className="is-active" data-type="ecole">
                  {t.adapt.ecole}
                </button>
              </div>
              <p className="adapt-count" data-reveal>
                <b className="adapt-num">{mods.length}</b> {t.adapt.active} <span>{t.adapt.hint}</span>
              </p>
            </div>

            <div className="modules" role="group" aria-label={t.adapt.modulesLabel}>
              {mods.map((m) => (
                <button key={m.key} type="button" className="mod" data-mod={m.key} aria-pressed="true">
                  <span className="mod-ico" style={c(m.color)}>
                    <Ico id={m.icon} />
                  </span>
                  <span className="mod-name">{t.adapt.modules[m.key]}</span>
                  <span className="sw">
                    <i />
                  </span>
                </button>
              ))}
              <a className="mod mod--add" href="/demo">
                <span className="mod-ico">
                  <Ico id="plus" />
                </span>
                <span className="mod-name">{t.adapt.more}</span>
              </a>
            </div>
          </div>
        </section>

        {/* ============ POUR QUI ============ */}
        <section className="roles" id="pour-qui">
          <div className="roles-track">
            <div className="role-intro">
              <p className="eyebrow" data-reveal>
                {t.roles.eyebrow}
              </p>
              <h2 className="display" data-split>
                <EmText t={t.roles.title} />
              </h2>
              <p className="lead" data-reveal>
                {t.roles.lead}
              </p>
              <p className="role-hint" data-reveal>
                <span>{t.roles.hint}</span>
                <Ico id="arrow" />
              </p>
            </div>

            <article className="role-panel role-panel--dark">
              <RoleText icon="dashboard" r={t.roles.director} />
              <div className="role-vignette">
                <div className="vg vg-dash">
                  <p className="vg-h">{t.roles.director.vgTitle}</p>
                  <div className="dash-grid">
                    <div className="dash-cell dash-cell--big">
                      <span>{t.roles.director.cells[0]}</span>
                      <b>155</b>
                    </div>
                    <div className="dash-cell dash-cell--urgent">
                      <span>{t.roles.director.cells[1]}</span>
                      <b>3</b>
                    </div>
                    <div className="dash-cell">
                      <span>{t.roles.director.cells[2]}</span>
                      <b>4</b>
                    </div>
                    <div className="dash-cell">
                      <span>{t.roles.director.cells[3]}</span>
                      <b>2</b>
                    </div>
                  </div>
                  <div className="dash-bars" aria-hidden>
                    {[0.55, 0.8, 0.62, 0.9, 0.7].map((h, i) => (
                      <i key={i} style={{ "--h": h } as CSSProperties} />
                    ))}
                  </div>
                  <p className="vg-foot">{t.roles.director.foot}</p>
                </div>
              </div>
            </article>

            <article className="role-panel">
              <RoleText icon="clipboard" r={t.roles.teacher} />
              <div className="role-vignette">
                <div className="vg">
                  <p className="vg-h">{t.roles.teacher.vgTitle}</p>
                  <div className="vg-input">
                    <span>{t.roles.teacher.exam}</span>
                  </div>
                  <ul className="vg-grades">
                    {t.roles.teacher.names.map((n, i) => (
                      <li key={n} className={i === 2 ? "is-typing" : undefined}>
                        <span>{n}</span>
                        <b>
                          {["15", "17,5", "16", "—"][i]}
                          {i === 2 && <i />}
                        </b>
                      </li>
                    ))}
                  </ul>
                  <span className="app-btn">{t.roles.teacher.save}</span>
                </div>
              </div>
            </article>

            <article className="role-panel">
              <RoleText icon="users" r={t.roles.parent} />
              <div className="role-vignette">
                <div className="vg">
                  <p className="vg-h">{t.roles.parent.vgTitle}</p>
                  <ol className="timeline">
                    {t.roles.parent.timeline.map(([h, s], i) => (
                      <li key={h} style={c(["cyan", "jaune", "violet", "vert"][i])}>
                        <em>{h}</em>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </article>

            <article className="role-panel">
              <RoleText icon="cap" r={t.roles.student} />
              <div className="role-vignette">
                <div className="vg">
                  <p className="vg-h">{t.roles.student.vgTitle}</p>
                  <ul className="todo">
                    {t.roles.student.todo.map(([s, w, d], i) => (
                      <li
                        key={s}
                        className={i === 0 ? "is-done" : i === 3 ? "todo--exam" : undefined}
                        style={i < 3 ? c(["vert", "jaune", "violet"][i]) : undefined}
                      >
                        <span className="todo-box">{i === 0 && <Ico id="check" />}</span>
                        <span>
                          <b>{s}</b>
                          {w}
                        </span>
                        <em>{d}</em>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          </div>
          <div className="roles-progress" aria-hidden>
            <i />
          </div>
        </section>

        {/* ============ COMMENT ÇA MARCHE ============ */}
        <section className="steps" id="comment">
          <div className="steps-bg seyes" aria-hidden />
          <div className="container">
            <div className="steps-head">
              <p className="eyebrow" data-reveal>
                {t.steps.eyebrow}
              </p>
              <h2 className="display" data-split>
                <EmText t={t.steps.title} />
              </h2>
            </div>

            <div className="steps-track">
              <svg className="steps-path" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden>
                <path d="M200 60 C 330 6, 470 114, 600 60 S 870 6, 1000 60" />
              </svg>
              <ol className="steps-list">
                <li className="step">
                  <span className="step-mark">1</span>
                  <h3>{t.steps.items[0][0]}</h3>
                  <p>{t.steps.items[0][1]}</p>
                  <div className="step-vis vg">
                    <ul className="check">
                      {t.steps.checklist.map((l) => (
                        <li key={l}>
                          <span className="todo-box">
                            <Ico id="check" />
                          </span>
                          {l}
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
                <li className="step">
                  <span className="step-mark">2</span>
                  <h3>{t.steps.items[1][0]}</h3>
                  <p>{t.steps.items[1][1]}</p>
                  <div className="step-vis ticket">
                    <span className="ticket-h">
                      <Ico id="key" />
                      {t.steps.ticket}
                    </span>
                    <span className="ticket-code" dir="ltr">
                      <b>7K4</b>
                      <b>P2MA</b>
                    </span>
                    <span className="ticket-foot">{t.steps.ticketFoot}</span>
                  </div>
                </li>
                <li className="step">
                  <span className="step-mark">3</span>
                  <h3>{t.steps.items[2][0]}</h3>
                  <p>{t.steps.items[2][1]}</p>
                  <div className="step-vis notif-card">
                    <span className="notif-ico">
                      <Ico id="bell" />
                    </span>
                    <span>
                      <b>Madrasati</b>
                      <small>{t.steps.notifText}</small>
                    </span>
                    <em>{t.steps.notifWhen}</em>
                  </div>
                </li>
              </ol>
            </div>
          </div>
        </section>

        {/* ============ CHIFFRES ============ */}
        <section className="figures" aria-label={t.figures.label}>
          <div className="container figures-grid figures-grid--3">
            {t.figures.items.map(([n, label]) => (
              <div className="fig" key={label}>
                <b dir="ltr">
                  <span data-count={n}>{n}</span>
                </b>
                <span>{label}</span>
              </div>
            ))}
            <div className="fig fig--stamp">
              <b dir="ltr">
                0<small>{t.figures.currency}</small>
              </b>
              <span>{t.figures.free}</span>
            </div>
          </div>
        </section>

        {/* ============ FERMETURE ============ */}
        <section className="closing" id="essai">
          <div className="closing-panel">
            <div className="closing-lines seyes-dark" aria-hidden />
            <div className="closing-margin" aria-hidden />
            <div className="container closing-inner">
              <span data-reveal style={{ display: "inline-block" }}>
                <LogoInline dark size={46} label="Madrasati — مدرستي" />
              </span>
              <h2 className="display display--xl" data-split>
                <EmText t={t.closing.title} />
              </h2>
              <p className="lead" data-reveal>
                {t.closing.lead}
              </p>
              <div className="closing-ctas" data-reveal>
                <a className="btn btn-cream magnetic" href="/demo">
                  {t.nav.trialLong} <Ico id="arrow" className="btn-arrow" />
                </a>
                <a className="btn btn-outline-cream" href={account.href}>
                  {account.label}
                </a>
              </div>
              <p className="closing-social" data-reveal>
                {t.closing.social[0]}{" "}
                <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer">
                  <Ico id="facebook" sm />
                  Facebook
                </a>{" "}
                {t.closing.social[1]}{" "}
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
                  <Ico id="instagram" sm />
                  Instagram
                </a>
                .
              </p>
            </div>

            <footer className="footer">
              <div className="container footer-row">
                <nav className="footer-links" aria-label={t.footer.label}>
                  <a href="#fonctionnalites">{t.nav.features}</a>
                  <a href="#pour-qui">{t.nav.who}</a>
                  <a href="#comment">{t.nav.how}</a>
                  <a href={account.href}>{account.label}</a>
                </nav>
                <div className="footer-social">
                  <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                    <Ico id="instagram" />
                  </a>
                  <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                    <Ico id="facebook" />
                  </a>
                </div>
              </div>
              <div className="footer-word" aria-hidden dir="ltr">
                madrasati
              </div>
              <div className="container footer-legal">
                <span>
                  © {year} Madrasati · {t.footer.legal}
                </span>
                <span lang="ar" dir="rtl">
                  مدرستي
                </span>
              </div>
            </footer>
          </div>
        </section>
      </main>

      <div className="toast" role="status" aria-live="polite" />
      <SiteMotion />
    </div>
  );
}

function RoleText({
  icon,
  r,
}: {
  icon: string;
  r: { tag: string; title: string; desc: string; list: string[] };
}) {
  return (
    <div className="role-text">
      <p className="role-tag role-anim">
        <Ico id={icon} />
        {r.tag}
      </p>
      <h3 className="role-title role-anim">{r.title}</h3>
      <p className="role-desc role-anim">{r.desc}</p>
      <ul className="role-list role-anim">
        {r.list.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

/** Icônes lucide, déclarées une fois et appelées par <use href="#i-…">. */
function Sprite() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></symbol>
        <symbol id="i-check" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></symbol>
        <symbol id="i-calendar" viewBox="0 0 24 24"><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M8 2v4" /><path d="M16 2v4" /><path d="M3 10h18" /><path d="M8 14h.01" /><path d="M12 14h.01" /><path d="M16 14h.01" /><path d="M8 18h.01" /><path d="M12 18h.01" /><path d="M16 18h.01" /></symbol>
        <symbol id="i-userx" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="m17 8 5 5" /><path d="m22 8-5 5" /></symbol>
        <symbol id="i-usercheck" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="m16 11 2 2 4-4" /></symbol>
        <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="5" /><path d="M20 21a8 8 0 0 0-16 0" /></symbol>
        <symbol id="i-utensils" viewBox="0 0 24 24"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" /><path d="M7 2v20" /><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" /></symbol>
        <symbol id="i-book" viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></symbol>
        <symbol id="i-file" viewBox="0 0 24 24"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" /></symbol>
        <symbol id="i-filedown" viewBox="0 0 24 24"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M12 18v-6" /><path d="m9 15 3 3 3-3" /></symbol>
        <symbol id="i-message" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></symbol>
        <symbol id="i-images" viewBox="0 0 24 24"><path d="M18 22H4a2 2 0 0 1-2-2V6" /><path d="m22 13-1.3-1.3a2.4 2.4 0 0 0-3.4 0L11 18" /><circle cx="12" cy="8" r="2" /><rect width="16" height="16" x="6" y="2" rx="2" /></symbol>
        <symbol id="i-wallet" viewBox="0 0 24 24"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" /><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" /></symbol>
        <symbol id="i-bell" viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></symbol>
        <symbol id="i-school" viewBox="0 0 24 24"><path d="m4 6 8-4 8 4" /><path d="m18 10 4 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8l4-2" /><path d="M14 22v-4a2 2 0 0 0-4 0v4" /><path d="M18 5v17" /><path d="M6 5v17" /><circle cx="12" cy="9" r="2" /></symbol>
        <symbol id="i-dashboard" viewBox="0 0 24 24"><rect width="7" height="9" x="3" y="3" rx="1" /><rect width="7" height="5" x="14" y="3" rx="1" /><rect width="7" height="9" x="14" y="12" rx="1" /><rect width="7" height="5" x="3" y="16" rx="1" /></symbol>
        <symbol id="i-clipboard" viewBox="0 0 24 24"><rect width="8" height="4" x="8" y="2" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="m9 14 2 2 4-4" /></symbol>
        <symbol id="i-users" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></symbol>
        <symbol id="i-cap" viewBox="0 0 24 24"><path d="M22 10v6" /><path d="M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></symbol>
        <symbol id="i-key" viewBox="0 0 24 24"><path d="M2.6 17.4A2 2 0 0 0 2 18.8V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.2a2 2 0 0 0 1.4-.6l.8-.8a6.5 6.5 0 1 0-4-4z" /><circle cx="16.5" cy="7.5" r="1" /></symbol>
        <symbol id="i-sliders" viewBox="0 0 24 24"><path d="M21 4h-7" /><path d="M10 4H3" /><path d="M21 12h-9" /><path d="M8 12H3" /><path d="M21 20h-5" /><path d="M12 20H3" /><path d="M14 2v4" /><path d="M8 10v4" /><path d="M16 18v4" /></symbol>
        <symbol id="i-plus" viewBox="0 0 24 24"><path d="M5 12h14" /><path d="M12 5v14" /></symbol>
        <symbol id="i-chevron" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></symbol>
        <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></symbol>
        <symbol id="i-x" viewBox="0 0 24 24"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></symbol>
        <symbol id="i-receipt" viewBox="0 0 24 24"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" /><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" /><path d="M12 17.5v-11" /></symbol>
        <symbol id="i-instagram" viewBox="0 0 24 24"><rect width="20" height="20" x="2" y="2" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><path d="M17.5 6.5h.01" /></symbol>
        <symbol id="i-facebook" viewBox="0 0 24 24"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></symbol>
      </defs>
    </svg>
  );
}
