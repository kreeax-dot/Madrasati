#!/usr/bin/env node
/**
 * Garnit une école EXISTANTE pour une démonstration crédible.
 *
 * Une école vide ne se vend pas : un directeur à qui l'on montre des listes
 * vides doit imaginer le produit au lieu de le voir. Ce script remplit une
 * école réelle — classes, élèves, emploi du temps complet, devoirs, examens,
 * échéances, absences, annonces, menus — avec des données cohérentes entre
 * elles : les devoirs tombent dans les matières de l'emploi du temps, les
 * examens dans la semaine en cours et la suivante, les impayés sur des mois
 * passés.
 *
 *   node scripts/seed-school.mjs --school="Mera School"
 *   node scripts/seed-school.mjs --school="Mera School" --wipe
 *
 * CE QU'IL NE TOUCHE JAMAIS
 *
 * Aucun compte n'est créé, modifié ni supprimé. Les élèves rattachés à un
 * compte sont conservés tels quels — seule leur classe est réaffectée pour
 * qu'ils voient une scolarité remplie. `--wipe` efface les données
 * pédagogiques de l'école, jamais les profils ni ces élèves-là.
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
const SCHOOL_NAME = args.school ?? "Mera School";

const db = createClient(URL_, KEY, { auth: { persistSession: false } });

// ─── dates ───────────────────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const today = new Date(new Date().setHours(12, 0, 0, 0));
/** Dimanche de la semaine en cours — la semaine scolaire va dimanche→jeudi. */
const sunday = addDays(today, -today.getDay());

// ─── vocabulaire ─────────────────────────────────────────────────────────────
const FIRST_M = [
  "Amine","Yacine","Rayan","Adem","Ilyes","Anis","Sami","Zakaria","Mehdi","Bilal",
  "Oussama","Karim","Walid","Imad","Nassim","Riad","Farouk","Tarek","Sofiane","Hamza",
  "Islam","Younes","Aymen","Ayoub","Idris","Massil","Lounis","Djamel","Reda","Nadir",
];
const FIRST_F = [
  "Lina","Nour","Maya","Sirine","Malak","Wissam","Hiba","Amira","Rania","Selma",
  "Chaima","Dounia","Imene","Nesrine","Yasmine","Meriem","Khadidja","Soumia","Asma","Radia",
  "Kenza","Celia","Thiziri","Manel","Ritadj","Alaa","Assia","Hadil","Maram","Sara",
];
const LAST = [
  "Benali","Haddad","Cherif","Belkacem","Mansouri","Boukhari","Taleb","Zerrouki",
  "Meziane","Ouali","Saadi","Kaci","Larbi","Benchikh","Hamdani","Lounis","Aissaoui",
  "Bouzid","Ferhat","Guerroudj","Khelifi","Messaoudi","Nedjar","Ouaret","Rahmani",
  "Slimani","Tounsi","Yahiaoui","Zidane","Amrani",
];
const TEACHERS = [
  "Mme Benatia","M. Larbi","Mme Khelifi","M. Djaballah","Mme Saidi","M. Belhadj",
  "Mme Hamdani","M. Ouaret","Mme Zeroual","M. Rahmani",
];
const ROOMS = ["Salle 1","Salle 2","Salle 3","Salle 4","Salle 5","Salle 6","Préau","Salle info"];

/** Classes d'une école primaire privée algérienne, du préscolaire à la 5e AP. */
const CLASSES = [
  { name: "Préscolaire A", level: "Préscolaire", age: 5,  size: 16 },
  { name: "Préscolaire B", level: "Préscolaire", age: 5,  size: 15 },
  { name: "1ère année A",  level: "Primaire",    age: 6,  size: 18 },
  { name: "1ère année B",  level: "Primaire",    age: 6,  size: 17 },
  { name: "2ème année A",  level: "Primaire",    age: 7,  size: 18 },
  { name: "2ème année B",  level: "Primaire",    age: 7,  size: 16 },
  { name: "3ème année A",  level: "Primaire",    age: 8,  size: 19 },
  { name: "4ème année A",  level: "Primaire",    age: 9,  size: 17 },
  { name: "5ème année A",  level: "Primaire",    age: 10, size: 18 },
];

