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

const SLOTS = [
  ["08:00", "09:00"],
  ["09:15", "10:15"],
  ["10:30", "11:30"],
  ["13:00", "14:00"],
  ["14:15", "15:15"],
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

  // ── 9. menus de la cantine : deux semaines ────────────────────────────────
  const menus = [];
  for (const w of [0, 1]) {
    const weekStart = addDays(sunday, w * 7);
    for (let day = 0; day <= 4; day++) {
      menus.push({
        school_id: schoolId,
        week_start: iso(weekStart),
        day_of_week: day,
        starter: pick(["Salade de saison","Chorba frik","Soupe de légumes","Salade méchouia","Hmiss"], day + w),
        main: pick(
          ["Poulet et pommes de terre","Couscous aux légumes","Poisson pané et riz",
           "Tajine de viande aux pruneaux","Pâtes à la sauce blanche"], day + w * 2),
        dessert: pick(["Yaourt","Fruit de saison","Flan au caramel","Compote de pommes","Dattes"], day + w),
      });
    }
  }
  await insertChunked("canteen_menus", menus, "menus de cantine");

  // ── 10. photos : images générées, téléversées dans le bucket ──────────────
  //
  // Une galerie vide ne montre rien de la galerie. Les images sont générées
  // ici plutôt que récupérées ailleurs : on ne met pas la photo d'enfants
  // inconnus dans une démonstration commerciale. Ce sont des vignettes
  // colorées légendées — elles montrent la mise en page, qui est le sujet.
  const PHOTO_CAPTIONS = [
    ["Sortie au Jardin d'Essai", "#2563eb", "#1e3a8a"],
    ["Fête de fin de trimestre", "#db2777", "#831843"],
    ["Atelier lecture", "#ea580c", "#7c2d12"],
    ["Journée sportive", "#059669", "#064e3b"],
    ["Remise des bulletins", "#7c3aed", "#4c1d95"],
    ["Cours de dessin", "#0891b2", "#164e63"],
    ["Carnaval de l'école", "#ca8a04", "#713f12"],
    ["Repas à la cantine", "#dc2626", "#7f1d1d"],
  ];

  const photoRows = [];
  for (const [i, [caption, from, to]] of PHOTO_CAPTIONS.entries()) {
    const cls = CLASSES[i % CLASSES.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>
  </linearGradient></defs>
  <rect width="800" height="600" fill="url(#g)"/>
  <circle cx="680" cy="110" r="150" fill="#ffffff" opacity="0.10"/>
  <circle cx="120" cy="520" r="110" fill="#000000" opacity="0.12"/>
  <text x="56" y="470" font-family="Helvetica,Arial,sans-serif" font-size="44" font-weight="bold" fill="#ffffff">${caption}</text>
  <text x="56" y="518" font-family="Helvetica,Arial,sans-serif" font-size="26" fill="#ffffff" opacity="0.75">${cls.name} — ${school.name}</text>
</svg>`;
    const path = `${schoolId}/demo-${i + 1}.svg`;
    const { error: upErr } = await db.storage
      .from("photos")
      .upload(path, new Blob([svg], { type: "image/svg+xml" }), {
        contentType: "image/svg+xml",
        upsert: true,
      });
    if (upErr) {
      console.log(`· photo ${i + 1} non téléversée (${upErr.message})`);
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
  ${photoRows.length} photos · ${remedials.length} rattrapages

Aucun compte créé, modifié ni supprimé.
─────────────────────────────────────────────`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
