"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
// Le style du site, importé ici (composant client) et non dans page.tsx :
// en Next 14, une feuille globale importée par la page serveur cassait le
// chargement des composants client de cette page (« reading 'call' »).
import "@/app/site.css";

/**
 * Les animations du site public (GSAP + ScrollTrigger + SplitText + Lenis),
 * portées depuis la maquette « Madrasati 2 ».
 *
 * Ne rend rien : agit sur le balisage serveur de <Landing>, dans le seul
 * conteneur `#mz-root`. TOUT ce qui est posé ici est défait au démontage
 * (contexte GSAP, Lenis, tickers, écouteurs, blocage du défilement) : en
 * quittant la page pour /login, rien ne doit continuer de tourner ni bloquer
 * le défilement de l'application.
 *
 * L'intro (logo qui se dessine) ne se joue qu'une fois par session : la
 * revoir à chaque retour sur l'accueil deviendrait une attente.
 */
export function SiteMotion() {
  useEffect(() => {
    const root = document.getElementById("mz-root");
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger, SplitText);

    const html = document.documentElement;
    const disposers: (() => void)[] = [];
    const on = <K extends keyof HTMLElementEventMap>(
      el: EventTarget,
      ev: K | string,
      fn: (e: any) => void, // eslint-disable-line @typescript-eslint/no-explicit-any
    ) => {
      el.addEventListener(ev, fn);
      disposers.push(() => el.removeEventListener(ev, fn));
    };
    const tick = (fn: gsap.TickerCallback) => {
      gsap.ticker.add(fn);
      disposers.push(() => gsap.ticker.remove(fn));
    };

    const $ = <T extends Element = HTMLElement>(s: string, c: ParentNode = root) => c.querySelector<T>(s);
    const $$ = <T extends Element = HTMLElement>(s: string, c: ParentNode = root) =>
      Array.from(c.querySelectorAll<T>(s));

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = matchMedia("(pointer: fine)").matches;
    const rtl = html.getAttribute("dir") === "rtl";
    let introSeen = false;
    try {
      introSeen = sessionStorage.getItem("mz-intro") === "1";
    } catch {
      /* navigation privée */
    }

    let lenis: Lenis | null = null;
    let cancelled = false;
    let ctx: gsap.Context | null = null;

    const lockScroll = (lock: boolean) => {
      html.style.overflow = lock ? "hidden" : "";
    };

    function bareFallback() {
      root!.classList.remove("is-loading");
      $(".loader")?.remove();
      $(".loader-logo")?.remove();
      const navLogo = $(".nav-logo .logo");
      if (navLogo) navLogo.style.opacity = "1";
      lockScroll(false);
    }

    function scrollToTarget(target: number | HTMLElement) {
      if (lenis) {
        lenis.scrollTo(target, { duration: 1.4 });
        return;
      }
      if (target === 0) window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      else (target as HTMLElement).scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }

    /* ---------- Navigation ---------- */
    let menuTl: gsap.core.Timeline | null = null;
    const burger = $<HTMLButtonElement>(".burger");

    function openMenu() {
      if (!burger || !menuTl) return;
      root!.classList.add("menu-open");
      burger.setAttribute("aria-expanded", "true");
      burger.setAttribute("aria-label", burger.dataset.labelClose ?? "");
      $("use", burger)?.setAttribute("href", "#i-x");
      $(".mmenu")?.setAttribute("aria-hidden", "false");
      $(".nav")?.classList.remove("is-hidden");
      lenis?.stop();
      lockScroll(true);
      menuTl.timeScale(1).play();
    }
    function closeMenu() {
      if (!burger || !menuTl || !root!.classList.contains("menu-open")) return;
      root!.classList.remove("menu-open");
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", burger.dataset.labelOpen ?? "");
      $("use", burger)?.setAttribute("href", "#i-menu");
      $(".mmenu")?.setAttribute("aria-hidden", "true");
      menuTl.timeScale(1.6).reverse();
      lenis?.start();
      lockScroll(false);
    }

    function setupNav() {
      const nav = $(".nav");
      const bar = $(".progress span");
      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate(self) {
          const y = self.scroll();
          nav?.classList.toggle("is-scrolled", y > 10);
          if (!root!.classList.contains("menu-open")) {
            nav?.classList.toggle("is-hidden", self.direction === 1 && y > 320);
          }
          if (bar) gsap.set(bar, { scaleX: self.progress });
        },
      });
      $$<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
        on(a, "click", (e: MouseEvent) => {
          const id = a.getAttribute("href")!;
          const target = id === "#top" ? 0 : $(id);
          if (target === null) return;
          e.preventDefault();
          closeMenu();
          scrollToTarget(target);
        }),
      );
    }

    function setupMenu() {
      const menu = $(".mmenu");
      if (!burger || !menu) return;
      menuTl = gsap
        .timeline({ paused: true, defaults: { ease: "expo.out" } })
        .set(menu, { visibility: "visible" })
        .fromTo(
          menu,
          { clipPath: "inset(0% 0% 100% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "expo.inOut" },
        )
        .from($$(".mmenu-links a"), { yPercent: 60, autoAlpha: 0, stagger: 0.06, duration: 0.8 }, "-=0.35")
        .from($(".mmenu-foot"), { y: 20, autoAlpha: 0, duration: 0.6 }, "-=0.6");
      on(burger, "click", () => (root!.classList.contains("menu-open") ? closeMenu() : openMenu()));
      on(document, "keydown", (e: KeyboardEvent) => {
        if (e.key === "Escape") closeMenu();
      });
    }

    /* ---------- Textes ---------- */
    function setupSplits() {
      $$("[data-split]").forEach((el) => {
        SplitText.create(el, {
          type: "lines",
          linesClass: "ln",
          mask: "lines",
          autoSplit: true,
          onSplit(self) {
            return gsap.from(self.lines, {
              yPercent: 115,
              rotate: 2,
              duration: 1.2,
              stagger: 0.1,
              ease: "expo.out",
              scrollTrigger: { trigger: el, start: "top 86%", once: true },
            });
          },
        });
      });
    }

    function setupReveals() {
      $$("[data-reveal]").forEach((el) => {
        gsap.from(el, {
          y: 36,
          autoAlpha: 0,
          duration: 1.1,
          ease: "expo.out",
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        });
      });
    }

    function setupManifesto() {
      const el = $(".manifesto-text");
      if (!el) return;
      const split = SplitText.create(el, { type: "words" });
      gsap.fromTo(
        split.words,
        { opacity: 0.13 },
        {
          opacity: 1,
          stagger: 0.1,
          ease: "none",
          scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 50%", scrub: true },
        },
      );
    }

    /* ---------- Hero ---------- */
    let heroWords: Element[] = [];
    function prepHero() {
      const title = $(".hero-title");
      if (title) heroWords = SplitText.create(title, { type: "words", wordsClass: "w", mask: "words" }).words;
      const scribble = $<SVGPathElement>(".scribble path");
      if (scribble) {
        scribble.setAttribute("pathLength", "1");
        gsap.set(scribble, { strokeDasharray: 1, strokeDashoffset: 1 });
      }
    }

    function heroIn() {
      const tl = gsap.timeline();
      tl.from($(".hero-bg"), { autoAlpha: 0, duration: 1.4, ease: "power2.out" }, 0)
        .from($(".hero-margin"), { scaleY: 0, transformOrigin: "50% 0%", duration: 1.5, ease: "expo.inOut" }, 0)
        .from(
          $$(".nav-links a, .nav-actions > *"),
          { y: -18, autoAlpha: 0, duration: 0.8, stagger: 0.05, ease: "power3.out" },
          0.35,
        )
        .from($(".hero-eyebrow"), { y: 20, autoAlpha: 0, duration: 0.8, ease: "power3.out" }, 0.15)
        .from(heroWords, { yPercent: 115, rotate: 5, duration: 1.15, stagger: 0.055, ease: "expo.out" }, 0.2)
        .to($(".scribble path"), { strokeDashoffset: 0, duration: 0.9, ease: "power2.inOut" }, 0.95)
        .from($(".hero-lead"), { y: 24, autoAlpha: 0, duration: 0.9, ease: "power3.out" }, 0.6)
        .from(
          $$(".hero-ctas > *"),
          { y: 24, autoAlpha: 0, scale: 0.94, duration: 0.8, stagger: 0.08, ease: "back.out(1.8)" },
          0.75,
        )
        .from($(".hero-note"), { autoAlpha: 0, y: 10, duration: 0.6 }, 0.95)
        .from($(".hero-phone-wrap"), { yPercent: 28, rotate: 9, autoAlpha: 0, duration: 1.6, ease: "expo.out" }, 0.3)
        .from(
          $$(".sticker"),
          {
            scale: 0,
            autoAlpha: 0,
            rotate: (i: number) => (i % 2 ? 18 : -18),
            duration: 0.9,
            stagger: 0.1,
            ease: "back.out(2)",
          },
          0.95,
        )
        .from($(".hero-scroll"), { autoAlpha: 0, y: 10, duration: 0.6 }, 1.4)
        .add(() => {
          startStickerFloat();
          startPhoneLoop();
        }, 1.7);
      return tl;
    }

    // Boucles infinies du hero : mises en pause dès que le hero sort de
    // l'écran (setupHeroScroll), pour ne pas calculer ce que personne ne voit.
    const heroLoops: (gsap.core.Tween | gsap.core.Timeline)[] = [];
    let heroVisible = true;

    function startStickerFloat() {
      if (!matchMedia("(min-width: 1024px)").matches) return;
      $$(".sticker:not(.sticker--art)").forEach((s, i) => {
        const tw = gsap.to(s, {
          y: i % 2 ? -9 : 9,
          rotation: i % 2 ? 1.5 : -1.5,
          duration: 2.4 + i * 0.35,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        });
        heroLoops.push(tw);
        if (!heroVisible) tw.pause();
      });
    }

    function startPhoneLoop() {
      const notif = $(".hero-phone .notif");
      if (!notif) return;
      let msgs: { t: string; s: string; badge: "devoirs" | "messages" }[] = [];
      try {
        msgs = JSON.parse(notif.dataset.notifs ?? "[]");
      } catch {
        return;
      }
      if (!msgs.length) return;
      const base = { devoirs: 3, messages: 2 };
      const counts = { ...base };
      let i = 0;
      // scaleX plutôt que width : une largeur animée repeint la ligne à
      // chaque image, une échelle non.
      const bar = $(".hero-phone .tt-progress i");
      if (bar) {
        gsap.set(bar, { width: "100%", transformOrigin: rtl ? "100% 50%" : "0% 50%" });
        heroLoops.push(gsap.fromTo(bar, { scaleX: 0.18 }, { scaleX: 0.88, duration: 16, ease: "none", repeat: -1 }));
      }
      const show = () => {
        const m = msgs[i++ % msgs.length];
        const b = $("b", notif);
        const s = $("small", notif);
        if (b) b.textContent = m.t;
        if (s) s.textContent = m.s;
        gsap
          .timeline()
          .fromTo(
            notif,
            { yPercent: -150, autoAlpha: 0 },
            { yPercent: 0, autoAlpha: 1, duration: 0.7, ease: "back.out(1.6)" },
          )
          .add(() => {
            const badge = $(`.hero-phone [data-badge="${m.badge}"]`);
            if (!badge) return;
            counts[m.badge] = counts[m.badge] >= base[m.badge] + 3 ? base[m.badge] : counts[m.badge] + 1;
            badge.textContent = String(counts[m.badge]);
            gsap.fromTo(badge, { scale: 1.6 }, { scale: 1, duration: 0.6, ease: "back.out(3)" });
          }, 0.3)
          .to(notif, { yPercent: -150, autoAlpha: 0, duration: 0.5, ease: "power3.in" }, "+=2.4");
      };
      show();
      const loop = gsap.delayedCall(4.8, () => {
        if (heroVisible) show();
        loop.restart(true);
      });
    }

    function setupHeroScroll() {
      ScrollTrigger.create({
        trigger: $(".hero"),
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          heroVisible = self.isActive;
          heroLoops.forEach((tw) => (self.isActive ? tw.resume() : tw.pause()));
        },
      });
      const tl = gsap.timeline({
        scrollTrigger: { trigger: $(".hero"), start: "top top", end: "bottom top", scrub: true },
      });
      // v51 : seuls le texte et le téléphone bougent au défilement. Le fond
      // ligné (un calque grand comme l'écran) et chaque autocollant suivaient
      // aussi : c'était autant de calques à recomposer à chaque image.
      tl.to($(".hero-copy"), { y: -110, autoAlpha: 0.15, ease: "none" }, 0)
        .to($(".hero-phone-par"), { y: -150, rotation: -5, ease: "none" }, 0);
      $$(".st").forEach((el) => tl.to(el, { y: -120, ease: "none" }, 0));

      // Plus de parallaxe à la souris (v51) : six autocollants suivis à
      // chaque mouvement faisaient ramer le hero sur les machines modestes.
    }

    /* ---------- Intro ---------- */
    function finishIntro() {
      const navLogo = $(".nav-logo .logo");
      if (navLogo) gsap.set(navLogo, { opacity: 1 });
      $(".loader-logo")?.remove();
      $(".loader")?.remove();
      root!.classList.remove("is-loading");
      lockScroll(false);
      lenis?.start();
      ScrollTrigger.refresh();
      try {
        sessionStorage.setItem("mz-intro", "1");
      } catch {
        /* rien */
      }
    }

    function intro() {
      const loader = $(".loader");
      const lLogo = $(".loader-logo");
      const navLogo = $(".nav-logo .logo");
      if (!loader || !lLogo || !navLogo || introSeen) {
        finishIntro();
        heroIn();
        return;
      }
      // Le logo de l'intro part de la place exacte du logo de la barre (FLIP).
      const r = navLogo.getBoundingClientRect();
      const sc = innerWidth < 640 ? 1.7 : 2.4;
      gsap.set(lLogo, {
        left: r.left,
        top: r.top,
        x: innerWidth / 2 - (r.left + r.width / 2),
        y: innerHeight / 2 - (r.top + r.height / 2),
        scale: sc,
        transformOrigin: "50% 50%",
        // Révélé seulement une fois centré (il est caché par site.css).
        visibility: "visible",
      });
      const mark = $(".logo-mark", lLogo);
      const m = $(".logo-m", lLogo);
      const trait = $(".logo-trait", lLogo);
      const fr = $(".logo-fr", lLogo);
      const chars = fr ? SplitText.create(fr, { type: "chars", mask: "chars" }).chars : [];

      const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
      tl.from(
        $$(".loader-lines i"),
        { scaleX: 0, transformOrigin: "0% 50%", duration: 1.2, stagger: 0.05, ease: "power3.inOut" },
        0,
      )
        .from($(".loader-margin"), { scaleY: 0, transformOrigin: "50% 0%", duration: 1.1, ease: "power3.inOut" }, 0.1)
        // Le masque descend 12 % sous le carré : à 0 %, il coupait la tranche.
        .fromTo(mark, { clipPath: "inset(100% 0% -12% 0%)" }, { clipPath: "inset(0% 0% -12% 0%)", duration: 0.9 }, 0.35)
        .from(trait, { scaleY: 0, transformOrigin: "50% 0%", duration: 0.7, ease: "power3.inOut" }, 0.6)
        .from(m, { yPercent: 130, duration: 0.8 }, 0.7)
        .from(chars, { yPercent: 110, duration: 0.8, stagger: 0.035 }, 0.75)
        .from($(".logo-ar", lLogo), { autoAlpha: 0, y: 8, duration: 0.6 }, 1.05)
        .add(() => lLogo.classList.add("dot-in"), 1.05)
        .addLabel("out", "+=0.35")
        .to(loader, { clipPath: "inset(100% 0% 0% 0%)", duration: 1.1, ease: "expo.inOut" }, "out")
        .to(lLogo, { x: 0, y: 0, scale: 1, duration: 1.1, ease: "expo.inOut" }, "out")
        .to(mark, { backgroundColor: "#1E3A7B", boxShadow: "0 2.4px 0 #14295A", duration: 0.7, ease: "power2.inOut" }, "out+=0.25")
        .to(m, { color: "#F5F1E9", duration: 0.7, ease: "power2.inOut" }, "out+=0.25")
        .to($$(".logo-fr, .logo-ar", lLogo), { color: "#1E3A7B", duration: 0.7, ease: "power2.inOut" }, "out+=0.25")
        .add(heroIn(), "out+=0.35")
        .add(finishIntro, "out+=1.12");
    }

    /* ---------- Ruban ---------- */
    function setupMarquee() {
      const wrap = gsap.utils.wrap(0, 50);
      const rbs = $$(".ribbon").map((rb) => ({
        track: $(".ribbon-track", rb)!,
        dir: rb.classList.contains("ribbon--a") ? -1 : 1,
        x: Math.random() * 50,
      }));
      if (!rbs.length) return;
      rbs.forEach((r) => {
        r.track.style.transform = `translate3d(${-r.x}%,0,0)`;
      });
      let base = 1;
      let boost = 0;
      let active = false;
      ScrollTrigger.create({
        trigger: $(".ribbons"),
        start: "top bottom",
        end: "bottom top",
        onToggle: (s) => {
          active = s.isActive;
        },
        onUpdate: (s) => {
          base = s.direction;
          boost = Math.min(Math.abs(s.getVelocity()) / 220, 6);
        },
      });
      tick((_t, dt) => {
        if (!active) return;
        boost *= 0.93;
        const sp = base * (1 + boost) * dt * 0.0032;
        rbs.forEach((r) => {
          r.x = wrap(r.x + r.dir * sp);
          r.track.style.transform = `translate3d(${-r.x}%,0,0)`;
        });
      });
      gsap.fromTo(
        $(".ribbon--a"),
        { rotation: -2 },
        {
          rotation: 1,
          ease: "none",
          scrollTrigger: { trigger: $(".ribbons"), start: "top bottom", end: "bottom top", scrub: true },
        },
      );
    }

    /* ---------- Fonctionnalités (épinglé : le téléphone change d'écran) ---------- */
    function setupFeatures() {
      const chapters = $$(".chapter");
      const screens = $$(".feat-screen");
      const rails = $$(".rail-item");
      const nums = $$(".feat-bignum span");
      const tabs = $$<HTMLButtonElement>(".feat-tabs button");
      if (!chapters.length || !screens.length) return;

      const anims = reduce ? [null, null, null] : [buildRoll(), buildGrades(), buildMsgs()];
      let current = -1;

      function activate(i: number) {
        if (i === current) return;
        current = i;
        anims.forEach((a, k) => {
          if (a && k !== i) a.pause(0);
        });
        anims[i]?.restart();
        rails.forEach((r, k) => {
          r.classList.toggle("is-active", k === i);
          r.classList.toggle("is-done", k < i);
        });
        nums.forEach((n, k) => {
          const isOn = k === i;
          if (n.classList.contains("is-active") !== isOn && !reduce) {
            if (isOn) gsap.fromTo(n, { yPercent: 30, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, ease: "expo.out" });
            else gsap.fromTo(n, { opacity: 1 }, { opacity: 0, duration: 0.4 });
          }
          n.classList.toggle("is-active", isOn);
        });
        tabs.forEach((tab, k) => {
          tab.classList.toggle("is-active", k === i);
          tab.setAttribute("aria-selected", String(k === i));
        });
      }

      function showScreen(i: number, from: number) {
        gsap.set(screens, { zIndex: 1 });
        gsap.set(screens[from], { zIndex: 2 });
        gsap.fromTo(
          screens[i],
          { zIndex: 3, clipPath: "inset(100% 0% 0% 0%)", scale: 1, autoAlpha: 1 },
          { clipPath: "inset(0% 0% 0% 0%)", duration: reduce ? 0 : 0.7, ease: "power3.inOut" },
        );
      }

      ScrollTrigger.create({
        trigger: $(".feat-phone"),
        start: "top 80%",
        once: true,
        onEnter: () => {
          if (current === -1) activate(0);
        },
      });

      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        if (reduce) return;
        gsap.set(chapters.slice(1), { autoAlpha: 0 });
        const tl: gsap.core.Timeline = gsap.timeline({
          scrollTrigger: {
            trigger: $(".feat-stage"),
            start: "top top",
            end: "+=260%",
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
            snap: { snapTo: "labelsDirectional", duration: { min: 0.25, max: 0.7 }, delay: 0.05, ease: "power2.inOut" },
            onUpdate: () => {
              const t = tl.time();
              activate(t < 0.55 ? 0 : t < 1.55 ? 1 : 2);
            },
          },
        });
        tl.addLabel("c0", 0);
        for (let i = 1; i < 3; i++) {
          const s = i - 1;
          tl.to($$(".ch-anim", chapters[i - 1]), { y: -40, autoAlpha: 0, stagger: 0.03, duration: 0.35, ease: "power2.in" }, s)
            .set(chapters[i - 1], { autoAlpha: 0 }, s + 0.45)
            .set(chapters[i], { autoAlpha: 1 }, s + 0.45)
            .fromTo(
              $$(".ch-anim", chapters[i]),
              { y: 50, autoAlpha: 0 },
              { y: 0, autoAlpha: 1, stagger: 0.04, duration: 0.4, ease: "power3.out" },
              s + 0.5,
            )
            .fromTo(
              screens[i],
              { clipPath: "inset(100% 0% 0% 0%)" },
              { clipPath: "inset(0% 0% 0% 0%)", duration: 0.6, ease: "power3.inOut" },
              s + 0.25,
            )
            .to(screens[i - 1], { scale: 0.9, autoAlpha: 0.3, duration: 0.6, ease: "power3.inOut" }, s + 0.25)
            .addLabel("c" + i, i);
        }
        tl.to({}, { duration: 0.4 }, 2).addLabel("end", 2.4);
        gsap.fromTo(
          $(".feat-phone"),
          { y: 60 },
          { y: -30, ease: "none", scrollTrigger: { trigger: $(".feat-stage"), start: "top bottom", end: "top top", scrub: true } },
        );
      });

      mm.add("(max-width: 1023px)", () => {
        let shown = 0;
        const onTab = (e: Event) => {
          const i = Number((e.currentTarget as HTMLElement).dataset.i);
          if (i === shown) return;
          showScreen(i, shown);
          shown = i;
          activate(i);
        };
        tabs.forEach((tab) => tab.addEventListener("click", onTab));
        if (!reduce) {
          chapters.forEach((ch) =>
            gsap.from($$(".ch-anim", ch), {
              y: 40,
              autoAlpha: 0,
              stagger: 0.07,
              duration: 0.9,
              ease: "expo.out",
              scrollTrigger: { trigger: ch, start: "top 82%", once: true },
            }),
          );
        }
        return () => tabs.forEach((tab) => tab.removeEventListener("click", onTab));
      });

      function buildRoll() {
        const rows = $$(".fs-0 .roll-row[data-absent]");
        const btn = $(".fs-0 .roll-btn");
        const toast = $(".fs-0 .roll-toast");
        return gsap
          .timeline({ paused: true })
          .call(() => rows.forEach((r) => r.classList.remove("is-absent")), undefined, 0.01)
          .set(toast, { autoAlpha: 0, y: 20 }, 0.01)
          .call(() => rows[0]?.classList.add("is-absent"), undefined, 0.8)
          .call(() => rows[1]?.classList.add("is-absent"), undefined, 1.4)
          .to(btn, { scale: 0.94, duration: 0.12, yoyo: true, repeat: 1, ease: "power2.inOut" }, 2.1)
          .to(toast, { autoAlpha: 1, y: 0, duration: 0.5, ease: "back.out(1.7)" }, 2.35)
          .to(toast, { autoAlpha: 0, y: -10, duration: 0.4 }, 4.8);
      }
      function buildGrades() {
        const bars = $$(".fs-1 .g-bar i");
        const num = $(".fs-1 .avg-num");
        const o = { v: 0 };
        return gsap
          .timeline({ paused: true })
          .fromTo(bars, { scaleX: 0 }, { scaleX: 1, duration: 1, stagger: 0.1, ease: "expo.out" }, 0.25)
          .fromTo(
            o,
            { v: 0 },
            {
              v: 14.59,
              duration: 1.4,
              ease: "power3.out",
              onUpdate: () => {
                if (num) num.textContent = o.v.toFixed(2).replace(".", ",");
              },
            },
            0.25,
          );
      }
      function buildMsgs() {
        return gsap
          .timeline({ paused: true })
          .fromTo(
            $$(".fs-2 .msg, .fs-2 .pay, .fs-2 .app-h"),
            { y: 18, autoAlpha: 0 },
            { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.12, ease: "back.out(1.5)" },
            0.2,
          );
      }
    }

    /* ---------- Sur mesure (modules à activer) ---------- */
    function setupAdapt() {
      const mods = $$<HTMLButtonElement>(".mod[data-mod]");
      const btns = $$<HTMLButtonElement>(".seg button");
      const ind = $(".seg-ind");
      const numEl = $(".adapt-num");
      if (!mods.length || !btns.length || !ind || !numEl) return;
      // Les préréglages réels de la console (lib/modules.ts) : une crèche
      // n'a ni devoirs, ni notes, ni examens.
      const presets: Record<string, string[]> = { creche: ["devoirs", "notes", "examens"], ecole: [] };
      let touched = false;

      const moveInd = (b: HTMLElement | null, instant?: boolean) => {
        if (!b) return;
        // offsetLeft est mesuré depuis la gauche, y compris en arabe.
        gsap.to(ind, { x: b.offsetLeft, width: b.offsetWidth, duration: instant ? 0 : 0.55, ease: "expo.out" });
      };
      const placeInd = () => moveInd($(".seg button.is-active"), true);
      placeInd();
      ScrollTrigger.addEventListener("refresh", placeInd);
      disposers.push(() => ScrollTrigger.removeEventListener("refresh", placeInd));

      function count() {
        const n = mods.filter((m) => !m.classList.contains("is-off")).length;
        const o = { v: Number(numEl!.textContent) };
        gsap.to(o, {
          v: n,
          duration: 0.5,
          ease: "power2.out",
          onUpdate: () => {
            numEl!.textContent = String(Math.round(o.v));
          },
        });
        if (!reduce) gsap.fromTo(numEl, { scale: 1.35 }, { scale: 1, duration: 0.6, ease: "back.out(3)" });
      }
      function setMod(m: HTMLElement, isOn: boolean) {
        m.classList.toggle("is-off", !isOn);
        m.setAttribute("aria-pressed", String(isOn));
        if (!reduce) gsap.fromTo(m, { scale: 0.96 }, { scale: 1, duration: 0.5, ease: "back.out(3)" });
      }
      function choose(b: HTMLButtonElement) {
        btns.forEach((x) => {
          x.classList.toggle("is-active", x === b);
          x.setAttribute("aria-checked", String(x === b));
        });
        moveInd(b);
        const off = presets[b.dataset.type ?? ""] ?? [];
        let k = 0;
        mods.forEach((m) => {
          const isOn = !off.includes(m.dataset.mod ?? "");
          if (m.classList.contains("is-off") === isOn) gsap.delayedCall(k++ * 0.09, () => setMod(m, isOn));
        });
        gsap.delayedCall(k * 0.09 + 0.05, count);
      }
      btns.forEach((b) =>
        on(b, "click", () => {
          touched = true;
          choose(b);
        }),
      );
      mods.forEach((m) =>
        on(m, "click", () => {
          touched = true;
          setMod(m, m.classList.contains("is-off"));
          count();
        }),
      );

      if (reduce) return;
      gsap.from($$(".modules > *"), {
        rotationX: -75,
        y: 40,
        autoAlpha: 0,
        transformOrigin: "50% 0%",
        stagger: 0.06,
        duration: 1,
        ease: "expo.out",
        scrollTrigger: { trigger: $(".modules"), start: "top 82%", once: true },
      });
      // Petite démonstration automatique tant que personne n'a touché.
      ScrollTrigger.create({
        trigger: $(".modules"),
        start: "top 60%",
        once: true,
        onEnter: () => {
          gsap.delayedCall(1.6, () => {
            if (!touched) choose(btns[0]);
          });
          gsap.delayedCall(4.2, () => {
            if (!touched) choose(btns[1]);
          });
        },
      });
    }

    /* ---------- Pour qui (défilement horizontal) ---------- */
    function setupRoles() {
      if (reduce) return;
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        const track = $(".roles-track");
        const bar = $(".roles-progress i");
        if (!track) return;
        // La piste est forcée de gauche à droite (site.css), même en arabe :
        // le déplacement reste donc négatif.
        const dist = () => Math.max(0, track.scrollWidth - innerWidth);
        const tw = gsap.to(track, {
          x: () => -dist(),
          ease: "none",
          scrollTrigger: {
            trigger: $(".roles"),
            start: "top top",
            end: () => "+=" + dist(),
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
            anticipatePin: 1,
            onUpdate: (s) => {
              if (bar) gsap.set(bar, { scaleX: s.progress });
            },
          },
        });
        $$(".role-panel").forEach((p) => {
          gsap.from($$(".role-anim", p), {
            x: rtl ? -90 : 90,
            autoAlpha: 0,
            stagger: 0.06,
            ease: "power2.out",
            scrollTrigger: { trigger: p, containerAnimation: tw, start: "left 92%", end: "left 40%", scrub: true },
          });
          const vg = $(".vg", p);
          if (vg) {
            gsap.fromTo(
              vg,
              { y: 70, rotation: 5 },
              {
                y: -24,
                rotation: -2,
                ease: "none",
                scrollTrigger: { trigger: p, containerAnimation: tw, start: "left right", end: "right left", scrub: true },
              },
            );
          }
        });
        gsap.from($$(".dash-bars i"), {
          scaleY: 0,
          stagger: 0.08,
          ease: "power2.out",
          scrollTrigger: {
            trigger: $(".role-panel--dark"),
            containerAnimation: tw,
            start: "left 75%",
            end: "left 30%",
            scrub: true,
          },
        });
      });
      mm.add("(max-width: 1023px)", () => {
        $$(".role-panel").forEach((p) =>
          gsap.from(p, {
            y: 60,
            autoAlpha: 0,
            duration: 1,
            ease: "expo.out",
            scrollTrigger: { trigger: p, start: "top 86%", once: true },
          }),
        );
      });
    }

    /* ---------- Comment ça marche ---------- */
    function setupSteps() {
      const steps = $$(".step");
      const path = $<SVGPathElement>(".steps-path path");
      if (reduce || !path) {
        steps.forEach((s) => s.classList.add("is-on"));
        return;
      }
      path.setAttribute("pathLength", "1");
      gsap.set(path, { strokeDasharray: 1, strokeDashoffset: 1 });

      const mm = gsap.matchMedia();
      mm.add("(min-width: 761px)", () => {
        const marks = [0.02, 0.5, 0.97];
        gsap.to(path, {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: {
            trigger: $(".steps-track"),
            start: "top 72%",
            end: "top 22%",
            scrub: 0.6,
            onUpdate: (s) => steps.forEach((st, i) => st.classList.toggle("is-on", s.progress >= marks[i])),
          },
        });
        gsap.from(steps, {
          y: 60,
          autoAlpha: 0,
          stagger: 0.15,
          duration: 1,
          ease: "expo.out",
          scrollTrigger: { trigger: $(".steps-track"), start: "top 82%", once: true },
        });
      });
      mm.add("(max-width: 760px)", () => {
        steps.forEach((st) => {
          gsap.from(st, {
            y: 50,
            autoAlpha: 0,
            duration: 1,
            ease: "expo.out",
            scrollTrigger: { trigger: st, start: "top 85%", once: true },
          });
          ScrollTrigger.create({
            trigger: st,
            start: "top 65%",
            onEnter: () => st.classList.add("is-on"),
            onLeaveBack: () => st.classList.remove("is-on"),
          });
        });
      });
    }

    /* ---------- Chiffres ---------- */
    function setupFigures() {
      if (reduce) return;
      $$(".figures [data-count]").forEach((el) => {
        const end = Number(el.dataset.count);
        const o = { v: 0 };
        el.textContent = "0";
        gsap.to(o, {
          v: end,
          duration: 1.6,
          ease: "power3.out",
          onUpdate: () => {
            el.textContent = String(Math.round(o.v));
          },
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
      });
      gsap.from($$(".fig"), {
        y: 50,
        autoAlpha: 0,
        stagger: 0.1,
        duration: 1,
        ease: "expo.out",
        scrollTrigger: { trigger: $(".figures"), start: "top 85%", once: true },
      });
      gsap.from($(".fig--stamp b"), {
        scale: 1.7,
        rotation: -14,
        autoAlpha: 0,
        duration: 0.7,
        delay: 0.5,
        ease: "back.out(2.2)",
        scrollTrigger: { trigger: $(".fig--stamp"), start: "top 88%", once: true },
      });
    }

    /* ---------- Fermeture ---------- */
    function setupClosing() {
      if (reduce) return;
      gsap.fromTo(
        $(".closing-panel"),
        { clipPath: "inset(7% 4% 0% 4% round 8px)" },
        {
          clipPath: "inset(0% 0% 0% 0% round 0px)",
          ease: "none",
          scrollTrigger: { trigger: $(".closing"), start: "top bottom", end: "top 12%", scrub: true },
        },
      );
      gsap.from($(".closing-margin"), {
        scaleY: 0,
        transformOrigin: "50% 0%",
        ease: "none",
        scrollTrigger: { trigger: $(".closing"), start: "top 75%", end: "bottom bottom", scrub: true },
      });
      const word = $(".footer-word");
      if (!word) return;
      const chars = SplitText.create(word, { type: "chars", charsClass: "ch" }).chars;
      gsap.from(chars, {
        yPercent: 100,
        duration: 1.2,
        stagger: 0.045,
        ease: "expo.out",
        scrollTrigger: { trigger: word, start: "top 98%", once: true },
      });
    }

    /* ---------- Boutons aimantés ---------- */
    function setupMagnetic() {
      if (!finePointer || reduce) return;
      $$(".magnetic").forEach((el) => {
        const xT = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
        const yT = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
        on(el, "pointermove", (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          xT((e.clientX - r.left - r.width / 2) * 0.25);
          yT((e.clientY - r.top - r.height / 2) * 0.35);
        });
        on(el, "pointerleave", () => {
          xT(0);
          yT(0);
        });
      });
    }

    /* ---------- Démarrage ---------- */
    function init() {
      root!.classList.toggle("motion", !reduce);

      if (!reduce) {
        // Défilement adouci mais réactif : une traîne longue se ressent comme
        // du retard (v51).
        lenis = new Lenis({ lerp: 0.16, smoothWheel: true });
        lenis.on("scroll", ScrollTrigger.update);
        const l = lenis;
        tick((time) => l.raf(time * 1000));
        gsap.ticker.lagSmoothing(0);
        if (!introSeen) {
          lenis.stop();
          lockScroll(true);
        }
      }

      setupNav();
      setupMenu();
      setupAdapt();
      setupFeatures();

      if (reduce) {
        bareFallback();
        setupSteps();
        return;
      }

      prepHero();
      setupSplits();
      setupReveals();
      setupHeroScroll();
      setupMarquee();
      setupManifesto();
      setupRoles();
      setupSteps();
      setupFigures();
      setupClosing();
      setupMagnetic();
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      intro();
    }

    if (!introSeen) {
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      window.scrollTo(0, 0);
    }

    const fontsReady = document.fonts
      ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))])
      : Promise.resolve();
    fontsReady.then(() => {
      if (cancelled) return;
      try {
        ctx = gsap.context(init, root);
      } catch (err) {
        // Une animation qui échoue ne doit jamais laisser la page couverte
        // par l'écran d'intro.
        console.error("[site] animations désactivées :", err);
        bareFallback();
      }
    });

    return () => {
      cancelled = true;
      ctx?.revert();
      lenis?.destroy();
      disposers.forEach((d) => d());
      gsap.ticker.lagSmoothing(500, 33);
      lockScroll(false);
      if ("scrollRestoration" in history) history.scrollRestoration = "auto";
    };
  }, []);

  return null;
}
