import type { Metadata, Viewport } from "next";
import { createClient } from "@/lib/supabase/server";
import { getServerLocale } from "@/lib/i18n/server";
import { siteCopy } from "@/lib/i18n/site-copy";
import { Landing } from "@/components/site/Landing";

/**
 * Le site public, à la racine (v51, refait plus sobre en v71).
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
 * dans `components/site/Landing.tsx`.
 */

export function generateMetadata(): Metadata {
  const t = siteCopy(getServerLocale());
  return { title: t.metaTitle, description: t.metaDescription };
}

export const viewport: Viewport = { themeColor: "#FAF8F3" };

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

  return (
    <Landing
      copy={t}
      locale={locale}
      account={
        signedIn
          ? { href: "/dashboard", label: t.nav.mySpace }
          : { href: "/login", label: t.nav.signin }
      }
      year={new Date().getFullYear()}
    />
  );
}
