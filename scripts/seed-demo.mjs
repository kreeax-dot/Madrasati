#!/usr/bin/env node
/**
 * Remplit une école de démonstration, pour montrer le produit à une école
 * sans présenter des écrans vides.
 *
 * Une démo sur une base vierge est une mauvaise démo : le directeur voit des
 * listes vides et doit imaginer le produit. Ce script crée une école
 * cohérente — élèves répartis en classes, emploi du temps, impayés, absences,
 * devoirs, menus, annonces — pour que chaque écran raconte quelque chose.
 *
 *   node scripts/seed-demo.mjs --email=demo@exemple.com --password=MotDePasse1
 *   node scripts/seed-demo.mjs --reset          # supprime puis recrée
 *
 * Le script n'agit QUE sur l'école portant le nom ci-dessous. Il ne touche
 * jamais une autre école, et `--reset` ne supprime que celle-là.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const SCHOOL_NAME = "École El Amel — Démo";

// ─── env ─────────────────────────────────────────────────────────────────────
function loadEnv(path = ".env.local") {
  const out = {};
  let raw;
  try {
    raw = readFileSync(path, "utf8");
  } catch {
    return out;
  }
  for (const line of raw.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = { ...loadEnv(), ...process.env };
const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL || !KEY) {
  console.error(
    "NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis (.env.local).",
  );
  process.exit(1);
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);
const DIRECTOR_EMAIL = args.email ?? "directeur.demo@madrasati.test";
const DIRECTOR_PASSWORD = args.password ?? "Demo1234!";

const db = createClient(URL, KEY, { auth: { persistSession: false } });

// ─── petites aides ───────────────────────────────────────────────────────────
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const pick = (arr, i) => arr[i % arr.length];
const today = new Date();

/** Dimanche de la semaine en cours : la semaine scolaire algérienne va de
 *  dimanche à jeudi. */
function sundayOfWeek(d) {
  return addDays(d, -d.getDay());
}

/**
 * Insertion tolérante aux schémas partiels.
 *
 * Les projets Supabase n'ont pas tous reçu les mêmes migrations : une colonne
 * peut manquer (`PGRST204`). Plutôt que d'échouer, on retire la colonne
 * incriminée et on réessaie — la démo vaut mieux amputée d'un champ que pas
 * de démo du tout. Chaque retrait est signalé.
 */
async function insertTolerant(table, rows, select) {
  let payload = rows;
  for (let attempt = 0; attempt < 6; attempt++) {
    const q = db.from(table).insert(payload);
    const { data, error } = select ? await q.select(select) : await q;
    if (!error) return data;

    const missing = error.message.match(/'([a-z_]+)' column/i)?.[1];
    if (error.code === "PGRST204" && missing) {
      console.log(`  · colonne ${table}.${missing} absente — ignorée`);
      payload = payload.map((r) => {
        const { [missing]: _drop, ...rest } = r;
        return rest;
      });
      continue;
    }
    console.error(`✗ ${table} : ${error.message}`);
    process.exit(1);
  }
  console.error(`✗ ${table} : trop de colonnes manquantes`);
  process.exit(1);
}

async function must(label, promise) {
  const { data, error } = await promise;
  if (error) {
    console.error(`✗ ${label} : ${error.message}`);
    process.exit(1);
  }
  console.log(`✓ ${label}`);
  return data;
}

// ─── données ─────────────────────────────────────────────────────────────────
const FIRST = [
  "Amine", "Lina", "Yacine", "Nour", "Rayan", "Maya", "Adem", "Sirine",
  "Ilyes", "Malak", "Anis", "Wissam", "Sami", "Hiba", "Zakaria", "Amira",
  "Mehdi", "Rania", "Bilal", "Selma", "Oussama", "Chaima", "Karim", "Dounia",
];
const LAST = [
  "Benali", "Haddad", "Cherif", "Belkacem", "Mansouri", "Boukhari",
  "Taleb", "Zerrouki", "Meziane", "Ouali", "Saadi", "Kaci",
];
const SUBJECTS = [
  "Arabe", "Français", "Mathématiques", "Éveil scientifique",
  "Éducation islamique", "Histoire-Géographie", "Sport", "Dessin",
];
const TEACHERS = ["Mme Benatia", "M. Larbi", "Mme Khelifi", "M. Djaballah"];

