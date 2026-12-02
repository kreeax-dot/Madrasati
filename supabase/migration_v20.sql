-- ─────────────────────────────────────────────────────────────────────────────
-- v20 — Notes et bulletins
--
-- Le produit savait annoncer un examen mais pas en consigner le résultat.
-- C'est l'absence la plus visible face à un concurrent : une école regarde
-- d'abord si elle peut sortir un bulletin.
--
-- CHOIX DE MODÈLE
--
-- • Note sur 20, au demi-point près — le barème algérien.
-- • Coefficient porté par la note et non par la matière : une composition
--   pèse plus qu'une interrogation, et le coefficient d'une matière change
--   d'un niveau à l'autre. Le mettre ici évite une table de plus.
-- • `subject` en texte libre, comme dans `schedules`, `homework` et `exams`.
--   Une table de matières serait plus propre, mais elle obligerait à migrer
--   les quatre autres tables d'un coup : à faire ensemble, plus tard.
-- • Trimestre 1 à 3, explicite, plutôt que déduit de la date : une note
--   rattrapée en janvier peut compter pour le premier trimestre.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.grades (
  id          uuid primary key default uuid_generate_v4(),
  school_id   uuid not null references public.schools(id) on delete cascade,
  student_id  uuid not null references public.students(id) on delete cascade,
  subject     text not null,
  term        smallint not null check (term between 1 and 3),
  score       numeric(4,2) not null check (score >= 0 and score <= 20),
  coefficient smallint not null default 1 check (coefficient between 1 and 10),
  kind        text,
  graded_on   date,
  comment     text,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

comment on column public.grades.score is 'Note sur 20.';
comment on column public.grades.kind is
  'Nature de l''évaluation : interrogation, devoir, composition…';

-- Le bulletin lit toutes les notes d'un élève pour un trimestre ; la saisie
-- lit celles d'une classe pour une matière. Deux index, deux usages.
create index if not exists idx_grades_student_term
  on public.grades(student_id, term);
create index if not exists idx_grades_school_subject
  on public.grades(school_id, subject, term);

alter table public.grades enable row level security;

-- Lecture : le directeur pour son école, l'élève pour lui-même, les parents
-- pour leurs enfants. La clause école est QUALIFIÉE PAR LE RÔLE — sans cela
-- elle serait vraie pour tout membre de l'école et exposerait les notes de
-- tous les élèves (c'est l'erreur corrigée en v19).
drop policy if exists grades_select on public.grades;
create policy grades_select on public.grades for select
  using (
    is_super_admin()
    or (current_role_value() = 'director' and school_id = current_school_id())
    or exists (
      select 1 from public.students s
      where s.id = grades.student_id
        and (
          s.parent_id = auth.uid()
          or is_parent_of(s.id)
          or exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.student_id = s.id
          )
        )
    )
  );

-- Écriture : le directeur de l'école, personne d'autre.
drop policy if exists grades_director_write on public.grades;
create policy grades_director_write on public.grades for all
  using (
    is_super_admin()
    or (current_role_value() = 'director' and school_id = current_school_id())
  )
  with check (
    is_super_admin()
    or (current_role_value() = 'director' and school_id = current_school_id())
  );

notify pgrst, 'reload schema';

-- Contrôle : une ligne, avec rowsecurity à true.
select tablename, rowsecurity from pg_tables
 where schemaname = 'public' and tablename = 'grades';
