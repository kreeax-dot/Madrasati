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
 * Charte v40 : une icône PAR module, en trait de 1,6 px couleur encre, sur
 * une tuile blanche. Les couleurs vives et les dégradés ont disparu des
 * tuiles — la couleur est réservée aux matières, en petit repère. Avant, la
 * même toque servait aux notes, aux examens, aux impayés et aux messages :
 * quatre modules impossibles à distinguer d'un coup d'œil.
 */
export const features: Record<
  FeatureKey,
  {
    /** Libellé français — repli pour les anciens appelants. */
    label: string;
    /** Clé du dictionnaire, à traduire avec `t(labelKey)`. */
    labelKey: DictionaryKey;
    icon: LucideIcon;
    href: string;
  }
> = {
  schedule: { label: "Emploi du temps", labelKey: "nav.schedule", icon: CalendarDays, href: "/schedule" },
  homework: { label: "Devoirs", labelKey: "nav.homework", icon: BookOpen, href: "/homework" },
  grades: { label: "Notes", labelKey: "nav.grades", icon: FileText, href: "/grades" },
  exams: { label: "Examens", labelKey: "nav.exams", icon: FileCheck2, href: "/exams" },
  remedials: { label: "Rattrapages", labelKey: "nav.remedials", icon: Repeat, href: "/remedials" },
  announcements: { label: "Annonces", labelKey: "nav.announcements", icon: Megaphone, href: "/announcements" },
  photos: { label: "Photos", labelKey: "nav.photos", icon: Images, href: "/photos" },
  absences: { label: "Absences", labelKey: "nav.absences", icon: UserX, href: "/absences" },
  payments: { label: "Paiements", labelKey: "nav.payments", icon: Wallet, href: "/payments" },
  canteen: { label: "Cantine", labelKey: "nav.canteen", icon: UtensilsCrossed, href: "/canteen" },
  messages: { label: "Messages", labelKey: "nav.messages", icon: MessageSquare, href: "/messages" },
  teachers: { label: "Enseignants", labelKey: "nav.teachers", icon: UserCheck, href: "/teachers" },
};