async function main() {
  // ── 1. école ───────────────────────────────────────────────────────────────
  const { data: existing } = await db
    .from("schools")
    .select("id")
    .eq("name", SCHOOL_NAME)
    .maybeSingle();

  if (existing && args.reset) {
    // Les comptes rattachés partent AVANT l'école : `profiles.school_id` est
    // en ON DELETE SET NULL, et une contrainte de la base interdit un
    // directeur sans école. Supprimer l'école d'abord échouerait.
    const { data: attached } = await db
      .from("profiles")
      .select("id")
      .eq("school_id", existing.id);
    for (const p of attached ?? []) {
      await db.auth.admin.deleteUser(p.id);
    }
    if (attached?.length) {
      console.log(`✓ ${attached.length} compte(s) de démo supprimé(s)`);
    }
    await must(
      "école de démo supprimée",
      db.from("schools").delete().eq("id", existing.id),
    );
  } else if (existing) {
    console.log(
      `L'école « ${SCHOOL_NAME} » existe déjà. Relancez avec --reset pour la recréer.`,
    );
    process.exit(0);
  }

  const school = await must(
    "école créée",
    db
      .from("schools")
      .insert({
        name: SCHOOL_NAME,
        address: "12 rue des Frères Bouadou, Birkhadem, Alger",
        phone: "0551 23 45 67",
        is_active: true,
        features: { payments: true, messages: true, absences: true, schedule: true },
      })
      .select("id")
      .single(),
  );
  const schoolId = school.id;

  // NIF / RC : colonnes de la migration v14, absentes si elle n'est pas
  // passée. L'échec est sans conséquence pour le reste de la démo.
  const { error: nifErr } = await db
    .from("schools")
    .update({ nif: "000916001234567", rc: "16/00-1234567B25" })
    .eq("id", schoolId);
  console.log(nifErr ? "· NIF/RC ignorés (migration v14 non appliquée)" : "✓ NIF/RC");

  // ── 2. directeur ───────────────────────────────────────────────────────────
  const { data: created, error: userErr } = await db.auth.admin.createUser({
    email: DIRECTOR_EMAIL,
    password: DIRECTOR_PASSWORD,
    email_confirm: true,
  });

  let directorId = created?.user?.id;
  if (userErr) {
    // Compte déjà présent d'un run précédent : on le réutilise.
    const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
    directorId = list?.users?.find((u) => u.email === DIRECTOR_EMAIL)?.id;
    if (!directorId) {
      console.error(`✗ directeur : ${userErr.message}`);
      process.exit(1);
    }
    console.log("· directeur existant réutilisé");
  } else {
    console.log("✓ directeur créé");
  }

  await must(
    "profil directeur",
    db.from("profiles").upsert({
      id: directorId,
      email: DIRECTOR_EMAIL,
      full_name: "Mohamed Saïdi",
      role: "director",
      school_id: schoolId,
    }),
  );

  // ── 3. classes ─────────────────────────────────────────────────────────────
  const classes = await must(
    "classes",
    db
      .from("classes")
      .insert([
        { school_id: schoolId, name: "1ère année A", level: "Primaire" },
        { school_id: schoolId, name: "3ème année B", level: "Primaire" },
        { school_id: schoolId, name: "5ème année A", level: "Primaire" },
      ])
      .select("id, name"),
  );

  // ── 4. élèves ──────────────────────────────────────────────────────────────
  const students = FIRST.map((first, i) => {
    const cls = classes[i % classes.length];
    const birthYear = 2014 + (i % classes.length) * 2;
    return {
      school_id: schoolId,
      full_name: `${first} ${pick(LAST, i * 7)}`,
      class_id: cls.id,
      class_name: cls.name,
      date_of_birth: `${birthYear}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
    };
  });
  const inserted = await insertTolerant(
    "students",
    students,
    "id, full_name, class_id",
  );
  console.log(`✓ ${inserted.length} élèves`);

  // ── 5. emploi du temps (dimanche → jeudi) ──────────────────────────────────
  const slots = [
    ["08:00", "09:00"],
    ["09:15", "10:15"],
    ["10:30", "11:30"],
    ["13:00", "14:00"],
  ];
  const schedules = [];
  for (const cls of classes) {
    for (let day = 0; day <= 4; day++) {
      slots.forEach(([start, end], s) => {
        schedules.push({
          school_id: schoolId,
          class_id: cls.id,
          day_of_week: day,
          start_time: start,
          end_time: end,
          subject: pick(SUBJECTS, day * 4 + s),
          teacher: pick(TEACHERS, day + s),
          room: `Salle ${1 + ((day + s) % 6)}`,
        });
      });
    }
  }
  await insertTolerant("schedules", schedules);
  console.log(`✓ ${schedules.length} créneaux`);

  // ── 6. paiements : payés, en attente, en retard ────────────────────────────
  const payments = [];
  inserted.forEach((st, i) => {
    for (let m = 0; m < 3; m++) {
      const due = new Date(today.getFullYear(), today.getMonth() - 2 + m, 5);
      // Deux élèves sur trois sont à jour ; les autres portent un impayé, ce
      // qui donne du contenu au panneau d'alertes du directeur.
      const late = i % 3 === 0 && m < 2;
      payments.push({
        school_id: schoolId,
        student_id: st.id,
        amount: 12000,
        status: late ? "overdue" : due < today ? "paid" : "pending",
        due_date: iso(due),
        paid_at: !late && due < today ? new Date(due).toISOString() : null,
        description: `Frais de scolarité — ${due.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`,
      });
    }
  });
  await insertTolerant("payments", payments);
  console.log(`✓ ${payments.length} échéances`);

  // ── 7. absences ────────────────────────────────────────────────────────────
  const absences = [];
  inserted.slice(0, 9).forEach((st, i) => {
    for (let k = 0; k < (i % 3) + 1; k++) {
      const d = addDays(today, -(2 + k * 3 + (i % 4)));
      if (d.getDay() === 5 || d.getDay() === 6) continue; // vendredi / samedi
      absences.push({
        school_id: schoolId,
        student_id: st.id,
        date: iso(d),
        justified: k % 2 === 0,
        reason: k % 2 === 0 ? "Certificat médical" : null,
      });
    }
  });
  await insertTolerant("absences", absences);
  console.log(`✓ ${absences.length} absences`);

  // ── 8. devoirs ─────────────────────────────────────────────────────────────
  const homework = [];
  classes.forEach((cls, c) => {
    for (let k = 0; k < 3; k++) {
      homework.push({
        school_id: schoolId,
        class_id: cls.id,
        subject: pick(SUBJECTS, c + k),
        title: pick(
          [
            "Exercices 4 à 7 page 52",
            "Réciter la leçon",
            "Rédaction : ma ville",
            "Table de multiplication par 7",
            "Lecture : chapitre 3",
          ],
          c * 3 + k,
        ),
        description: "À rendre au début du cours.",
        due_date: iso(addDays(today, 1 + k * 2)),
        created_by: directorId,
      });
    }
  });
  await insertTolerant("homework", homework);
  console.log(`✓ ${homework.length} devoirs`);

  // ── 9. menus de la cantine (dimanche → jeudi) ──────────────────────────────
  const weekStart = sundayOfWeek(today);
  const menus = [0, 1, 2, 3, 4].map((day) => ({
    school_id: schoolId,
    week_start: iso(weekStart),
    day_of_week: day,
    starter: pick(["Salade de saison", "Chorba", "Soupe de légumes"], day),
    main: pick(
      ["Poulet et pommes de terre", "Couscous aux légumes", "Poisson et riz", "Tajine de viande"],
      day,
    ),
    dessert: pick(["Yaourt", "Fruit de saison", "Flan"], day),
  }));
  await insertTolerant("canteen_menus", menus);
  console.log(`✓ ${menus.length} menus`);

  // ── 10. annonces ───────────────────────────────────────────────────────────
  await must(
    "annonces",
    db.from("announcements").insert([
      {
        school_id: schoolId,
        title: "Réunion parents-enseignants",
        body: "La réunion se tiendra jeudi à 14h dans la salle polyvalente. Votre présence est importante.",
        created_by: directorId,
      },
      {
        school_id: schoolId,
        title: "Sortie pédagogique",
        body: "Sortie au Jardin d'Essai prévue la semaine prochaine. Autorisation à rendre avant mercredi.",
        created_by: directorId,
      },
    ]),
  );

  console.log(`
─────────────────────────────────────────────
École de démonstration prête.

  Connexion directeur : ${DIRECTOR_EMAIL}
  Mot de passe        : ${DIRECTOR_PASSWORD}

  ${inserted.length} élèves · ${classes.length} classes · ${payments.length} échéances

Pour repartir de zéro : node scripts/seed-demo.mjs --reset
─────────────────────────────────────────────`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
