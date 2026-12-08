-- ─────────────────────────────────────────────────────────────────────────────
-- v21 — Le compte enseignant
--
-- POURQUOI
--
-- Jusqu'ici l'école entière passait par le directeur : c'est lui qui faisait
-- l'appel de toutes les classes, saisissait toutes les notes, publiait tous
-- les devoirs. Dans une école de six classes, c'est une journée de saisie
-- par semaine pour une seule personne, et c'est la raison la plus fréquente
-- pour laquelle un logiciel scolaire finit abandonné : celui qui doit le
-- remplir n'est pas celui qui détient l'information.
--
-- CE QU'UN ENSEIGNANT PEUT FAIRE
--
--   • faire l'appel des classes qui lui sont confiées,
--   • saisir des notes DANS SA MATIÈRE, pour ces classes,
--   • publier devoirs et examens, dans sa matière, pour ces classes.
--
-- Et rien d'autre. Pas de paiements, pas de fiches élèves, pas de comptes,
-- pas d'annonces. Le périmètre est volontairement étroit : un rôle qui peut
-- tout est un rôle qu'on n'ose donner à personne.
--
-- MODÈLE
--
-- `teacher_schools` dit où il a le droit d'exercer — un vacataire peut
-- servir deux écoles, et c'est le super-admin qui l'accorde.
-- `teacher_assignments` porte TOUT son pouvoir à l'intérieur d'une école :
-- une ligne = une classe × une matière. Aucune ligne, aucun droit.
-- Son école « active » reste `profiles.school_id` ; il en change avec le
-- sélecteur de l'en-tête, qui n'accepte que ses écoles habilitées.
--
-- `activity_log` répond à la question que pose tout directeur avant de
-- déléguer : « qu'est-ce qu'il a fait ? ». On écrit une ligne lisible par un
-- humain au moment de l'action, plutôt que de reconstruire l'histoire après
-- coup à partir des tables métier — un appel qui remplace le précédent ne
-- laisse sinon aucune trace de ce qu'il a effacé.
--
-- `subject` reste du texte libre, comme dans schedules / homework / exams /
-- grades. Une table de matières serait plus propre ; elle obligerait à
-- migrer cinq tables d'un coup. À faire ensemble, plus tard.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── 1. Le rôle ───────────────────────────────────────────────────────────────
-- `user_role` est un ENUM. Ajouter une valeur est possible dans une
-- transaction depuis PostgreSQL 12, mais la valeur neuve ne peut pas être
-- UTILISÉE dans la même transaction : « unsafe use of new value of enum
-- type ». D'où le `::text` partout plus bas — on compare du texte, jamais le
-- littéral d'énumération. C'est la seule raison de ces casts.
alter type user_role add value if not exists 'teacher';

