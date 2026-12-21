#!/usr/bin/env node
/**
 * Garnit une école EXISTANTE pour une démonstration ou un tournage vidéo.
 *
 * Une école vide ne se vend pas, une école incohérente non plus : un devoir
 * de « Math » quand l'emploi du temps dit « Mathématiques », une note de
 * composition pour un examen qui n'a pas encore eu lieu, cent cinquante
 * impayés au tableau de bord… le spectateur voit l'erreur avant le produit.
 * Tout ce que ce script écrit se répond donc d'une section à l'autre :
 *
 *   - les devoirs, examens et notes tombent dans les matières de
 *     l'emploi du temps de la classe, avec le même enseignant partout ;
 *   - une note de composition n'existe que si la composition est passée ;
 *   - l'élève vedette (`--star`) a une absence justifiée hier, et la
 *     conversation avec la direction parle de cette absence-là ;
 *   - les impayés se comptent sur les doigts d'une main, jamais chez la
 *     vedette.
 *
 *   node scripts/seed-school.mjs --school="École Les Amandiers" --wipe
 *   node scripts/seed-school.mjs --school="Mera School" --rename="École Les Amandiers" --wipe
 *   node scripts/seed-school.mjs --school="…" --star="Lina Saïdi" --wipe
 *   (--gender=m pour une vedette garçon : accorde le message d'absence)
 *
 *   --cycles : école du préscolaire au LYCÉE, 50 élèves en cinq classes
 *   (au lieu d'une école primaire de 155 élèves). C'est le modèle des écoles
 *   de démonstration remises à un directeur (scripts/create-demo-school.mjs).
 *
 * Les dates partent du jour où l'on lance le script : le relancer la veille
 * d'un tournage remet « aujourd'hui », « demain » et « cette semaine » à
 * leur place.
 *
 * CE QU'IL NE TOUCHE JAMAIS
 *
 * Aucun compte n'est créé, modifié ni supprimé. Les élèves rattachés à un
 * compte sont conservés (seules leur classe et une date de naissance absurde
 * sont corrigées). Les classes existantes sont réutilisées, pas recréées :
 * les affectations des enseignants (`teacher_assignments`) y sont accrochées.
 * `--wipe` efface le CONTENU de l'école : emploi du temps, devoirs, examens,
 * notes, paiements, absences, annonces, menus, photos, rattrapages, messages,
 * et les élèves sans compte.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnv(path = ".env.local") {
  const out = {};
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {}
  return out;
}

const env = { ...loadEnv(), ...process.env };
const URL_ = (env.NEXT_PUBLIC_SUPABASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/rest\/v1$/, "");
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) {
  console.error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis.");
  process.exit(1);
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...rest] = a.replace(/^--/, "").split("=");
    return [k, rest.join("=") || true];
  }),
);
const SCHOOL_NAME = args.school ?? "École Les Amandiers";
const STAR_NAME = args.star ?? "Lina Saïdi";
// Accords du message d'absence : la vedette par défaut est une fille.
const STAR_GIRL = (args.gender ?? "f") !== "m";
const CYCLES = !!args.cycles;
const STAR_CLASS = CYCLES ? "5ème année primaire" : "4ème année A";
const OTHER_ACCOUNTS_CLASS = CYCLES ? "5ème année primaire" : "5ème année A";
// Le directeur d'une école de démo n'est pas forcément une dame.
const MADAME = CYCLES ? "" : " Madame";

const db = createClient(URL_, KEY, { auth: { persistSession: false } });

// ─── dates ───────────────────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const now = new Date();
const today = new Date(new Date().setHours(12, 0, 0, 0));
/** Dimanche de la semaine en cours — la semaine scolaire va dimanche→jeudi. */
const sunday = addDays(today, -today.getDay());
const isSchoolDay = (d) => d.getDay() !== 5 && d.getDay() !== 6;
/** n-ième jour de classe après (n > 0) ou avant (n < 0) aujourd'hui. */
function schoolDays(n) {
  let d = new Date(today);
  let left = Math.abs(n);
  const step = n > 0 ? 1 : -1;
  while (left > 0) {
    d = addDays(d, step);
    if (isSchoolDay(d)) left--;
  }
  return d;
}
const weekday = (d) => d.toLocaleDateString("fr-FR", { weekday: "long" });
const dayMonth = (d) =>
  d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
/** Horodatage : `days` jours avant aujourd'hui, à hh:mm. */
const at = (days, hh, mm = 0) => {
  const d = addDays(today, -days);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
};
// Un horodatage « aujourd'hui à 9 h » lancé à 7 h serait dans le futur.
const clampPast = (isoStr) =>
  new Date(isoStr) > now ? new Date(now.getTime() - 15 * 60000).toISOString() : isoStr;

