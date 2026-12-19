import {
  BookOpen,
  CalendarDays,
  FileCheck2,
  FileText,
  Images,
  Megaphone,
  MessageSquare,
  Repeat,
  UserCheck,
  UserX,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { DictionaryKey } from "@/lib/i18n/dictionary";

export type FeatureKey =
  | "grades"
  | "messages"
  | "homework"
  | "schedule"
  | "payments"
  | "absences"
  | "canteen"
  | "exams"
  | "remedials"
  | "photos"
  | "announcements"
  | "teachers";

/**
 * Les modules, tels que les montrent l'accueil et les notifications.
 *
 * Une icône PAR module. Depuis la v51, chaque module a aussi son « crayon »
 * (les couleurs du site public, `--c-*` de app/site.css) : l'icône prend la
 * couleur, posée sur un carré teinté du même ton — exactement comme les
 * écrans d'exemple du site. Jamais de rouge : le rouge reste la marge,
 * réservée à l'urgent.
 */
export const CRAYON = {
  cyan: "#1597C4",
  jaune: "#D9A000",
  violet: "#7B4FD6",
  vert: "#2E9E5B",
  rose: "#E05297",
  orange: "#EE8A1F",
  bleu: "#2747D9",
} as const;
export const features: Record<
  FeatureKey,
  {
    /** Libellé français — repli pour les anciens appelants. */
    label: string;
    /** Clé du dictionnaire, à traduire avec `t(labelKey)`. */
    labelKey: DictionaryKey;
    icon: LucideIcon;
    href: string;
    /** Couleur du module (icône + carré teinté). */
    color: string;
  }
> = {
  schedule: { label: "Emploi du temps", labelKey: "nav.schedule", icon: CalendarDays, href: "/schedule", color: CRAYON.cyan },
  homework: { label: "Devoirs", labelKey: "nav.homework", icon: BookOpen, href: "/homework", color: CRAYON.jaune },
  grades: { label: "Notes", labelKey: "nav.grades", icon: FileText, href: "/grades", color: CRAYON.violet },
  exams: { label: "Examens", labelKey: "nav.exams", icon: FileCheck2, href: "/exams", color: CRAYON.rose },
  remedials: { label: "Rattrapages", labelKey: "nav.remedials", icon: Repeat, href: "/remedials", color: CRAYON.orange },
  announcements: { label: "Annonces", labelKey: "nav.announcements", icon: Megaphone, href: "/announcements", color: CRAYON.bleu },
  photos: { label: "Photos", labelKey: "nav.photos", icon: Images, href: "/photos", color: CRAYON.rose },
  absences: { label: "Absences", labelKey: "nav.absences", icon: UserX, href: "/absences", color: CRAYON.vert },
  payments: { label: "Paiements", labelKey: "nav.payments", icon: Wallet, href: "/payments", color: CRAYON.vert },
  canteen: { label: "Cantine", labelKey: "nav.canteen", icon: UtensilsCrossed, href: "/canteen", color: CRAYON.orange },
  messages: { label: "Messages", labelKey: "nav.messages", icon: MessageSquare, href: "/messages", color: CRAYON.cyan },
  teachers: { label: "Enseignants", labelKey: "nav.teachers", icon: UserCheck, href: "/teachers", color: CRAYON.bleu },
};