-- ─── 2. Habilitation par école ───────────────────────────────────────────────
-- Deux niveaux, et c'est voulu.
--
-- `teacher_schools` dit OÙ un enseignant a le droit d'exercer. C'est le
-- super-admin qui l'accorde (et le directeur implicitement, en créant le
-- compte dans son école). `teacher_assignments` dit CE QU'IL Y FAIT, et
-- relève du directeur de cette école.
--
-- Un seul niveau ne marcherait pas : une école qui n'a pas encore créé ses
-- classes n'aurait aucune ligne, donc aucun enseignant rattachable, et le
-- super-admin n'aurait rien à cocher.
create table if not exists public.teacher_schools (
  id         uuid primary key default uuid_generate_v4(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  school_id  uuid not null references public.schools(id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_teacher_schools_unique
  on public.teacher_schools(teacher_id, school_id);
create index if not exists idx_teacher_schools_school
  on public.teacher_schools(school_id);

-- ─── 3. Affectations ──────────────────────────────────────────────────────────
create table if not exists public.teacher_assignments (
  id         uuid primary key default uuid_generate_v4(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  school_id  uuid not null references public.schools(id) on delete cascade,
  class_id   uuid not null references public.classes(id) on delete cascade,
  subject    text not null,
  created_at timestamptz not null default now()
);

-- Une classe × une matière n'est confiée qu'une fois au même enseignant.
create unique index if not exists idx_teacher_assignments_unique
  on public.teacher_assignments(teacher_id, class_id, subject);
create index if not exists idx_teacher_assignments_teacher
  on public.teacher_assignments(teacher_id);
create index if not exists idx_teacher_assignments_school
  on public.teacher_assignments(school_id);

comment on table public.teacher_assignments is
  'Tout le pouvoir d''un enseignant. Aucune ligne ici = aucun droit.';

-- ─── 4. Codes d'activation enseignant ────────────────────────────────────────
-- Même mécanisme que les codes élève (v3), parent (v13) et directeur (v16) :
-- personne ne choisit le mot de passe de quelqu'un d'autre.
create table if not exists public.teacher_codes (
  id         uuid primary key default uuid_generate_v4(),
  code       text not null unique,
  school_id  uuid not null references public.schools(id) on delete cascade,
  email      text not null,
  full_name  text not null,
  expires_at timestamptz,
  used_at    timestamptz,
  used_by    uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_teacher_codes_school
  on public.teacher_codes(school_id);
create index if not exists idx_teacher_codes_open
  on public.teacher_codes(school_id) where used_at is null;

-- RLS active, aucune policy permissive : tous les accès passent par la clé
-- de service. Un code lisible serait un compte offert.
alter table public.teacher_codes enable row level security;

-- ─── 5. Journal d'activité ───────────────────────────────────────────────────
create table if not exists public.activity_log (
  id         uuid primary key default uuid_generate_v4(),
  school_id  uuid not null references public.schools(id) on delete cascade,
  actor_id   uuid references public.profiles(id) on delete set null,
  actor_name text not null,
  action     text not null,
  summary    text not null,
  class_id   uuid references public.classes(id) on delete set null,
  subject    text,
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_school_date
  on public.activity_log(school_id, created_at desc);
create index if not exists idx_activity_actor
  on public.activity_log(actor_id, created_at desc);

comment on column public.activity_log.summary is
  'Phrase lisible telle quelle : « Appel de 6e A — 3 absents ».';

-- ─── 6. Fonctions d'habilitation ─────────────────────────────────────────────
create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role::text = 'teacher'
  );
$$;

-- Ai-je le droit d'exercer dans cette école ?
create or replace function public.teaches_at(p_school uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teacher_schools ts
     where ts.teacher_id = auth.uid() and ts.school_id = p_school
  );
$$;

-- Cette classe m'est-elle confiée, quelle que soit la matière ?
create or replace function public.teaches_class(p_class uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teacher_assignments ta
     where ta.teacher_id = auth.uid() and ta.class_id = p_class
  );
$$;

-- Cette classe ET cette matière ? C'est la garde des notes, devoirs, examens :
-- le professeur de mathématiques ne note pas l'arabe de ses propres élèves.
create or replace function public.teaches_class_subject(
  p_class uuid, p_subject text
) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teacher_assignments ta
     where ta.teacher_id = auth.uid()
       and ta.class_id = p_class
       and lower(ta.subject) = lower(p_subject)
  );
$$;

-- Cet élève est-il dans une de mes classes ? C'est la garde de l'appel, qui
-- ne connaît que `student_id`.
create or replace function public.teaches_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.students s
      join public.teacher_assignments ta on ta.class_id = s.class_id
     where s.id = p_student and ta.teacher_id = auth.uid()
  );
$$;

create or replace function public.teaches_student_subject(
  p_student uuid, p_subject text
) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.students s
      join public.teacher_assignments ta on ta.class_id = s.class_id
     where s.id = p_student
       and ta.teacher_id = auth.uid()
       and lower(ta.subject) = lower(p_subject)
  );
$$;

-- ─── 7. RLS ──────────────────────────────────────────────────────────────────
-- Les policies existantes ne sont PAS réécrites : on en AJOUTE une par table.
-- Les policies permissives se combinent en OU, donc une policy en plus n'ôte
-- jamais un droit à personne — c'est la méthode retenue en v18, et la seule
-- qui permette de livrer un rôle sans risquer de casser les quatre autres.

alter table public.teacher_schools enable row level security;

-- L'enseignant voit où il exerce ; le directeur voit qui exerce chez lui.
-- Seul le super-admin écrit : accorder une école est sa décision, pas celle
-- d'un directeur qui s'offrirait l'enseignant d'un confrère.
drop policy if exists teacher_schools_select on public.teacher_schools;
create policy teacher_schools_select on public.teacher_schools for select
  using (
    is_super_admin()
    or teacher_id = auth.uid()
    or (current_role_value()::text = 'director' and school_id = current_school_id())
  );

drop policy if exists teacher_schools_write on public.teacher_schools;
create policy teacher_schools_write on public.teacher_schools for all
  using (is_super_admin())
  with check (is_super_admin());

alter table public.teacher_assignments enable row level security;

-- Un enseignant lit ses propres affectations ; le directeur celles de son
-- école. L'écriture appartient au directeur et au super-admin : un
-- enseignant qui pourrait s'affecter une classe n'aurait plus de périmètre.
drop policy if exists teacher_assignments_select on public.teacher_assignments;
create policy teacher_assignments_select on public.teacher_assignments for select
  using (
    is_super_admin()
    or teacher_id = auth.uid()
    or (current_role_value()::text = 'director' and school_id = current_school_id())
  );

drop policy if exists teacher_assignments_write on public.teacher_assignments;
create policy teacher_assignments_write on public.teacher_assignments for all
  using (
    is_super_admin()
    or (current_role_value()::text = 'director' and school_id = current_school_id())
  )
  with check (
    is_super_admin()
    or (current_role_value()::text = 'director' and school_id = current_school_id())
  );

alter table public.activity_log enable row level security;

-- Le directeur lit le journal de son école, l'enseignant le sien. Personne
-- ne le modifie depuis le client : les lignes sont écrites par la clé de
-- service, au moment de l'action.
drop policy if exists activity_log_select on public.activity_log;
create policy activity_log_select on public.activity_log for select
  using (
    is_super_admin()
    or actor_id = auth.uid()
    or (current_role_value()::text = 'director' and school_id = current_school_id())
  );

-- Classes : l'enseignant voit celles qu'on lui a confiées.
drop policy if exists classes_teacher_select on public.classes;
create policy classes_teacher_select on public.classes for select
  using (is_teacher() and teaches_class(id));

-- Élèves : ceux de ses classes, et rien de plus. Il n'a aucun accès aux
-- paiements ni aux comptes des familles — ces tables n'ont pas de policy
-- enseignant, donc pour lui elles sont vides.
drop policy if exists students_teacher_select on public.students;
create policy students_teacher_select on public.students for select
  using (is_teacher() and class_id is not null and teaches_class(class_id));

-- Emploi du temps : lecture de ses classes.
drop policy if exists schedules_teacher_select on public.schedules;
create policy schedules_teacher_select on public.schedules for select
  using (is_teacher() and teaches_class(class_id));

-- Appel : lecture et écriture des absences de ses élèves.
drop policy if exists absences_teacher_select on public.absences;
create policy absences_teacher_select on public.absences for select
  using (is_teacher() and teaches_student(student_id));

drop policy if exists absences_teacher_write on public.absences;
create policy absences_teacher_write on public.absences for all
  using (is_teacher() and teaches_student(student_id))
  with check (is_teacher() and teaches_student(student_id));

-- Notes : sa matière, ses élèves.
drop policy if exists grades_teacher_select on public.grades;
create policy grades_teacher_select on public.grades for select
  using (is_teacher() and teaches_student_subject(student_id, subject));

drop policy if exists grades_teacher_write on public.grades;
create policy grades_teacher_write on public.grades for all
  using (is_teacher() and teaches_student_subject(student_id, subject))
  with check (is_teacher() and teaches_student_subject(student_id, subject));

-- Devoirs et examens : sa matière, ses classes.
drop policy if exists homework_teacher_select on public.homework;
create policy homework_teacher_select on public.homework for select
  using (is_teacher() and teaches_class(class_id));

drop policy if exists homework_teacher_write on public.homework;
create policy homework_teacher_write on public.homework for all
  using (is_teacher() and teaches_class_subject(class_id, subject))
  with check (is_teacher() and teaches_class_subject(class_id, subject));

drop policy if exists exams_teacher_select on public.exams;
create policy exams_teacher_select on public.exams for select
  using (is_teacher() and teaches_class(class_id));

drop policy if exists exams_teacher_write on public.exams;
create policy exams_teacher_write on public.exams for all
  using (is_teacher() and teaches_class_subject(class_id, subject))
  with check (is_teacher() and teaches_class_subject(class_id, subject));

-- L'enseignant lit le nom de son école (en-tête, sélecteur d'école).
drop policy if exists schools_teacher_select on public.schools;
create policy schools_teacher_select on public.schools for select
  using (is_teacher() and teaches_at(id));

-- ─── 8. Droits d'API ─────────────────────────────────────────────────────────
-- Même raison qu'en v15 : les projets Supabase récents n'accordent plus rien
-- aux rôles d'API sur `public`, et une table neuve répond alors 42501.
grant select, insert, update, delete on public.teacher_schools
  to authenticated, service_role;
grant select, insert, update, delete on public.teacher_assignments
  to authenticated, service_role;
grant select, insert, update, delete on public.activity_log
  to authenticated, service_role;
grant select, insert, update, delete on public.teacher_codes to service_role;

notify pgrst, 'reload schema';

-- ─── Contrôle ────────────────────────────────────────────────────────────────
select tablename, rowsecurity from pg_tables
 where schemaname = 'public'
   and tablename in ('teacher_schools', 'teacher_assignments',
                     'teacher_codes', 'activity_log')
 order by tablename;

-- Les rôles connus, lus depuis le catalogue plutôt que par `enum_range` :
-- on évite toute référence à la valeur fraîchement ajoutée dans la même
-- transaction.
select e.enumlabel as role
  from pg_enum e join pg_type t on t.oid = e.enumtypid
 where t.typname = 'user_role'
 order by e.enumsortorder;
