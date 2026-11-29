-- ─────────────────────────────────────────────────────────────────────────────
-- v18 — Deux parents par élève (père / mère)
--
-- POURQUOI UNE TABLE DE LIAISON
--
-- `students.parent_id` ne porte qu'un parent. Pour un couple séparé, les deux
-- doivent voir la scolarité sans se partager un mot de passe. Un
-- `parent_id_2` réglerait le cas d'aujourd'hui et bloquerait celui de demain
-- (tuteur, grand-parent) : on passe donc par une table de liaison.
--
-- POURQUOI ON N'A RÉÉCRIT AUCUNE POLICY
--
-- Onze policies en vigueur contiennent `s.parent_id = auth.uid()`. Les
-- réécrire, c'est onze occasions de laisser passer un parent vers l'enfant
-- d'une autre famille. Or PostgreSQL combine les policies PERMISSIVES en OU :
-- il suffit d'en AJOUTER une par table pour le second parent. Les policies
-- existantes continuent de fonctionner à l'identique pour le premier, et le
-- comportement actuel ne peut pas régresser.
--
-- ÉTAT DE TRANSITION, ASSUMÉ
--
-- `students.parent_id` reste le « premier parent » : les anciennes policies
-- s'appuient dessus. `student_parents` contient TOUS les parents, premier
-- compris (rempli par la reprise ci-dessous). Côté application, on lit
-- `student_parents` et on écrit les deux.
--
-- Idempotente : rejouable sans risque, y compris après un échec en cours de
-- route — chaque objet est créé en `if not exists` et chaque policy est
-- supprimée avant d'être recréée.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── 1. TABLE DE LIAISON ─────────────────────────────────────────────────────
create table if not exists public.student_parents (
  student_id uuid not null references public.students(id) on delete cascade,
  parent_id  uuid not null references public.profiles(id) on delete cascade,
  -- Information, jamais un droit : les deux parents ont le même accès.
  relation   text,
  created_at timestamptz not null default now(),
  primary key (student_id, parent_id)
);

create index if not exists idx_student_parents_parent
  on public.student_parents(parent_id);
create index if not exists idx_student_parents_student
  on public.student_parents(student_id);

-- ─── 2. REPRISE DE L'EXISTANT ────────────────────────────────────────────────
-- Tout parent déjà rattaché par `students.parent_id` entre dans la table.
insert into public.student_parents (student_id, parent_id)
select s.id, s.parent_id
  from public.students s
 where s.parent_id is not null
on conflict do nothing;

-- ─── 3. HELPER ───────────────────────────────────────────────────────────────
-- `security definer` : la fonction doit lire `student_parents` sans que la
-- RLS de cette table ne la bloque, sinon la policy qui l'appelle ne verrait
-- jamais rien.
create or replace function public.is_parent_of(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.student_parents sp
     where sp.student_id = p_student
       and sp.parent_id  = auth.uid()
  );
$$;

-- ─── 4. RLS DE LA TABLE DE LIAISON ───────────────────────────────────────────
alter table public.student_parents enable row level security;

drop policy if exists student_parents_own on public.student_parents;
create policy student_parents_own on public.student_parents for select
  using (parent_id = auth.uid() or is_super_admin());

-- Les écritures passent par les server actions (clé de service) : aucune
-- policy d'écriture, donc aucun parent ne peut se rattacher un enfant.

-- ─── 5. POLICIES ADDITIVES — UNE PAR TABLE ───────────────────────────────────
-- Chacune n'ouvre QUE le second parent. La lecture du premier reste portée
-- par les policies d'origine.

drop policy if exists students_coparent_select on public.students;
create policy students_coparent_select on public.students for select
  using (is_parent_of(id));

drop policy if exists payments_coparent_select on public.payments;
create policy payments_coparent_select on public.payments for select
  using (is_parent_of(student_id));

drop policy if exists absences_coparent_select on public.absences;
create policy absences_coparent_select on public.absences for select
  using (is_parent_of(student_id));

drop policy if exists remedials_coparent_select on public.remedials;
create policy remedials_coparent_select on public.remedials for select
  using (is_parent_of(student_id));

-- Tables rattachées à la CLASSE et non à l'élève : on passe par les enfants
-- du parent. `exams` en fait partie — il porte `class_id`, pas `student_id`,
-- contrairement à `remedials` : un devoir surveillé concerne une classe
-- entière, un rattrapage un élève précis.
drop policy if exists classes_coparent_select on public.classes;
create policy classes_coparent_select on public.classes for select
  using (
    exists (
      select 1 from public.student_parents sp
        join public.students s on s.id = sp.student_id
       where sp.parent_id = auth.uid() and s.class_id = classes.id
    )
  );

drop policy if exists exams_coparent_select on public.exams;
create policy exams_coparent_select on public.exams for select
  using (
    exists (
      select 1 from public.student_parents sp
        join public.students s on s.id = sp.student_id
       where sp.parent_id = auth.uid() and s.class_id = exams.class_id
    )
  );

drop policy if exists schedules_coparent_select on public.schedules;
create policy schedules_coparent_select on public.schedules for select
  using (
    exists (
      select 1 from public.student_parents sp
        join public.students s on s.id = sp.student_id
       where sp.parent_id = auth.uid() and s.class_id = schedules.class_id
    )
  );

drop policy if exists homework_coparent_select on public.homework;
create policy homework_coparent_select on public.homework for select
  using (
    exists (
      select 1 from public.student_parents sp
        join public.students s on s.id = sp.student_id
       where sp.parent_id = auth.uid() and s.class_id = homework.class_id
    )
  );

-- Tables rattachées à l'ÉCOLE.
drop policy if exists canteen_coparent_select on public.canteen_menus;
create policy canteen_coparent_select on public.canteen_menus for select
  using (
    exists (
      select 1 from public.student_parents sp
        join public.students s on s.id = sp.student_id
       where sp.parent_id = auth.uid() and s.school_id = canteen_menus.school_id
    )
  );

drop policy if exists announcements_coparent_select on public.announcements;
create policy announcements_coparent_select on public.announcements for select
  using (
    exists (
      select 1 from public.student_parents sp
        join public.students s on s.id = sp.student_id
       where sp.parent_id = auth.uid() and s.school_id = announcements.school_id
    )
  );

-- Photos : soit celles de l'enfant, soit celles de sa classe.
drop policy if exists photos_coparent_select on public.photos;
create policy photos_coparent_select on public.photos for select
  using (
    exists (
      select 1 from public.student_parents sp
        join public.students s on s.id = sp.student_id
       where sp.parent_id = auth.uid()
         and (s.id = photos.student_id or s.class_id = photos.class_id)
    )
  );

-- ─── 6. RELOAD POSTGREST SCHEMA CACHE ────────────────────────────────────────
notify pgrst, 'reload schema';

-- ─── 7. CONTRÔLE ─────────────────────────────────────────────────────────────
-- Chaque élève déjà rattaché doit apparaître une fois dans la table.
select
  (select count(*) from public.students where parent_id is not null) as parents_hérités,
  (select count(*) from public.student_parents)                      as liens_crees;
