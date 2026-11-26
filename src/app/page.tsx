import Link from "next/link";
import {
  BookOpen,
  CalendarRange,
  GraduationCap,
  Images,
  Megaphone,
  MessagesSquare,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { st } from "@/lib/i18n/server";

/**
 * Page d'accueil publique — c'est l'écran qu'un directeur voit en premier.
 *
 * Elle part du PROBLÈME, pas des fonctionnalités : un directeur d'école
 * privée ne cherche pas « un logiciel », il cherche à arrêter de courir
 * après les impayés et à remplacer les groupes WhatsApp informels. Les
 * modules viennent après, rangés par audience.
 *
 * Le mot « gratuit » a été retiré : le produit s'adresse à des écoles qui
 * paieront un abonnement, et annoncer la gratuité détruit l'ancrage de prix
 * avant même la première conversation.
 */
export default function LandingPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-10 pb-8 safe-top safe-bottom">
      <header className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
          <GraduationCap className="h-5 w-5" />
        </div>
        <span className="text-lg font-semibold tracking-tight">Madrasati</span>
      </header>

      <section className="mt-10">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-600">
          {st("landing.eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight text-slate-900">
          {st("landing.title")}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          {st("landing.subtitle")}
        </p>
      </section>

      {/* Les trois douleurs, nommées avant toute fonctionnalité. */}
      <section className="mt-8 space-y-2">
        <Pain text={st("landing.pain1")} />
        <Pain text={st("landing.pain2")} />
        <Pain text={st("landing.pain3")} />
      </section>

      <section className="mt-8">
        <h2 className="section-title mb-2">{st("landing.forDirection")}</h2>
        <div className="grid grid-cols-2 gap-2">
          <Feature icon={<Wallet className="h-4 w-4" />} label={st("nav.payments")} />
          <Feature icon={<GraduationCap className="h-4 w-4" />} label={st("nav.students")} />
          <Feature icon={<CalendarRange className="h-4 w-4" />} label={st("nav.schedule")} />
          <Feature icon={<Megaphone className="h-4 w-4" />} label={st("nav.announcements")} />
        </div>
      </section>

      <section className="mt-5">
        <h2 className="section-title mb-2">{st("landing.forFamilies")}</h2>
        <div className="grid grid-cols-2 gap-2">
          <Feature icon={<Images className="h-4 w-4" />} label={st("nav.photos")} />
          <Feature icon={<UtensilsCrossed className="h-4 w-4" />} label={st("nav.canteen")} />
          <Feature icon={<BookOpen className="h-4 w-4" />} label={st("nav.homework")} />
          <Feature icon={<MessagesSquare className="h-4 w-4" />} label={st("nav.messages")} />
        </div>
      </section>

      <div className="mt-auto space-y-3 pt-10">
        <Link href="/login" className="btn-primary w-full">
          {st("auth.signin")}
        </Link>
        <p className="text-center text-xs leading-relaxed text-slate-500">
          {st("landing.installHint")}
        </p>
      </div>
    </main>
  );
}

function Pain({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span
        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400"
        aria-hidden
      />
      <p className="text-sm leading-relaxed text-slate-600">{text}</p>
    </div>
  );
}

function Feature({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="card flex items-center gap-2.5 p-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
        {icon}
      </div>
      <span className="truncate text-xs font-medium text-slate-700">
        {label}
      </span>
    </div>
  );
}