/** Matières par niveau — l'anglais n'arrive qu'en 3e année, comme au réel. */
const SUBJECTS = {
  "Préscolaire": ["Éveil","Langage","Graphisme","Motricité","Chant","Jeux éducatifs"],
  "Primaire": [
    "Arabe","Français","Mathématiques","Éveil scientifique","Éducation islamique",
    "Histoire-Géographie","Éducation physique","Dessin","Musique",
  ],
};
const SUBJECTS_SENIOR = ["Anglais","Informatique"];

/**
 * Heures pleines, comme dans la plupart des primaires privées.
 *
 * La grille affiche l'horaire d'un cours UNIQUEMENT quand il ne coïncide
 * pas avec sa ligne. Des créneaux décalés de quinze minutes feraient donc
 * apparaître l'heure dans chaque case, ce qui alourdit la lecture sans rien
 * apprendre. Une école qui travaille en séances de 1 h 15 verra ses horaires
 * s'afficher d'eux-mêmes.
 */
const SLOTS = [
  ["08:00", "09:00"],
  ["09:00", "10:00"],
  ["10:00", "11:00"],
  ["13:00", "14:00"],
  ["14:00", "15:00"],
];

const pick = (arr, i) => arr[Math.abs(i) % arr.length];

// ─── aides ───────────────────────────────────────────────────────────────────
async function insertChunked(table, rows, label) {
  if (rows.length === 0) return;
  // PostgREST encaisse de gros lots, mais les découper garde un message
  // d'erreur exploitable quand une colonne manque.
  for (let i = 0; i < rows.length; i += 200) {
    const slice = rows.slice(i, i + 200);
    const { error } = await db.from(table).insert(slice);
    if (error) {
      console.error(`✗ ${table} : ${error.message}`);
      process.exit(1);
    }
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
  console.log(`École : ${school.name}\n`);

  // ── élèves protégés : ceux qui portent un compte ───────────────────────────
  const { data: linkedProfiles } = await db
    .from("profiles")
    .select("student_id, full_name")
    .not("student_id", "is", null);
  const protectedIds = new Set(
    (linkedProfiles ?? []).map((p) => p.student_id).filter(Boolean),
  );
  if (protectedIds.size > 0) {
    console.log(
      `· ${protectedIds.size} élève(s) rattaché(s) à un compte : conservés`,
    );
  }

  // ── remise à zéro des données pédagogiques ─────────────────────────────────
  if (args.wipe) {
    for (const t of [
      "schedules","homework","exams","remedials","absences","payments",
      "announcements","canteen_menus",
    ]) {
      await db.from(t).delete().eq("school_id", schoolId);
    }
    // Les élèves sans compte s'en vont ; les autres restent.
    const { data: all } = await db
      .from("students")
      .select("id")
      .eq("school_id", schoolId);
    const removable = (all ?? [])
      .map((s) => s.id)
      .filter((id) => !protectedIds.has(id));
    if (removable.length) {
      await db.from("students").delete().in("id", removable);
    }

    // Les photos référencent la classe en ON DELETE SET NULL, et une
    // contrainte exige qu'une photo vise soit un élève soit une classe :
    // supprimer une classe photographiée échoue. On retire ces photos
    // d'abord — ce sont des données de test, pas le sujet de la démo.
    const { data: oldClasses } = await db
      .from("classes")
      .select("id")
      .eq("school_id", schoolId);
    const oldIds = (oldClasses ?? []).map((c) => c.id);
    if (oldIds.length) {
      await db.from("photos").delete().in("class_id", oldIds);
    }

    // L'erreur est remontée : une classe résiduelle laisse des élèves sans
    // classe et un emploi du temps vide, sans rien signaler.
    const { error: clsDelErr } = await db
      .from("classes")
      .delete()
      .eq("school_id", schoolId);
    if (clsDelErr) {
      console.error(`✗ suppression des classes : ${clsDelErr.message}`);
      process.exit(1);
    }
    console.log("✓ données pédagogiques effacées\n");
  }

  // ── 1. classes ─────────────────────────────────────────────────────────────
  const { data: classRows, error: clsErr } = await db
    .from("classes")
    .insert(
      CLASSES.map((c) => ({ school_id: schoolId, name: c.name, level: c.level })),
    )
    .select("id, name");
  if (clsErr) {
    console.error(`✗ classes : ${clsErr.message}`);
    process.exit(1);
  }
  const classIdByName = new Map(classRows.map((c) => [c.name, c.id]));
  console.log(`✓ ${classRows.length} classes`);

  // ── 2. élèves ──────────────────────────────────────────────────────────────
  const newStudents = [];
  let seed = 0;
  for (const cls of CLASSES) {
    for (let k = 0; k < cls.size; k++) {
      seed += 7;
      const male = (seed + k) % 2 === 0;
      const first = male ? pick(FIRST_M, seed) : pick(FIRST_F, seed + 3);
      const last = pick(LAST, seed * 3 + k);
      const year = today.getFullYear() - cls.age;
      newStudents.push({
        school_id: schoolId,
        full_name: `${first} ${last}`,
        class_id: classIdByName.get(cls.name),
        class_name: cls.name,
        date_of_birth: `${year}-${pad(((seed + k) % 12) + 1)}-${pad(((seed * 2 + k) % 27) + 1)}`,
      });
    }
  }
  await insertChunked("students", newStudents, "élèves créés");

  // Les élèves à compte rejoignent une classe garnie, pour que la démo
  // depuis leur session montre un emploi du temps et des devoirs.
  const demoClass = "4ème année A";
  if (protectedIds.size > 0) {
    const { error: moveErr } = await db
      .from("students")
      .update({
        class_id: classIdByName.get(demoClass),
        class_name: demoClass,
      })
      .in("id", Array.from(protectedIds));
    if (moveErr) {
      console.error(`✗ replacement des élèves à compte : ${moveErr.message}`);
      process.exit(1);
    }
    console.log(`· élèves à compte placés en ${demoClass}`);
  }

  const { data: students } = await db
    .from("students")
    .select("id, full_name, class_id, class_name")
    .eq("school_id", schoolId)
    .order("full_name");

  // ── 3. emploi du temps : semaine complète par classe ───────────────────────
  const schedules = [];
  for (const [ci, cls] of CLASSES.entries()) {
    const classId = classIdByName.get(cls.name);
    const subjects = [
      ...SUBJECTS[cls.level],
      ...(cls.age >= 8 ? SUBJECTS_SENIOR : []),
    ];
    for (let day = 0; day <= 4; day++) {
      // Le préscolaire finit après la pause déjeuner : 3 créneaux.
      const daySlots = cls.level === "Préscolaire" ? SLOTS.slice(0, 3) : SLOTS;
      daySlots.forEach(([start, end], si) => {
        schedules.push({
          school_id: schoolId,
          class_id: classId,
          day_of_week: day,
          start_time: start,
          end_time: end,
          subject: pick(subjects, ci * 11 + day * 5 + si),
          teacher: pick(TEACHERS, ci * 3 + day + si),
          room: pick(ROOMS, ci + si),
        });
      });
    }
  }
  await insertChunked("schedules", schedules, "créneaux d'emploi du temps");

  // ── 4. devoirs : répartis sur deux semaines ───────────────────────────────
  const HW_TITLES = [
    "Exercices 4 à 7 page 52","Réciter la leçon","Rédaction : ma ville",
    "Table de multiplication par 7","Lecture : chapitre 3","Dictée préparée",
    "Problèmes 1 et 2 page 38","Apprendre la poésie","Fiche de conjugaison",
    "Révision des sourates","Carte de l'Algérie à compléter","Exposé : les animaux",
  ];
  const homework = [];
  CLASSES.forEach((cls, ci) => {
    const subjects = [
      ...SUBJECTS[cls.level],
      ...(cls.age >= 8 ? SUBJECTS_SENIOR : []),
    ];
    // 5 devoirs par classe, étalés du début de semaine à la fin de la suivante.
    for (let k = 0; k < 5; k++) {
      const offset = 1 + k * 2 + (ci % 3);
      const due = addDays(sunday, offset);
      if (due.getDay() === 5 || due.getDay() === 6) continue; // ni vendredi ni samedi
      homework.push({
        school_id: schoolId,
        class_id: classIdByName.get(cls.name),
        subject: pick(subjects, ci + k * 2),
        title: pick(HW_TITLES, ci * 5 + k),
        description: "À rendre au début du cours.",
        due_date: iso(due),
      });
    }
  });
  await insertChunked("homework", homework, "devoirs");

  // ── 5. examens : cette semaine et la suivante ─────────────────────────────
  const exams = [];
  CLASSES.forEach((cls, ci) => {
    if (cls.level === "Préscolaire") return; // pas d'examen au préscolaire
    const subjects = SUBJECTS[cls.level];
    for (let k = 0; k < 3; k++) {
      const offset = 2 + k * 4 + (ci % 3);
      const d = addDays(sunday, offset);
      if (d.getDay() === 5 || d.getDay() === 6) continue;
      exams.push({
        school_id: schoolId,
        class_id: classIdByName.get(cls.name),
        subject: pick(subjects, ci * 2 + k),
        exam_date: iso(d),
        description: pick(
          ["Devoir surveillé — 1h","Composition du trimestre","Évaluation continue"],
          ci + k,
        ),
      });
    }
  });
  await insertChunked("exams", exams, "examens");

  // ── 6. échéances : 4 mois, impayés réalistes ──────────────────────────────
  const payments = [];
  (students ?? []).forEach((st, i) => {
    const fee = st.class_name?.startsWith("Préscolaire") ? 9000 : 12000;
    for (let m = 3; m >= 0; m--) {
      const due = new Date(today.getFullYear(), today.getMonth() - m, 5);
      // Un élève sur cinq traîne un impayé sur les deux derniers mois.
      const late = i % 5 === 0 && m <= 1;
      const past = due < today;
      payments.push({
        school_id: schoolId,
        student_id: st.id,
        amount: fee,
        status: late ? "overdue" : past ? "paid" : "pending",
        due_date: iso(due),
        paid_at: !late && past ? new Date(due).toISOString() : null,
        description: `Frais de scolarité — ${due.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`,
      });
    }
  });
  await insertChunked("payments", payments, "échéances");

  // ── 7. absences ───────────────────────────────────────────────────────────
  const absences = [];
  (students ?? []).forEach((st, i) => {
    if (i % 4 !== 0) return;
    for (let k = 0; k < (i % 3) + 1; k++) {
      const d = addDays(today, -(2 + k * 4 + (i % 7)));
      if (d.getDay() === 5 || d.getDay() === 6) continue;
      absences.push({
        school_id: schoolId,
        student_id: st.id,
        date: iso(d),
        justified: k % 2 === 0,
        reason: k % 2 === 0 ? "Certificat médical" : null,
      });
    }
  });
  await insertChunked("absences", absences, "absences");

  // ── 8. annonces ───────────────────────────────────────────────────────────
  await insertChunked(
    "announcements",
    [
      { school_id: schoolId, title: "Réunion parents-enseignants",
        body: "La réunion se tiendra jeudi à 14h dans la salle polyvalente. Votre présence est importante pour faire le point sur le trimestre." },
      { school_id: schoolId, title: "Sortie pédagogique au Jardin d'Essai",
        body: "Les 3ème, 4ème et 5ème années visiteront le Jardin d'Essai mardi prochain. Autorisation à rendre avant mercredi." },
      { school_id: schoolId, title: "Vaccination scolaire",
        body: "L'équipe de santé scolaire passera dimanche. Merci d'apporter le carnet de santé de votre enfant." },
      { school_id: schoolId, title: "Rappel : frais de scolarité",
        body: "Les frais du mois en cours sont à régler avant le 5. Un reçu vous sera remis à chaque encaissement." },
      { school_id: schoolId, title: "Concours de lecture",
        body: "Inscriptions ouvertes pour le concours de lecture en arabe et en français. Voir Mme Benatia." },
    ],
    "annonces",
  );

  // ── 9. menus de la cantine : deux semaines complètes ──────────────────────
  //
  // `week_start` est le DIMANCHE, premier jour de la semaine scolaire — la
  // même clé que celle calculée par la page. Un ancrage au lundi y rendait
  // le menu du dimanche invisible.
  //
  // Dix jours distincts plutôt qu'une rotation de cinq plats : un parent qui
  // ouvre la semaine prochaine doit y voir autre chose que cette semaine,
  // sinon la page a l'air figée.
  const MENUS = [
    ["Salade de carottes râpées", "Poulet rôti et pommes de terre", "Yaourt nature", null],
    ["Chorba frik", "Couscous aux légumes", "Fruit de saison", "Plat sans viande disponible sur demande"],
    ["Salade méchouia", "Poisson pané et riz", "Flan au caramel", null],
    ["Soupe de légumes", "Tajine de viande aux pruneaux", "Compote de pommes", null],
    ["Hmiss", "Pâtes à la sauce blanche", "Dattes et lait", "Repas végétarien"],
    ["Salade verte", "Boulettes de viande et purée", "Yaourt aux fruits", null],
    ["Harira", "Riz au poulet et petits pois", "Orange", null],
    ["Betteraves assaisonnées", "Gratin de pommes de terre", "Crème dessert", "Plat sans gluten sur demande"],
    ["Potage de courgettes", "Chakhchoukha légère", "Banane", null],
    ["Taboulé", "Omelette aux pommes de terre, salade", "Petit-suisse", "Repas végétarien"],
  ];

  const menus = [];
  for (const w of [0, 1]) {
    const weekStart = addDays(sunday, w * 7);
    for (let day = 0; day <= 4; day++) {
      const [starter, main, dessert, notes] = MENUS[w * 5 + day];
      menus.push({
        school_id: schoolId,
        week_start: iso(weekStart),
        day_of_week: day,
        starter,
        main,
        dessert,
        notes,
      });
    }
  }
  await insertChunked("canteen_menus", menus, "menus de cantine");

  // ── 10. photos : vraies images, téléversées dans le bucket ────────────────
  //
  // Première version : des vignettes SVG en dégradé avec la légende. Posées
  // dans la galerie, elles ne ressemblaient pas à des photos mais à des
  // boutons colorés — elles montraient la grille sans rien montrer du
  // produit. On téléverse donc de vraies images, rangées dans
  // `scripts/demo-photos/` pour que la démonstration reste reproductible.
  const DEMO_PHOTOS = [
    ["sortie-scolaire.webp", "Sortie scolaire au Jardin d'Essai", "image/webp"],
    ["rentree-des-classes.webp", "Rentrée des classes", "image/webp"],
  ];

  const photoRows = [];
  for (const [i, [file, caption, mime]] of DEMO_PHOTOS.entries()) {
    const local = new URL(`./demo-photos/${file}`, import.meta.url);
    let bytes;
    try {
      bytes = readFileSync(local);
    } catch {
      console.log(`· ${file} absent de scripts/demo-photos — photo ignorée`);
      continue;
    }

    const cls = CLASSES[i % CLASSES.length];
    const path = `${schoolId}/demo-${file}`;
    const { error: upErr } = await db.storage
      .from("photos")
      .upload(path, bytes, { contentType: mime, upsert: true });
    if (upErr) {
      console.log(`· ${file} non téléversé (${upErr.message})`);
      continue;
    }
    const { data: pub } = db.storage.from("photos").getPublicUrl(path);
    photoRows.push({
      school_id: schoolId,
      class_id: classIdByName.get(cls.name),
      student_id: null,
      url: pub.publicUrl,
      caption,
    });
  }
  await insertChunked("photos", photoRows, "photos");

  // ── 10 bis. notes du trimestre ────────────────────────────────────────────
  //
  // Trois évaluations par matière et par classe : une interrogation, un
  // devoir surveillé et une composition coefficient 2. Les notes suivent une
  // courbe plausible plutôt qu'un tirage uniforme — une classe où tout le
  // monde a 10 ne ressemble à aucune classe.
  const EVALS = [
    ["Interrogation", 1],
    ["Devoir surveillé", 1],
    ["Composition", 2],
  ];
  const term = (() => {
    const m = today.getMonth() + 1;
    return m >= 9 ? 1 : m <= 3 ? 2 : 3;
  })();

  const grades = [];
  CLASSES.forEach((cls, ci) => {
    const classStudents = (students ?? []).filter(
      (st) => st.class_name === cls.name,
    );
    // Trois matières notées par classe : assez pour un bulletin lisible,
    // sans gonfler la base pour rien.
    const subjects = SUBJECTS[cls.level].slice(0, 3);
    subjects.forEach((subject, si) => {
      EVALS.forEach(([kind, coef], ei) => {
        classStudents.forEach((st, k) => {
          // Un élève a un niveau propre, stable d'une matière à l'autre,
          // plus une variation par évaluation : c'est ce qui rend une
          // moyenne crédible.
          const base = 8 + ((k * 7 + ci * 3) % 11); // 8 → 18
          const wobble = ((k + si * 2 + ei * 3) % 5) - 2; // -2 → +2
          const score = Math.max(2, Math.min(20, base + wobble));
          grades.push({
            school_id: schoolId,
            student_id: st.id,
            subject,
            term,
            score,
            coefficient: coef,
            kind,
            graded_on: iso(addDays(today, -(7 + ei * 9 + si))),
          });
        });
      });
    });
  });

  {
    const { error } = await db.from("grades").insert(grades.slice(0, 0));
    // Sonde : si la table n'existe pas, on passe au lieu d'échouer.
    if (error?.message?.toLowerCase().includes("could not find the table")) {
      console.log("· notes ignorées (migration v20 non appliquée)");
    } else {
      await insertChunked("grades", grades, `notes (trimestre ${term})`);
    }
  }

  // ── 11. rattrapages ───────────────────────────────────────────────────────
  const REMEDIAL_REASONS = [
    "Retard en lecture",
    "Soutien en mathématiques",
    "Absences à rattraper",
    "Révision avant composition",
    "Difficultés en expression écrite",
  ];
  const remedials = [];
  (students ?? []).forEach((st, i) => {
    if (i % 11 !== 0) return;
    const d = addDays(sunday, 1 + (i % 9));
    if (d.getDay() === 5 || d.getDay() === 6) return;
    remedials.push({
      school_id: schoolId,
      student_id: st.id,
      session_date: iso(d),
      duration_minutes: pick([45, 60, 90], i),
      reason: pick(REMEDIAL_REASONS, i),
    });
  });
  await insertChunked("remedials", remedials, "séances de rattrapage");

  // ── 12. conversations ─────────────────────────────────────────────────────
  //
  // On n'invente aucun compte : les fils se nouent avec les comptes qui
  // existent déjà dans l'école. Sans parent ni élève inscrit, il reste les
  // messages à toute l'école, qui remplissent la boîte d'envoi du directeur.
  const { data: schoolProfiles } = await db
    .from("profiles")
    .select("id, full_name, role")
    .eq("school_id", schoolId);

  const director = (schoolProfiles ?? []).find((p) => p.role === "director");
  const families = (schoolProfiles ?? []).filter(
    (p) => p.role === "parent" || p.role === "student",
  );

  if (director) {
    const messages = [];
    const ago = (h) => new Date(today.getTime() - h * 3600000).toISOString();

    families.slice(0, 3).forEach((fam, i) => {
      const subject = pick(
        ["Absence de lundi", "Résultats du trimestre", "Rendez-vous"],
        i,
      );
      messages.push({
        school_id: schoolId,
        sender_id: director.id,
        recipient_id: fam.id,
        subject,
        body: pick(
          [
            "Bonjour, votre enfant était absent lundi matin. Pouvez-vous nous confirmer le motif ?",
            "Bonjour, les résultats du trimestre sont disponibles. Nous restons à votre disposition pour en discuter.",
            "Bonjour, seriez-vous disponible jeudi à 15h pour un bref entretien ?",
          ],
          i,
        ),
        allow_reply: true,
        created_at: ago(30 + i * 6),
        read_at: ago(28 + i * 6),
      });
      messages.push({
        school_id: schoolId,
        sender_id: fam.id,
        recipient_id: director.id,
        subject,
        body: pick(
          [
            "Bonjour, il était chez le médecin. Je vous apporte le certificat demain.",
            "Merci beaucoup, nous passerons les récupérer cette semaine.",
            "Oui, jeudi 15h me convient. Merci.",
          ],
          i,
        ),
        allow_reply: true,
        created_at: ago(26 + i * 6),
      });
    });

    // Informations à toute l'école : pas de destinataire, pas de réponse.
    messages.push({
      school_id: schoolId,
      sender_id: director.id,
      recipient_id: null,
      subject: "Fermeture exceptionnelle",
      body: "L'école sera fermée jeudi après-midi pour une journée pédagogique. Les cours reprennent dimanche aux horaires habituels.",
      allow_reply: false,
      created_at: ago(48),
    });
    messages.push({
      school_id: schoolId,
      sender_id: director.id,
      recipient_id: null,
      subject: "Tenue de sport",
      body: "Merci de prévoir une tenue de sport pour les séances d'éducation physique, y compris pour les classes de préscolaire.",
      allow_reply: false,
      created_at: ago(120),
    });

    // `allow_reply` et `created_at` peuvent manquer selon les migrations
    // appliquées : on réessaie sans eux plutôt que de perdre les fils.
    const { error: msgErr } = await db.from("messages").insert(messages);
    if (msgErr) {
      const stripped = messages.map(({ allow_reply, ...rest }) => rest);
      const { error: retry } = await db.from("messages").insert(stripped);
      console.log(
        retry
          ? `· conversations non créées (${retry.message})`
          : `✓ ${messages.length} messages (sans allow_reply)`,
      );
    } else {
      console.log(`✓ ${messages.length} messages`);
    }
  }

  const { count: total } = await db
    .from("students")
    .select("id", { count: "exact", head: true })
    .eq("school_id", schoolId);

  console.log(`
─────────────────────────────────────────────
${school.name} est prête pour la démonstration.

  ${total} élèves · ${CLASSES.length} classes
  ${schedules.length} créneaux · ${homework.length} devoirs · ${exams.length} examens
  ${payments.length} échéances · ${absences.length} absences
  ${photoRows.length} photos · ${remedials.length} rattrapages · ${grades.length} notes

Aucun compte créé, modifié ni supprimé.
─────────────────────────────────────────────`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
