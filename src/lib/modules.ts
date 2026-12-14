/**
 * Les modules qu'une école peut activer ou non.
 *
 * Une crèche n'a ni notes, ni examens, ni devoirs, ni rattrapages : les lui
 * montrer, c'est lui présenter un logiciel qui n'est pas fait pour elle.
 * Chaque module se coupe dans la console super-admin (fiche de l'école), et
 * le préréglage « Crèche » coupe d'un coup ceux qui n'ont pas de sens.
 *
 * Un module absent des réglages est ALLUMÉ : une école créée avant ce
 * réglage garde tout ce qu'elle avait.
 */
export type ModuleKey =
  | "schedule"
  | "homework"
  | "grades"
  | "exams"
  | "remedials"
  | "canteen"
  | "photos"
  | "announcements"
  | "payments"
  | "absences"
  | "messages";

export const MODULE_BY_HREF: Record<string, ModuleKey> = {
  "/schedule": "schedule",
  "/homework": "homework",
  "/grades": "grades",
  "/exams": "exams",
  "/remedials": "remedials",
  "/canteen": "canteen",
  "/photos": "photos",
  "/announcements": "announcements",
  "/payments": "payments",
  "/absences": "absences",
  "/messages": "messages",
};

export function isModuleOn(features: unknown, key: ModuleKey): boolean {
  const f = (features ?? {}) as Record<string, unknown>;
  return f[key] !== false;
}

/** Modules coupés pour une école, pour filtrer la navigation. */
export function disabledModules(features: unknown): ModuleKey[] {
  return (Object.values(MODULE_BY_HREF) as ModuleKey[]).filter(
    (k) => !isModuleOn(features, k),
  );
}

/** Préréglages proposés dans la console. */
export const PRESETS: Record<"creche" | "ecole", Partial<Record<ModuleKey | "parentAccounts", boolean>>> = {
  // Crèche : la vie de tous les jours, pas la scolarité. Pas de compte
  // élève (un enfant de trois ans n'a pas de téléphone) : un seul compte,
  // celui de la famille.
  creche: {
    schedule: true,
    canteen: true,
    photos: true,
    announcements: true,
    messages: true,
    absences: true,
    payments: true,
    homework: false,
    grades: false,
    exams: false,
    remedials: false,
    parentAccounts: false,
  },
  ecole: {
    schedule: true,
    canteen: true,
    photos: true,
    announcements: true,
    messages: true,
    absences: true,
    payments: true,
    homework: true,
    grades: true,
    exams: true,
    remedials: true,
    parentAccounts: true,
  },
};
