import { localeTag, type Locale } from "@/lib/i18n/locales";

/**
 * « il y a 5 min » / « منذ 5 دقائق » / « 5 min ago », puis la date au-delà
 * d'une semaine. `Intl.RelativeTimeFormat` connaît les trois langues : plus
 * de phrases françaises écrites à la main dans trois fichiers.
 */
export function timeAgo(iso: string, locale: Locale): string {
  const tag = localeTag(locale);
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(tag, { numeric: "auto", style: "short" });
  if (diff < 60) return rtf.format(0, "second");
  if (diff < 3600) return rtf.format(-Math.floor(diff / 60), "minute");
  if (diff < 86400) return rtf.format(-Math.floor(diff / 3600), "hour");
  if (diff < 604800) return rtf.format(-Math.floor(diff / 86400), "day");
  return new Date(iso).toLocaleDateString(tag, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    numberingSystem: "latn",
  } as Intl.DateTimeFormatOptions);
}
