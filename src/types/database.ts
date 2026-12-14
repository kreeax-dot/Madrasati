export type UserRole =
  | "super_admin"
  | "director"
  | "teacher"
  | "parent"
  | "student";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  school_id: string | null;
  student_id: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface StudentCode {
  id: string;
  code: string;
  student_id: string;
  school_id: string;
  expires_at: string | null;
  used_at: string | null;
  used_by: string | null;
  created_at: string;
}

export interface Homework {
  id: string;
  school_id: string;
  class_id: string;
  subject: string;
  title: string;
  description: string | null;
  due_date: string;
  created_by: string | null;
  created_at: string;
}

export interface SchoolFeatures {
  payments: boolean;
  messages: boolean;
  absences: boolean;
  schedule: boolean;
  /**
   * true  → un compte élève ET un compte parent, distincts
   * false → un seul compte par élève, partagé par la famille
   *
   * Une crèche ou une primaire n'a pas d'élève avec un téléphone : le compte
   * est celui des parents. Au collège les deux existent. Le choix appartient
   * donc à l'école, pas au produit.
   */
  parentAccounts: boolean;
  /**
   * true → un élève peut avoir DEUX comptes parents (père et mère).
   *
   * Décoché par défaut : la grande majorité des familles n'en veut qu'un.
   * Les écoles qui accueillent des parents séparés l'activent, et les deux
   * voient la même scolarité sans partager un mot de passe.
   */
  secondParent: boolean;
  /**
   * Modules scolaires (v46). Absents = allumés. Une crèche les coupe : elle
   * n'a ni notes, ni examens, ni devoirs, ni rattrapages.
   */
  homework?: boolean;
  grades?: boolean;
  exams?: boolean;
  remedials?: boolean;
  canteen?: boolean;
  photos?: boolean;
  announcements?: boolean;
}

export interface School {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  logo_url: string | null;
  features: SchoolFeatures;
  is_active: boolean;
  created_at: string;
}

export interface Class {
  id: string;
  school_id: string;
  name: string;
  level: string | null;
  created_at: string;
}

export interface Schedule {
  id: string;
  school_id: string;
  class_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject: string;
  teacher: string | null;
  room: string | null;
  created_at: string;
}

export interface Absence {
  id: string;
  school_id: string;
  student_id: string;
  date: string;
  reason: string | null;
  justified: boolean;
  created_at: string;
}

export interface Student {
  id: string;
  school_id: string;
  full_name: string;
  class_id: string | null;
  class_name: string | null;
  date_of_birth: string | null;
  parent_id: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  school_id: string;
  student_id: string;
  amount: number;
  status: "pending" | "paid" | "overdue";
  due_date: string;
  paid_at: string | null;
  description: string;
  created_at: string;
}

export interface Message {
  id: string;
  school_id: string;
  sender_id: string;
  recipient_id: string | null;
  subject: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface Exam {
  id: string;
  school_id: string;
  class_id: string;
  subject: string;
  exam_date: string;
  description: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Remedial {
  id: string;
  school_id: string;
  student_id: string;
  session_date: string;
  duration_minutes: number;
  reason: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Photo {
  id: string;
  school_id: string;
  class_id: string | null;
  student_id: string | null;
  url: string;
  caption: string | null;
  uploaded_by: string | null;
  created_at: string;
}

/**
 * Une classe × une matière confiée à un enseignant, dans une école.
 *
 * C'est la SEULE source de son pouvoir : pas de ligne, pas de droit. Et
 * comme elle porte `school_id`, c'est aussi elle qui rattache un vacataire
 * à plusieurs écoles.
 */
export interface TeacherAssignment {
  id: string;
  teacher_id: string;
  school_id: string;
  class_id: string;
  subject: string;
  created_at: string;
}

/** Une ligne du journal, écrite pour être lue telle quelle. */
export interface ActivityEntry {
  id: string;
  school_id: string;
  actor_id: string | null;
  actor_name: string;
  action: string;
  summary: string;
  class_id: string | null;
  subject: string | null;
  created_at: string;
}