// ─── vocabulaire ─────────────────────────────────────────────────────────────
const FIRST_M = [
  "Amine","Yacine","Rayan","Adem","Ilyes","Anis","Zakaria","Mehdi","Bilal",
  "Oussama","Karim","Walid","Imad","Nassim","Riad","Farouk","Tarek","Sofiane","Hamza",
  "Islam","Younes","Aymen","Ayoub","Idris","Massil","Lounis","Djamel","Reda","Nadir","Anes",
];
const FIRST_F = [
  "Lina","Nour","Maya","Sirine","Malak","Wissam","Hiba","Amira","Rania","Selma",
  "Chaima","Dounia","Imene","Nesrine","Yasmine","Meriem","Khadidja","Soumia","Asma","Radia",
  "Kenza","Celia","Thiziri","Manel","Ritadj","Alaa","Assia","Hadil","Maram","Sara",
];
const LAST = [
  "Haddad","Cherif","Belkacem","Mansouri","Boukhari","Taleb","Zerrouki",
  "Meziane","Ouali","Saadi","Kaci","Larbi","Benchikh","Hamdani","Lounis","Aissaoui",
  "Bouzid","Ferhat","Guerroudj","Khelifi","Messaoudi","Nedjar","Ouaret","Rahmani",
  "Slimani","Tounsi","Yahiaoui","Zidane","Amrani","Brahimi","Djebbar","Hamidi",
];

/** Classes d'une école primaire privée algérienne, du préscolaire à la 5e AP. */
const CLASSES = CYCLES ? [
  { name: "Préscolaire",         level: "Préscolaire", age: 5,  size: 10, fee: 9000 },
  { name: "2ème année primaire", level: "Primaire",    age: 7,  size: 10, fee: 12000 },
  { name: "5ème année primaire", level: "Primaire",    age: 10, size: 10, fee: 12000 },
  { name: "4ème année moyenne",  level: "Moyen",       age: 14, size: 10, fee: 15000 },
  { name: "3ème année secondaire", level: "Lycée",     age: 17, size: 10, fee: 18000 },
] : [
  { name: "Préscolaire A", level: "Préscolaire", age: 5,  size: 16 },
  { name: "Préscolaire B", level: "Préscolaire", age: 5,  size: 15 },
  { name: "1ère année A",  level: "Primaire",    age: 6,  size: 18 },
  { name: "1ère année B",  level: "Primaire",    age: 6,  size: 17 },
  { name: "2ème année A",  level: "Primaire",    age: 7,  size: 18 },
  { name: "2ème année B",  level: "Primaire",    age: 7,  size: 16 },
  { name: "3ème année A",  level: "Primaire",    age: 8,  size: 19 },
  { name: "4ème année A",  level: "Primaire",    age: 9,  size: 18 },
  { name: "5ème année A",  level: "Primaire",    age: 10, size: 18 },
];

/**
 * Semaine type. En primaire algérien, l'arabe, les maths, l'éveil, l'histoire
 * et l'éducation islamique sont enseignés par le même maître ; le français
 * par un second ; l'anglais (dès la 3e) et les ateliers par des spécialistes.
 */
const WEEK_PRIMARY = [
  ["Arabe", "Mathématiques", "Français", "Éducation islamique", "Dessin"],
  ["Arabe", "Mathématiques", "Français", "Éveil scientifique", "Éducation physique"],
  ["Mathématiques", "Arabe", "Français", "Histoire-Géographie", "Musique"],
  ["Arabe", "Mathématiques", "Français", "Éveil scientifique", "Éducation islamique"],
  ["Mathématiques", "Arabe", "Français", "Éducation physique", "Dessin"],
];
const WEEK_SENIOR = [
  ["Arabe", "Mathématiques", "Français", "Éducation islamique", "Dessin"],
  ["Arabe", "Mathématiques", "Français", "Éveil scientifique", "Anglais"],
  ["Mathématiques", "Arabe", "Français", "Histoire-Géographie", "Éducation physique"],
  ["Arabe", "Mathématiques", "Anglais", "Éveil scientifique", "Informatique"],
  ["Mathématiques", "Arabe", "Français", "Éducation physique", "Musique"],
];
const WEEK_PRESCHOOL = [
  ["Langage", "Graphisme", "Chant"],
  ["Éveil", "Langage", "Motricité"],
  ["Graphisme", "Jeux éducatifs", "Langage"],
  ["Éveil", "Motricité", "Chant"],
  ["Langage", "Jeux éducatifs", "Graphisme"],
];
/** 2ème année en mode --cycles : ateliers décalés de ceux de la 5ème. */
const WEEK_PRIMARY_CYCLES = [
  ["Arabe", "Mathématiques", "Français", "Éducation islamique", "Éveil scientifique"],
  ["Arabe", "Mathématiques", "Français", "Éveil scientifique", "Éducation physique"],
  ["Mathématiques", "Arabe", "Français", "Histoire-Géographie", "Musique"],
  ["Arabe", "Mathématiques", "Français", "Dessin", "Éducation islamique"],
  ["Mathématiques", "Arabe", "Français", "Éducation islamique", "Éveil scientifique"],
];
/** Collège et lycée : un professeur par matière, six heures par jour. */
const WEEK_MOYEN = [
  ["Mathématiques", "Arabe", "Physique", "Français", "Histoire-Géographie", "Éducation physique"],
  ["Français", "Mathématiques", "SVT", "Arabe", "Anglais", "Éducation islamique"],
  ["Arabe", "Physique", "Mathématiques", "Anglais", "Éducation civique", "Informatique"],
  ["Mathématiques", "Français", "Arabe", "SVT", "Histoire-Géographie", "Dessin"],
  ["Anglais", "Arabe", "Français", "Mathématiques", "Éducation islamique"],
];
const WEEK_LYCEE = [
  ["Physique", "Mathématiques", "SVT", "Arabe", "Philosophie", "Anglais"],
  ["Mathématiques", "SVT", "Physique", "Français", "Histoire-Géographie", "Arabe"],
  ["SVT", "Mathématiques", "Anglais", "Philosophie", "Physique", "Français"],
  ["Physique", "Arabe", "Mathématiques", "Français", "Éducation islamique", "SVT"],
  ["Mathématiques", "Physique", "SVT", "Histoire-Géographie", "Anglais", "Éducation physique"],
];
const PROFS = {
  "Moyen": {
    "Arabe": "Mme Cherifi", "Mathématiques": "M. Mokrani", "Français": "Mme Belaid",
    "Anglais": "M. Hadji", "Physique": "Mme Slimani", "SVT": "Mme Ferhat",
    "Histoire-Géographie": "M. Touati", "Éducation islamique": "M. Hamdi",
    "Éducation civique": "M. Touati", "Informatique": "M. Aissani",
    "Éducation physique": "M. Kadri", "Dessin": "Mme Ziani",
  },
  "Lycée": {
    "Arabe": "M. Bensalem", "Mathématiques": "Mme Kerrouche", "Français": "M. Yahi",
    "Anglais": "Mme Derradji", "Physique": "M. Boudjemaa", "SVT": "Mme Lamri",
    "Histoire-Géographie": "Mme Tahar", "Éducation islamique": "M. Hamdi",
    "Philosophie": "M. Guessoum", "Éducation physique": "M. Kadri",
  },
};
const isUpper = (cls) => cls.level === "Moyen" || cls.level === "Lycée";
const SLOTS_UPPER = [
  ["08:00", "09:00"],
  ["09:00", "10:00"],
  ["10:00", "11:00"],
  ["11:00", "12:00"],
  ["13:00", "14:00"],
  ["14:00", "15:00"],
];
const SLOTS = [
  ["08:00", "09:00"],
  ["09:00", "10:00"],
  ["10:00", "11:00"],
  ["13:00", "14:00"],
  ["14:00", "15:00"],
];
const ROOM_OF = { "Informatique": "Salle info", "Éducation physique": "Préau" };

