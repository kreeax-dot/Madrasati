import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Facebook, Instagram } from "lucide-react";
import { st } from "@/lib/i18n/server";
import { Logo } from "@/components/brand/Logo";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { DemoForm } from "@/components/site/DemoForm";
import { FACEBOOK_URL, INSTAGRAM_URL } from "@/lib/site";

export function generateMetadata(): Metadata {
  return { title: st("demo.metaTitle"), description: st("site.metaDescription") };
}

/**
 * Demande de démonstration : le formulaire, et à côté les réseaux pour qui
 * préfère écrire directement. Chaque demande arrive dans la console
 * super-admin (et par email si Resend est configuré).
 */
export default function DemoPage() {
  return (
    <div className="min-h-dvh bg-papier text-texte">
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4 lg:px-8">
        <Link href="/" aria-label="Madrasati">
          <Logo size={34} />
        </Link>
        <LanguageSwitch />
      </header>

      <main className="mx-auto w-full max-w-5xl px-5 pb-16 pt-4 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-bleu hover:underline"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" strokeWidth={1.8} />
          {st("demo.back")}
        </Link>
        <h1 className="mt-4 text-[30px] font-semibold leading-tight text-encre sm:text-[36px]">
          {st("demo.title")}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-700">
          {st("demo.lead")}
        </p>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_300px]">
          <DemoForm />

          {/* Textes posés sur les lignes du cahier (grille de 28 px). */}
          <aside className="paper-ruled rounded-xl border border-trait pb-7 pe-5 ps-12 pt-7">
            <h2 className="relative top-[7px] text-[17px] font-semibold leading-[28px] text-encre">
              {st("demo.socialTitle")}
            </h2>
            <p className="relative top-[8px] text-[15px] leading-[28px] text-texte">{st("demo.socialBody")}</p>
            <div className="mt-[28px] flex flex-col gap-4">
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="btn-primary justify-start">
                <Instagram className="h-4 w-4" strokeWidth={1.8} aria-hidden />
                Instagram · madrasati.dz
              </a>
              <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="btn-secondary justify-start">
                <Facebook className="h-4 w-4" strokeWidth={1.8} aria-hidden />
                Facebook · madrasati.dz
              </a>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
