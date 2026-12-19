import type { Metadata, Viewport } from "next";
import { createClient } from "@/lib/supabase/server";
import { getServerLocale } from "@/lib/i18n/server";
import { localeTag } from "@/lib/i18n/locales";
import { siteCopy } from "@/lib/i18n/site-copy";
import { Landing } from "@/components/site/Landing";

/**
 * Le site public, à la racine (v51, d'après la maquette « Madrasati 2 »).
 *
 * Volontairement court : une promesse, ce que fait l'application, qu'elle
 * s'adapte à l'établissement, à qui elle sert, comment on démarre. Pas de
 * prix, pas de témoignages, pas de chiffres qu'on ne puisse montrer.
 *
 * Un compte connecté voit aussi cette page, avec « Mon espace » (vers
 * /dashboard, qui renvoie le super-admin sur /adash) à la place de « Se
 * connecter ». L'application installée démarre sur /login.
 *
 * Les textes sont dans `lib/i18n/site-copy.ts` (trois langues), le balisage
 * dans `components/site/Landing.tsx`, le style dans `app/site.css`
 * (préfixé `.mz`, pour ne jamais toucher l'application).
 */

export function generateMetadata(): Metadata {
  const t = siteCopy(getServerLocale());
  return { title: t.metaTitle, description: t.metaDescription };
}

export const viewport: Viewport = { themeColor: "#1E3A7B" };

export default async function HomePage() {
  const locale = getServerLocale();
  const t = siteCopy(locale);

  // Seule question posée à la base : y a-t-il une session ? Aucune donnée
  // du compte n'est lue ici.
  let signedIn = false;
  try {
    const { data } = await createClient().auth.getUser();
    signedIn = !!data.user;
  } catch {
    signedIn = false;
  }

  const now = new Date();
  const today = now.toLocaleDateString(localeTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Algiers",
  });

  return (
    <Landing
      copy={t}
      account={
        signedIn
          ? { href: "/dashboard", label: t.nav.mySpace, signedIn: true }
          : { href: "/login", label: t.nav.signin, signedIn: false }
      }
      today={today}
      year={now.getFullYear()}
    />
  );
}