const MAITRES = ["Mme Benatia","M. Larbi","Mme Khelifi","Mme Hamdani","M. Ouaret","M. Rahmani","Mme Bouzidi"];
const FRANCAIS = ["Mme Zeroual","M. Kaddour","Mme Meziane"];
const EDUCATRICES = ["Mme Saidi","Mme Boudiaf"];
const SPECIALISTES = {
  "Anglais": "M. Djaballah",
  "Informatique": "Mme Taibi",
  "Éducation physique": "M. Belhadj",
  "Dessin": "Mme Ait Ali",
  "Musique": "Mme Ait Ali",
};
const MAITRE_SUBJECTS = new Set([
  "Arabe","Mathématiques","Éveil scientifique","Éducation islamique","Histoire-Géographie",
]);

const HOMEWORK = {
  "Arabe": ["Lire le texte de la page 45 et répondre aux questions", "Préparer la dictée"],
  "Mathématiques": ["Exercices 4 à 7 page 52", "Réviser la table de multiplication par 7", "Problèmes 1 et 2 page 38"],
  "Français": ["Conjuguer les verbes de la fiche au présent", "Apprendre la poésie « L'hiver »", "Fiche de vocabulaire : les saisons"],
  "Éveil scientifique": ["Dessiner le cycle de l'eau", "Apprendre la leçon sur les plantes"],
  "Histoire-Géographie": ["Placer les wilayas côtières sur la carte", "Apprendre la leçon sur le 1er Novembre"],
  "Éducation islamique": ["Réviser la sourate Al-Asr"],
  "Anglais": ["Learn the colours, page 12", "Write 5 sentences about your family"],
  "Langage": ["Apprendre la comptine des jours"],
  "Graphisme": ["Terminer la fiche des boucles"],
  "Éveil": ["Apporter une feuille d'arbre pour l'herbier"],
};

const HOMEWORK_UPPER = {
  "Moyen": ["Mathématiques", "Théorème de Thalès : exercices 5 à 8 page 74"],
  "Lycée": ["Physique", "Exercice de synthèse sur la radioactivité, sujet du bac 2024"],
};

const pick = (arr, i) => arr[Math.abs(i) % arr.length];
const fail = (what, error) => {
  console.error(`✗ ${what} : ${error.message}`);
  process.exit(1);
};

async function insertChunked(table, rows, label) {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from(table).insert(rows.slice(i, i + 200));
    if (error) fail(table, error);
  }
  console.log(`✓ ${rows.length} ${label}`);
}

