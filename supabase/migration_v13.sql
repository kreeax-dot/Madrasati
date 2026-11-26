-- Madrasati v13 : COMPTES PARENTS.
--
-- Pourquoi cette migration
-- ------------------------
-- Jusqu'ici le rôle `parent` existait dans l'enum, était lu par les pages et
-- par les politiques RLS… mais AUCUN parcours ne pouvait l'attribuer. Le seul
-- auto-enregistrement (actions/signup.ts) crée un profil `student`. Autrement
-- dit : impossible de créer un compte parent sans SQL manuel.
--
-- Or dans une école primaire ou une crèche, le parent EST l'utilisateur :
-- c'est lui qui paie, lit les annonces et consulte les absences.
--
-- Ce que fait cette migration
-- ---------------------------
--   1. `parent_codes` : codes à usage unique, générés par le directeur pour
--      un élève donné, remis au parent de cet élève. Même forme que
--      `student_codes` pour que les deux parcours restent symétriques.
--   2. Index + RLS alignés sur `student_codes`.
--   3. Index sur `students.parent_id` (il existait déjà en v2, on le garde
--      idempotent ici au cas où la base ait dérivé).
--
-- Un parent peut avoir PLUSIEURS enfants : un profil parent, et autant de
-- lignes `students` dont `parent_id` pointe vers lui. Le directeur génère un
-- code par enfant ; le parent les consomme l'un après l'autre avec le même
-- email, et chaque consommation rattache un enfant de plus au même compte.
--
-- Idempotente : chaque instruction utilise `if not exists` / `drop ... if exists`.

create extension if not exists "uuid-ossp";

-- ─── 1. TABLE ────────────────────────────────────────────────────────────────
create table if not exists public.parent_codes (
  id          uuid primary key default uuid_generate_v4(),
  code        text not null unique,
  student_id  uuid not null references public.students(id) on delete cascade,
  school_id   uuid not null references public.schools(id) on delete cascade,
  expires_at  timestamptz,
  used_at     timestamptz,
  used_by     uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ─── 2. INDEXES ──────────────────────────────────────────────────────────────
create index if not exists idx_parent_codes_code
  on public.parent_codes(code) where used_at is null;
create index if not exists idx_parent_codes_student
  on public.parent_codes(student_id);
create index if not exists idx_parent_codes_school
  on public.parent_codes(school_id);

-- `students.parent_id` porte toute la lecture côté parent — sans index, la
-- page /students d'un parent fait un seq scan sur toute l'école.
create index if not exists idx_students_parent on public.students(parent_id);

-- ─── 3. RLS ──────────────────────────────────────────────────────────────────
alter table public.parent_codes enable row level security;

-- Seul le directeur de l'école (ou le super admin) voit et gère ses codes.
-- La consommation d'un code à l'inscription passe par la clé service-role
-- côté serveur, donc elle n'a pas besoin de politique ici.
drop policy if exists "parent_codes_director" on public.parent_codes;
create policy "parent_codes_director" on public.parent_codes for all
  using (
    public.is_super_admin()
    or (public.current_role_value() = 'director' and school_id = public.current_school_id())
  )
  with check (
    public.is_super_admin()
    or (public.current_role_value() = 'director' and school_id = public.current_school_id())
  );

-- ─── 4. RELOAD POSTGREST SCHEMA CACHE ────────────────────────────────────────
notify pgrst, 'reload schema';
