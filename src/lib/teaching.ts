import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { getSessionProfile } from "@/lib/auth";
import type { TeacherAssignment } from "@/types/database";

/**
 * Le périmètre d'écriture d'un membre du personnel.
 *
 * Un directeur et un enseignant remplissent les mêmes écrans — l'appel, les
 * notes, les devoirs, les examens — mais pas sur le même périmètre. Plutôt
 * que de dupliquer quatre actions et quatre pages, on calcule ici « ce que
 * cette personne a le droit de toucher », et le reste du code pose une seule
 * question : `scope.canWrite(classId, subject)`.
 *
 * `unlimited: true` est le directeur : toute son école, toutes les matières.
 */
export type StaffScope = {
  schoolId: string;
  role: "director" | "teacher";
  unlimited: boolean;
  /** Classes accessibles. Vide ET `unlimited` → toutes les classes. */
  classIds: string[];
  /** Matières par classe, pour un enseignant. */
  subjectsOf: (classId: string) => string[];
  /** Toutes ses matières, dédupliquées — pour un menu déroulant. */
  allSubjects: string[];
  /** Peut-il lire cette classe ? */
  canRead: (classId: string) => boolean;
  /** Peut-il écrire dans cette classe (et cette matière, si fournie) ? */
  canWrite: (classId: string, subject?: string | null) => boolean;
};

function fold(s: string): string {
  return s.trim().toLowerCase();
}

/** Lit les affectations d'un enseignant, toutes écoles confondues. */
export const assignmentsOf = cache(_assignmentsOf);

async function _assignmentsOf(teacherId: string): Promise<TeacherAssignment[]> {
  // La clé de service quand elle existe : un enseignant doit pouvoir lire ses
  // affectations même si la RLS dérive, sinon il perd tous ses droits d'un
  // coup et sans message.
  const db = hasServiceRoleKey() ? createAdminClient() : createClient();
  const { data, error } = await db
    .from("teacher_assignments")
    .select("*")
    .eq("teacher_id", teacherId);
  if (error) return [];
  return (data as TeacherAssignment[]) ?? [];
}

/**
 * Construit le périmètre de la personne connectée.
 *
 * Renvoie `null` pour un rôle qui n'écrit rien (parent, élève) ou pour un
 * compte sans école : les appelants décident alors quoi afficher, plutôt
 * que de recevoir un périmètre vide qu'ils prendraient pour « tout ».
 */
export const getStaffScope = cache(_getStaffScope);

async function _getStaffScope(): Promise<StaffScope | null> {
  const { profile } = await getSessionProfile();
  if (profile.role !== "director" && profile.role !== "teacher") return null;
  if (!profile.school_id) return null;

  if (profile.role === "director") {
    return {
      schoolId: profile.school_id,
      role: "director",
      unlimited: true,
      classIds: [],
      subjectsOf: () => [],
      allSubjects: [],
      canRead: () => true,
      canWrite: () => true,
    };
  }

  // Un enseignant ne porte que les affectations de son école ACTIVE. Celles
  // des autres écoles existent, mais elles ne s'appliquent qu'une fois
  // l'école changée dans l'en-tête : sans ça, un vacataire verrait deux
  // établissements mélangés sur le même écran.
  const rows = (await assignmentsOf(profile.id)).filter(
    (a) => a.school_id === profile.school_id,
  );

  const bySubject = new Map<string, string[]>();
  for (const a of rows) {
    const list = bySubject.get(a.class_id) ?? [];
    if (!list.some((s) => fold(s) === fold(a.subject))) list.push(a.subject);
    bySubject.set(a.class_id, list);
  }

  const classIds = Array.from(bySubject.keys());
  const allSubjects: string[] = [];
  for (const a of rows) {
    if (!allSubjects.some((s) => fold(s) === fold(a.subject))) {
      allSubjects.push(a.subject);
    }
  }
  allSubjects.sort((a, b) => a.localeCompare(b, "fr"));

  return {
    schoolId: profile.school_id,
    role: "teacher",
    unlimited: false,
    classIds,
    subjectsOf: (classId) => bySubject.get(classId) ?? [],
    allSubjects,
    canRead: (classId) => bySubject.has(classId),
    canWrite: (classId, subject) => {
      const subjects = bySubject.get(classId);
      if (!subjects) return false;
      if (!subject) return true;
      return subjects.some((s) => fold(s) === fold(subject));
    },
  };
}

/** Les écoles où cet enseignant a au moins une affectation. */
export async function schoolsOfTeacher(
  teacherId: string,
): Promise<{ id: string; name: string }[]> {
  const db = hasServiceRoleKey() ? createAdminClient() : createClient();
  const { data: links } = await db
    .from("teacher_schools")
    .select("school_id")
    .eq("teacher_id", teacherId);
  const ids = ((links as any[]) ?? []).map((l) => l.school_id as string);
  if (ids.length === 0) return [];
  const { data } = await db.from("schools").select("id, name").in("id", ids);
  return ((data as any[]) ?? []).map((s) => ({ id: s.id, name: s.name }));
}