async function main() {
  const { data: school } = await db
    .from("schools")
    .select("id, name")
    .eq("name", SCHOOL_NAME)
    .maybeSingle();
  if (!school) {
    console.error(`✗ École « ${SCHOOL_NAME} » introuvable.`);
    process.exit(1);
  }
  const schoolId = school.id;

  if (typeof args.rename === "string" && args.rename.trim()) {
    const { error } = await db
      .from("schools")
      .update({ name: args.rename.trim() })
      .eq("id", schoolId);
    if (error) fail("renommage", error);
    console.log(`✓ « ${school.name} » renommée « ${args.rename.trim()} »`);
    school.name = args.rename.trim();
  }
  console.log(`École : ${school.name}\n`);

  // ── comptes de l'école : lus, jamais modifiés ──────────────────────────────
  const { data: schoolProfiles } = await db
    .from("profiles")
    .select("id, full_name, role, student_id")
    .eq("school_id", schoolId);
  const profiles = schoolProfiles ?? [];
  const director = profiles.find((p) => p.role === "director");
  const protectedIds = new Set(profiles.map((p) => p.student_id).filter(Boolean));

  // ── remise à zéro du contenu ───────────────────────────────────────────────
  if (args.wipe) {
    for (const t of [
      "schedules","homework","exams","remedials","absences","payments","grades",
      "announcements","canteen_menus","photos","messages",
    ]) {
      const { error } = await db.from(t).delete().eq("school_id", schoolId);
      if (error && !/could not find the table/i.test(error.message)) fail(`effacement ${t}`, error);
    }
    const { data: all } = await db.from("students").select("id").eq("school_id", schoolId);
    const removable = (all ?? []).map((s) => s.id).filter((id) => !protectedIds.has(id));
    for (let i = 0; i < removable.length; i += 100) {
      const { error } = await db.from("students").delete().in("id", removable.slice(i, i + 100));
      if (error) fail("effacement des élèves", error);
    }
    console.log("✓ contenu effacé (comptes et classes conservés)\n");
  }

  // ── 1. classes : réutilisées, complétées si besoin ─────────────────────────
  const { data: existing } = await db.from("classes").select("id, name").eq("school_id", schoolId);
  const classIdByName = new Map((existing ?? []).map((c) => [c.name, c.id]));
  const missing = CLASSES.filter((c) => !classIdByName.has(c.name));
  if (missing.length) {
    const { data, error } = await db
      .from("classes")
      .insert(missing.map((c) => ({ school_id: schoolId, name: c.name, level: c.level })))
      .select("id, name");
    if (error) fail("classes", error);
    data.forEach((c) => classIdByName.set(c.name, c.id));
  }
  console.log(`✓ ${CLASSES.length} classes (${missing.length} créées)`);

  // ── 2. élèves à compte : vedette en 4e A, les autres en 5e A ───────────────
  const { data: kept } = await db
    .from("students")
    .select("id, full_name")
    .eq("school_id", schoolId)
    .in("id", protectedIds.size ? Array.from(protectedIds) : ["00000000-0000-0000-0000-000000000000"]);
  const star = (kept ?? []).find((s) => s.full_name === STAR_NAME);
  for (const s of kept ?? []) {
    const cls = s === star ? STAR_CLASS : OTHER_ACCOUNTS_CLASS;
    const patch = { class_id: classIdByName.get(cls), class_name: cls };
    // Une date de naissance de l'année en cours ferait d'un élève de 4e un
    // nouveau-né sur sa fiche.
    if (s === star) patch.date_of_birth = `${today.getFullYear() - 9}-03-14`;
    const { error } = await db.from("students").update(patch).eq("id", s.id);
    if (error) fail(`classe de ${s.full_name}`, error);
  }
  console.log(
    star
      ? `· ${STAR_NAME} placé en ${STAR_CLASS}`
      : `· « ${STAR_NAME} » introuvable parmi les élèves à compte`,
  );

  // ── 3. élèves : noms uniques, garçons et filles alternés ───────────────────
  const taken = new Set((kept ?? []).map((s) => s.full_name));
  const keptCount = new Map();
  for (const s of kept ?? []) {
    const cls = s === star ? STAR_CLASS : OTHER_ACCOUNTS_CLASS;
    keptCount.set(cls, (keptCount.get(cls) ?? 0) + 1);
  }
  const newStudents = [];
  let n = 0;
  for (const [ci, cls] of CLASSES.entries()) {
    const size = cls.size - (keptCount.get(cls.name) ?? 0);
    for (let k = 0; k < size; k++) {
      let name;
      do {
        n++;
        const first = (k + ci) % 2 === 0 ? pick(FIRST_M, n * 7) : pick(FIRST_F, n * 11);
        name = `${first} ${pick(LAST, n * 13 + ci)}`;
      } while (taken.has(name));
      taken.add(name);
      const year = today.getFullYear() - cls.age - (today.getMonth() < 8 ? 1 : 0);
      newStudents.push({
        school_id: schoolId,
        full_name: name,
        class_id: classIdByName.get(cls.name),
        class_name: cls.name,
        date_of_birth: `${year}-${pad((n % 12) + 1)}-${pad((n * 3) % 27 + 1)}`,
      });
    }
  }
  await insertChunked("students", newStudents, "élèves créés");

  const { data: studentRows } = await db
    .from("students")
    .select("id, full_name, class_id, class_name")
    .eq("school_id", schoolId)
    .order("full_name");
  const students = studentRows ?? [];
  const starId = star?.id;

  // ── 4. emploi du temps : un enseignant par matière et par classe ───────────
  const { data: assignments } = await db
    .from("teacher_assignments")
    .select("teacher_id, class_id, subject")
    .eq("school_id", schoolId);
  const accountName = new Map(profiles.map((p) => [p.id, p.full_name]));

  const teacherOf = (ci, cls, subject) => {
    const classId = classIdByName.get(cls.name);
    // Un enseignant à compte affecté à cette classe et cette matière apparaît
    // sous son vrai nom : sa propre session et la grille disent la même chose.
    const a = (assignments ?? []).find((x) => x.class_id === classId && x.subject === subject);
    if (a && accountName.get(a.teacher_id)) return accountName.get(a.teacher_id);
    if (cls.level === "Préscolaire") return pick(EDUCATRICES, ci);
    if (isUpper(cls)) return PROFS[cls.level][subject];
    if (SPECIALISTES[subject]) return SPECIALISTES[subject];
    if (subject === "Français") return pick(FRANCAIS, ci);
    return pick(MAITRES, ci - 2);
  };
  const weekOf = (cls) =>
    cls.level === "Préscolaire" ? WEEK_PRESCHOOL
    : cls.level === "Moyen" ? WEEK_MOYEN
    : cls.level === "Lycée" ? WEEK_LYCEE
    : cls.age >= 8 ? WEEK_SENIOR : CYCLES ? WEEK_PRIMARY_CYCLES : WEEK_PRIMARY;

  const schedules = [];
  for (const [ci, cls] of CLASSES.entries()) {
    weekOf(cls).forEach((subjects, day) => {
      subjects.forEach((subject, si) => {
        schedules.push({
          school_id: schoolId,
          class_id: classIdByName.get(cls.name),
          day_of_week: day,
          start_time: (isUpper(cls) ? SLOTS_UPPER : SLOTS)[si][0],
          end_time: (isUpper(cls) ? SLOTS_UPPER : SLOTS)[si][1],
          subject,
          teacher: teacherOf(ci, cls, subject),
          room: ROOM_OF[subject] ?? `Salle ${ci + 1}`,
        });
      });
    });
  }
  // Un professeur (ou une salle) dans deux classes à la même heure : c'est la
  // première chose qu'un directeur remarque. En mode --cycles, on refuse.
  if (CYCLES) {
    const busy = new Map();
    for (const s of schedules) {
      for (const who of [s.teacher, s.room]) {
        const k = `${s.day_of_week} ${s.start_time} ${who}`;
        if (busy.has(k)) fail("emploi du temps", { message: `${k} : ${busy.get(k)} et ${s.subject}` });
        busy.set(k, s.subject);
      }
    }
  }
  await insertChunked("schedules", schedules, "créneaux d'emploi du temps");

  // ── 5. devoirs : aujourd'hui, demain, cette semaine, la suivante ──────────
  // HUIT devoirs au total (v56) : la liste du directeur doit tenir sur un
  // écran, 38 lignes faisaient « faux » à l'image. La classe de la vedette en
  // a cinq (c'est celle qu'on filme), trois autres classes en ont un chacune.
  const homework = [];
  let otherClassesWithHw = 0;
  CLASSES.forEach((cls, ci) => {
    const subjects = [...new Set(weekOf(cls).flat())].filter((s) => HOMEWORK[s]);
    let offsets;
    if (cls.name === STAR_CLASS) offsets = [0, 1, 2, 4, 6];
    else if (cls.level !== "Préscolaire" && otherClassesWithHw < 3) {
      otherClassesWithHw++;
      offsets = [1];
    } else offsets = [];
    offsets.forEach((off, k) => {
      const upper = HOMEWORK_UPPER[cls.level];
      const subject = upper ? upper[0] : pick(subjects, ci + k * 3);
      homework.push({
        school_id: schoolId,
        class_id: classIdByName.get(cls.name),
        subject,
        title: upper ? upper[1] : pick(HOMEWORK[subject], ci + k),
        description: k % 2 === 0 ? "Sur le cahier de devoirs." : null,
        due_date: iso(off === 0 ? today : schoolDays(off)),
        created_at: clampPast(at(off === 0 ? 2 : 1, 15, 10 + k)),
      });
    });
  });
  // Un samedi ou un vendredi n'a pas de devoir « pour aujourd'hui ».
  const hwRows = homework.filter((h) => isSchoolDay(new Date(`${h.due_date}T12:00:00`)));
  await insertChunked("homework", hwRows, "devoirs");

  // ── 6. compositions du trimestre : une passée, les autres à venir ─────────
  //
  // La composition PASSÉE est la seule à porter une note : un relevé qui
  // affiche la note d'un examen de jeudi prochain trahit la démo.
  const exams = [];
  const pastExamSubject = new Map();
  CLASSES.forEach((cls, ci) => {
    if (cls.level === "Préscolaire") return;
    const plan = [
      ["Français", -3],
      ["Arabe", 2],
      ["Mathématiques", 3],
      ...(cls.age >= 8 ? [["Anglais", 6]] : [["Éveil scientifique", 6]]),
    ];
    plan.forEach(([subject, off]) => {
      if (off < 0) pastExamSubject.set(cls.name, subject);
      exams.push({
        school_id: schoolId,
        class_id: classIdByName.get(cls.name),
        subject,
        exam_date: iso(schoolDays(off)),
        description: "Composition du 1er trimestre — 1 h 30",
      });
    });
  });
  await insertChunked("exams", exams, "compositions");

  // ── 7. paiements : septembre → ce mois-ci, trois familles en retard ───────
  //
  // Le compteur « Impayés » du tableau de bord compte TOUT ce qui n'est pas
  // payé, échéances futures comprises. On n'émet donc que les mois écoulés
  // et le mois en cours : une école qui facture déjà juillet afficherait
  // cent lignes « à payer » qui ne sont le retard de personne.
  const startYear = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
  const months = [];
  for (let d = new Date(startYear, 8, 5); d <= today; d = new Date(d.getFullYear(), d.getMonth() + 1, 5)) {
    months.push(d);
  }
  const lateIds = new Set(
    students
      .filter((s) => s.id !== starId && !protectedIds.has(s.id))
      .filter((_, i) => (CYCLES ? i % 17 === 8 : i % 50 === 17))
      .slice(0, 3)
      .map((s) => s.id),
  );
  const payments = [];
  students.forEach((st, i) => {
    const fee = CLASSES.find((c) => c.name === st.class_name)?.fee ?? (st.class_name?.startsWith("Préscolaire") ? 9000 : 12000);
    months.forEach((due, m) => {
      const current = m === months.length - 1;
      const late = current && lateIds.has(st.id);
      const paidAt = addDays(due, ((i + m * 3) % 9) - 3);
      const paid = !late && paidAt <= now;
      payments.push({
        school_id: schoolId,
        student_id: st.id,
        amount: fee,
        status: paid ? "paid" : due < today ? "overdue" : "pending",
        due_date: iso(due),
        paid_at: paid ? new Date(paidAt.setHours(9 + (i % 7), (i * 7) % 60)).toISOString() : null,
        method: paid ? ((i + m) % 5 === 0 ? "virement" : (i + m) % 7 === 0 ? "cheque" : "especes") : null,
        description: `Frais de scolarité — ${due.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`,
      });
    });
  });
  // Numéros de reçu dans l'ordre des encaissements : `next_receipt_no()`
  // compte les reçus existants, le prochain encaissement suivra la série.
  // La série repart à 1 chaque année.
  const perYear = {};
  payments
    .filter((p) => p.status === "paid")
    .sort((a, b) => a.paid_at.localeCompare(b.paid_at))
    .forEach((p) => {
      const y = p.paid_at.slice(0, 4);
      perYear[y] = (perYear[y] ?? 0) + 1;
      p.receipt_no = `${y}-${String(perYear[y]).padStart(4, "0")}`;
    });
  await insertChunked("payments", payments, "échéances");

  // ── 8. absences : une à deux par jour pour toute l'école ──────────────────
  const yesterday = schoolDays(-1);
  const absences = [];
  const absRow = (st, d, justified, reason) => ({
    school_id: schoolId,
    student_id: st.id,
    date: iso(d),
    justified,
    reason: reason ?? (justified ? "Certificat médical" : null),
  });
  if (star) absences.push(absRow(star, yesterday, true, "Certificat médical"));
  const others = students.filter((s) => s.id !== starId);
  // Deux élèves à trois absences sur le mois : l'alerte du tableau de bord.
  [23, 98].forEach((idx) => {
    const st = others[idx % others.length];
    [-2, -9, -15].forEach((off, k) => absences.push(absRow(st, schoolDays(off), k === 0)));
  });
  // Absences isolées, dont deux aujourd'hui pour l'appel du jour.
  [5, 31, 47, 62, 77, 90, 109, 121, 133, 140, 12, 56, 84, 117].forEach((idx, k) => {
    const st = others[idx % others.length];
    const d = k < 2 && isSchoolDay(today) ? today : schoolDays(-(1 + (k % 18)));
    absences.push(absRow(st, d, k % 3 === 0, k % 5 === 4 ? "Rendez-vous médical" : undefined));
  });
  await insertChunked("absences", absences, "absences");

  // ── 9. annonces ───────────────────────────────────────────────────────────
  const firstExam = schoolDays(-3);
  const lastExam = schoolDays(6);
  const meeting = schoolDays(2);
  // Vacances : après les cours du jeudi qui suit la dernière composition.
  let holiday = addDays(lastExam, 1);
  while (holiday.getDay() !== 4) holiday = addDays(holiday, 1);
  const back = addDays(holiday, 17);
  const announcements = [
    {
      title: "Vaccination scolaire",
      body: `L'équipe de santé scolaire passera dans les classes ${CYCLES ? "de préscolaire et de primaire" : "de 1ère et 2ème année"}. Merci de glisser le carnet de santé dans le cartable de votre enfant.`,
      created_at: at(12, 10, 30),
    },
    {
      title: "Compositions du 1er trimestre",
      body: `Les compositions se déroulent du ${dayMonth(firstExam)} au ${dayMonth(lastExam)}. Le calendrier de chaque classe est dans la rubrique Examens. Les élèves arrivent à 7 h 45.`,
      created_at: at(8, 9, 0),
    },
    {
      title: "Réunion parents-enseignants",
      body: `Rendez-vous le ${dayMonth(meeting)} à 14 h dans la salle polyvalente, pour faire le point sur le trimestre avec l'équipe pédagogique.`,
      created_at: at(3, 11, 15),
    },
    {
      title: "Vacances d'hiver",
      body: `Les vacances commencent après les cours du ${dayMonth(holiday)}. Reprise le ${dayMonth(back)} aux horaires habituels. Bonnes vacances à tous !`,
      created_at: at(1, 16, 40),
    },
    {
      title: "Herbier de la classe",
      body: "Pour notre projet d'éveil scientifique, chaque élève apporte trois feuilles d'arbres différentes, glissées dans un cahier pour ne pas les abîmer.",
      class_id: classIdByName.get(STAR_CLASS),
      created_at: clampPast(at(0, 8, 20)),
    },
  ].map((a) => ({ school_id: schoolId, created_by: director?.id ?? null, class_id: null, ...a }));
  await insertChunked("announcements", announcements, "annonces");

  // ── 10. cantine : semaine passée, en cours, suivante ──────────────────────
  const MENUS = [
    ["Salade de carottes râpées", "Poulet rôti et pommes de terre", "Yaourt nature", null],
    ["Chorba frik", "Couscous aux légumes", "Fruit de saison", "Plat sans viande disponible sur demande"],
    ["Salade méchouia", "Poisson pané et riz", "Flan au caramel", null],
    ["Soupe de légumes", "Tajine de viande aux pruneaux", "Compote de pommes", null],
    ["Hmiss", "Pâtes à la sauce blanche", "Dattes et lait", "Repas végétarien"],
    ["Salade verte", "Boulettes de viande et purée", "Yaourt aux fruits", null],
    ["Harira", "Riz au poulet et petits pois", "Orange", null],
    ["Betteraves assaisonnées", "Gratin de pommes de terre", "Crème dessert", "Plat sans gluten sur demande"],
    ["Potage de courgettes", "Chakhchoukha", "Banane", null],
    ["Taboulé", "Omelette aux pommes de terre, salade", "Petit-suisse", "Repas végétarien"],
    ["Salade de tomates", "Loubia et pain maison", "Clémentines", null],
    ["Soupe de lentilles", "Escalope de poulet, haricots verts", "Yaourt à boire", null],
    ["Salade de riz", "Berkoukes aux légumes", "Pomme", "Repas végétarien"],
    ["Velouté de potiron", "Kefta et purée", "Gâteau au yaourt", null],
    ["Carottes au cumin", "Poulet aux olives et riz", "Fruit de saison", null],
  ];
  const menus = [];
  [-1, 0, 1].forEach((w, wi) => {
    const weekStart = addDays(sunday, w * 7);
    for (let day = 0; day <= 4; day++) {
      const [starter, main, dessert, notes] = MENUS[wi * 5 + day];
      menus.push({ school_id: schoolId, week_start: iso(weekStart), day_of_week: day, starter, main, dessert, notes });
    }
  });
  await insertChunked("canteen_menus", menus, "menus de cantine");

  // ── 11. photos : les mêmes images, publiées dans chaque classe ────────────
  const DEMO_PHOTOS = [
    ["rentree-des-classes.webp", "Rentrée des classes", new Date(startYear, 8, 21, 11).toISOString()],
    ["sortie-scolaire.webp", "Sortie au Jardin d'Essai", at(9, 17, 30)],
  ];
  const photoRows = [];
  for (const [file, caption, created_at] of DEMO_PHOTOS) {
    let bytes;
    try {
      bytes = readFileSync(new URL(`./demo-photos/${file}`, import.meta.url));
    } catch {
      console.log(`· ${file} absent de scripts/demo-photos — photo ignorée`);
      continue;
    }
    const path = `${schoolId}/demo-${file}`;
    const { error: upErr } = await db.storage
      .from("photos")
      .upload(path, bytes, { contentType: "image/webp", upsert: true });
    if (upErr) {
      console.log(`· ${file} non téléversé (${upErr.message})`);
      continue;
    }
    const { data: pub } = db.storage.from("photos").getPublicUrl(path);
    for (const cls of CLASSES) {
      photoRows.push({
        school_id: schoolId,
        class_id: classIdByName.get(cls.name),
        student_id: null,
        url: pub.publicUrl,
        caption,
        uploaded_by: director?.id ?? null,
        created_at,
      });
    }
  }
  await insertChunked("photos", photoRows, "photos (par classe)");

  // ── 12. notes du trimestre ────────────────────────────────────────────────
  const term = (() => {
    const m = today.getMonth() + 1;
    return m >= 9 ? 1 : m <= 3 ? 2 : 3;
  })();
  const grades = [];
  CLASSES.forEach((cls, ci) => {
    if (cls.level === "Préscolaire") return; // pas de note sur 20 en préscolaire
    const subjects = isUpper(cls)
      ? ["Arabe", "Français", "Mathématiques", "Anglais", "Physique", "SVT", "Histoire-Géographie"]
      : ["Arabe", "Français", "Mathématiques", "Éveil scientifique", ...(cls.age >= 8 ? ["Anglais"] : [])];
    const classStudents = students.filter((s) => s.class_name === cls.name);
    classStudents.forEach((st, k) => {
      // Un niveau propre à l'élève, stable d'une matière à l'autre ; la
      // vedette est une bonne élève, sans être parfaite.
      const base = st.id === starId ? 14 : 9 + ((k * 7 + ci * 3) % 9); // 9 → 17
      subjects.forEach((subject, si) => {
        const evals = [
          ["Interrogation", 1, schoolDays(-30 - si)],
          ["Devoir surveillé", 1, schoolDays(-14 - si)],
        ];
        if (pastExamSubject.get(cls.name) === subject) {
          evals.push(["Composition", 2, schoolDays(-3)]);
        }
        evals.forEach(([kind, coefficient, d], ei) => {
          const wobble = ((k + si * 2 + ei * 3) % 5) - 2;
          grades.push({
            school_id: schoolId,
            student_id: st.id,
            subject,
            term,
            score: Math.max(4, Math.min(19.5, base + wobble + (ei === 1 ? 0.5 : 0))),
            coefficient,
            kind,
            graded_on: iso(d),
          });
        });
      });
    });
  });
  await insertChunked("grades", grades, `notes (trimestre ${term})`);

  // ── 13. rattrapages : avant les compositions ──────────────────────────────
  const remedials = [];
  const graded = CYCLES ? students.filter((s) => s.class_name !== "Préscolaire") : students;
  const remedialFor = graded.filter((s, i) => s.id === starId || (i % (CYCLES ? 9 : 19) === 4 && !s.class_name?.startsWith("Préscolaire")));
  remedialFor.forEach((st, i) => {
    remedials.push({
      school_id: schoolId,
      student_id: st.id,
      // La vedette révise AVANT sa composition de maths (3e jour de classe).
      session_date: iso(schoolDays(st.id === starId ? 1 : 1 + (i % 4))),
      duration_minutes: st.id === starId ? 60 : pick([45, 60, 90], i),
      reason: st.id === starId ? "Révision avant la composition de mathématiques" : pick(
        [CYCLES ? "Méthodologie" : "Soutien en lecture", "Soutien en mathématiques", "Rattrapage après absence", "Expression écrite"],
        i,
      ),
      created_by: director?.id ?? null,
    });
  });
  await insertChunked("remedials", remedials, "séances de rattrapage");

  // ── 14. messages : des fils qui parlent de ce qu'il y a dans l'app ────────
  if (director) {
    const messages = [];
    const msg = (from, to, subject, body, created_at, read = true, allow_reply = true) => {
      messages.push({
        school_id: schoolId,
        sender_id: from,
        recipient_id: to,
        subject,
        body,
        allow_reply,
        created_at: clampPast(created_at),
        read_at: read ? clampPast(created_at) : null,
      });
    };
    const starAccount = profiles.find((p) => p.role === "student" && p.student_id === starId);
    const starFirst = STAR_NAME.split(" ")[0];
    const arabe = schoolDays(2);
    if (starAccount) {
      msg(director.id, starAccount.id, "Exposé", `Bonjour ${starFirst}, ton exposé sur le cycle de l'eau était très réussi. Bravo !`, at(6, 15, 20));
      msg(starAccount.id, director.id, "Exposé", `Merci beaucoup${MADAME} !`, at(6, 18, 5));
      msg(director.id, starAccount.id, "Absence", `Bonjour ${starFirst}, tu étais ${STAR_GIRL ? "absente" : "absent"} aujourd'hui. Pense à apporter ton certificat médical demain matin.`, at(1, 16, 30));
      msg(starAccount.id, director.id, "Absence", `Bonjour${MADAME}, oui je l'apporte demain. Merci.`, at(1, 19, 10));
      msg(director.id, starAccount.id, "Absence", `C'est bien reçu, merci. Bon courage pour la composition d'arabe ${weekday(arabe)} !`, at(0, 9, 15), false);
    }
    const starParents = profiles.filter((p) => p.role === "parent");
    const { data: links } = await db.from("student_parents").select("parent_id").eq("student_id", starId ?? "");
    const parent = starParents.find((p) => (links ?? []).some((l) => l.parent_id === p.id));
    if (parent) {
      msg(director.id, parent.id, "Réunion parents-enseignants", `Bonjour, nous serions heureux de vous accueillir à la réunion du ${dayMonth(meeting)} à 14 h. Pouvez-vous nous confirmer votre présence ?`, at(3, 11, 30));
      msg(parent.id, director.id, "Réunion parents-enseignants", "Bonjour, oui je serai présent. Merci pour l'invitation.", at(3, 20, 45));
    }
    msg(director.id, null, "Tenue de sport", "Merci de prévoir une tenue de sport les jours d'éducation physique, indiqués dans l'emploi du temps.", at(10, 10, 0), true, false);
    await insertChunked("messages", messages, "messages");
  }

  // ── bilan ─────────────────────────────────────────────────────────────────
  const unpaid = payments.filter((p) => p.status !== "paid").length;
  console.log(`
─────────────────────────────────────────────
${school.name} est prête.

  ${students.length} élèves · ${CLASSES.length} classes · ${schedules.length} créneaux
  ${hwRows.length} devoirs · ${exams.length} compositions · ${grades.length} notes
  ${payments.length} échéances dont ${unpaid} impayées · ${absences.length} absences
  ${photoRows.length} photos · ${remedials.length} rattrapages · ${menus.length} menus

Aucun compte créé, modifié ni supprimé.
─────────────────────────────────────────────`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
