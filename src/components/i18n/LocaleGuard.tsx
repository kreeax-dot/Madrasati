"use client";

import { useEffect } from "react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { Locale } from "@/lib/i18n/locales";

/**
 * Applique les langues de l'école à la personne connectée.
 *
 *   • Langue retirée par l'école → on passe à la langue par défaut.
 *   • Personne n'a encore choisi de langue → langue par défaut de l'école.
 *   • Langue choisie ET proposée → on n'y touche pas.
 *
 * Le changement passe par `setLocale(…, { explicit: false })` : ce n'est
 * pas un choix de la personne, il ne doit pas l'empêcher de recevoir plus
 * tard la langue par défaut si l'école la change. La page se recharge une
 * fois, puis la condition est remplie et plus rien ne bouge.
 */
export function LocaleGuard({
  enabled,
  defaultLocale,
  chosen,
}: {
  enabled: Locale[];
  defaultLocale: Locale;
  /** Lu côté serveur : la personne a-t-elle choisi sa langue ? */
  chosen: boolean;
}) {
  const { locale, setLocale } = useTranslation();

  useEffect(() => {
    const allowed = enabled.includes(locale);
    if ((!allowed || !chosen) && locale !== defaultLocale) {
      setLocale(defaultLocale, { explicit: false });
    }
    // Une seule vérification par chargement de page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
