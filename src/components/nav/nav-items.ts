import {
  Award,
  BookOpen,
  CalendarRange,
  ClipboardList,
  GraduationCap,
  Home,
  Images,
  Megaphone,
  MessagesSquare,
  Repeat,
  School as SchoolIcon,
  Users,
  UserCheck,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { DictionaryKey } from "@/lib/i18n/dictionary";
import type { UserRole } from "@/types/database";

export type NavItem = { href: string; key: DictionaryKey; icon: LucideIcon };

/**
 * Deux jeux de navigation pour le même rôle.
 *
 * En bas d'un téléphone, cinq entrées est un maximum : au-delà les cibles
 * deviennent trop étroites pour le pouce. Une barre latérale sur un écran
 * d'ordinateur n'a pas cette contrainte, et un directeur devant le PC de son
 * école attend de voir tous ses modules sans passer par la page d'accueil.
 *
 * C'est la seule différence entre téléphone et ordinateur : la même
 * application, les mêmes droits, les mêmes pages. Pas de « version pro ».
 */
/**
 * Les cinq raccourcis du bas. La cantine en sort : elle se consulte une fois
 * par semaine, alors que les messages sont le canal qui remplace les groupes
 * WhatsApp informels — c'est là qu'on revient plusieurs fois par jour. Elle
 * reste accessible depuis les tuiles du tableau de bord et la barre latérale.
 */
const BOTTOM: Record<UserRole, NavItem[]> = {
  director: [
    { href: "/dashboard", key: "nav.home", icon: Home },
    { href: "/classes", key: "nav.classes", icon: GraduationCap },
    { href: "/students", key: "nav.students", icon: Users },
    { href: "/homework", key: "nav.homework", icon: BookOpen },
    { href: "/messages", key: "nav.messages", icon: MessagesSquare },
  ],
  teacher: [
    { href: "/dashboard", key: "nav.home", icon: Home },
    { href: "/absences", key: "nav.absences", icon: ClipboardList },
    { href: "/grades", key: "nav.grades", icon: Award },
    { href: "/homework", key: "nav.homework", icon: BookOpen },
    { href: "/exams", key: "nav.exams", icon: GraduationCap },
  ],
  student: [
    { href: "/dashboard", key: "nav.home", icon: Home },
    { href: "/schedule", key: "nav.schedule", icon: CalendarRange },
    { href: "/homework", key: "nav.homework", icon: BookOpen },
    { href: "/absences", key: "nav.absences", icon: ClipboardList },
    { href: "/messages", key: "nav.messages", icon: MessagesSquare },
  ],
  parent: [
    { href: "/dashboard", key: "nav.home", icon: Home },
    { href: "/schedule", key: "nav.schedule", icon: CalendarRange },
    { href: "/payments", key: "nav.payments", icon: Wallet },
    { href: "/absences", key: "nav.absences", icon: ClipboardList },
    { href: "/messages", key: "nav.messages", icon: MessagesSquare },
  ],
  super_admin: [{ href: "/adash", key: "nav.home", icon: SchoolIcon }],
};

const SIDE: Record<UserRole, NavItem[]> = {
  director: [
    { href: "/dashboard", key: "nav.home", icon: Home },
    { href: "/students", key: "nav.students", icon: Users },
    { href: "/classes", key: "nav.classes", icon: GraduationCap },
    { href: "/teachers", key: "nav.teachers", icon: UserCheck },
    { href: "/schedule", key: "nav.schedule", icon: CalendarRange },
    { href: "/absences", key: "nav.absences", icon: ClipboardList },
    { href: "/payments", key: "nav.payments", icon: Wallet },
    { href: "/homework", key: "nav.homework", icon: BookOpen },
    { href: "/grades", key: "nav.grades", icon: Award },
    { href: "/exams", key: "nav.exams", icon: GraduationCap },
    { href: "/remedials", key: "nav.remedials", icon: Repeat },
    { href: "/canteen", key: "nav.canteen", icon: UtensilsCrossed },
    { href: "/photos", key: "nav.photos", icon: Images },
    { href: "/announcements", key: "nav.announcements", icon: Megaphone },
    { href: "/messages", key: "nav.messages", icon: MessagesSquare },
  ],
  teacher: [
    { href: "/dashboard", key: "nav.home", icon: Home },
    { href: "/absences", key: "nav.absences", icon: ClipboardList },
    { href: "/grades", key: "nav.grades", icon: Award },
    { href: "/homework", key: "nav.homework", icon: BookOpen },
    { href: "/exams", key: "nav.exams", icon: GraduationCap },
    { href: "/schedule", key: "nav.schedule", icon: CalendarRange },
  ],
  student: [
    { href: "/dashboard", key: "nav.home", icon: Home },
    { href: "/schedule", key: "nav.schedule", icon: CalendarRange },
    { href: "/homework", key: "nav.homework", icon: BookOpen },
    { href: "/grades", key: "nav.grades", icon: Award },
    { href: "/exams", key: "nav.exams", icon: GraduationCap },
    { href: "/remedials", key: "nav.remedials", icon: Repeat },
    { href: "/absences", key: "nav.absences", icon: ClipboardList },
    { href: "/canteen", key: "nav.canteen", icon: UtensilsCrossed },
    { href: "/photos", key: "nav.photos", icon: Images },
    { href: "/announcements", key: "nav.announcements", icon: Megaphone },
    { href: "/messages", key: "nav.messages", icon: MessagesSquare },
  ],
  parent: [
    { href: "/dashboard", key: "nav.home", icon: Home },
    { href: "/schedule", key: "nav.schedule", icon: CalendarRange },
    { href: "/payments", key: "nav.payments", icon: Wallet },
    { href: "/absences", key: "nav.absences", icon: ClipboardList },
    { href: "/homework", key: "nav.homework", icon: BookOpen },
    { href: "/grades", key: "nav.grades", icon: Award },
    { href: "/exams", key: "nav.exams", icon: GraduationCap },
    { href: "/canteen", key: "nav.canteen", icon: UtensilsCrossed },
    { href: "/photos", key: "nav.photos", icon: Images },
    { href: "/announcements", key: "nav.announcements", icon: Megaphone },
    { href: "/messages", key: "nav.messages", icon: MessagesSquare },
  ],
  super_admin: [{ href: "/adash", key: "nav.home", icon: SchoolIcon }],
};

export const bottomItemsFor = (role: UserRole): NavItem[] =>
  BOTTOM[role] ?? BOTTOM.parent;
export const sideItemsFor = (role: UserRole): NavItem[] =>
  SIDE[role] ?? SIDE.parent;
