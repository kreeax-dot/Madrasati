/**
 * Notes et moyennes — barème algérien, sur 20.
 */

export type Grade = {
  id: string;
  student_id: string;
  subject: string;
  term: number;
  score: number;
  coefficient: number;
  kind: string | null;
  graded_on: string | null;
};

export const TERMS = [1, 2, 3] as const;
export type Term = (typeof TERMS)[number];

/**
 * Trimestre en cours, déduit du mois.
 *
 * L'année scolaire algérienne va de septembre à juin : septembre→décembre,
 * janvier→mars, puis avril→juin. Juillet et août retombent sur le troisième,
 * qui est le dernier clos — c'est ce qu'on veut consulter l'été.
 */
export function currentTerm(d: Date = new Date()): Term {
  const m = d.getMonth() + 1;
  if (m >= 9) return 1;
  if (m <= 3) return 2;
  return 3;
}

/**
 * Moyenne pondérée par les coefficients.
 *
 * Pondérée et non arithmétique : une composition qui compte double ne doit
 * pas peser autant qu'une interrogation. `null` quand il n'y a rien à
 * moyenner — surtout pas 0, qui se lirait comme une note catastrophique.
 */
export function weightedAverage(grades: Grade[]): number | null {
  if (grades.length === 0) return null;
  let total = 0;
  let weights = 0;
  for (const g of grades) {
    const c = g.coefficient > 0 ? g.coefficient : 1;
    total += Number(g.score) * c;
    weights += c;
  }
  if (weights === 0) return null;
  return total / weights;
}

/** Notes groupées par matière, chaque matière avec sa moyenne. */
export function bySubject(grades: Grade[]): {
  subject: string;
  grades: Grade[];
  average: number | null;
}[] {
  const map = new Map<string, Grade[]>();
  for (const g of grades) {
    const arr = map.get(g.subject) ?? [];
    arr.push(g);
    map.set(g.subject, arr);
  }
  return Array.from(map.entries())
    .map(([subject, list]) => ({
      subject,
      grades: list.sort((a, b) =>
        (a.graded_on ?? "").localeCompare(b.graded_on ?? ""),
      ),
      average: weightedAverage(list),
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
}

/** Affichage d'une note : « 14,5 » plutôt que « 14.50 ». */
export function formatScore(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  return n.toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
}

/**
 * Appréciation standard adossée à la moyenne.
 *
 * Les seuils sont ceux qu'emploient les établissements algériens ; ils
 * évitent au directeur d'écrire la même phrase trois cents fois, sans
 * l'empêcher de la remplacer.
 */
export function appreciation(avg: number | null): string {
  if (avg === null) return "—";
  if (avg >= 16) return "Félicitations";
  if (avg >= 14) return "Très bien";
  if (avg >= 12) return "Bien";
  if (avg >= 10) return "Assez bien";
  if (avg >= 8) return "Insuffisant";
  return "Très insuffisant";
}
