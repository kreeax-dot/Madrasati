-- ─────────────────────────────────────────────────────────────────────────────
-- v16 — Codes d'activation des comptes directeur
--
-- POURQUOI
--
-- Jusqu'ici le super-admin choisissait le mot de passe du directeur et le lui
-- transmettait. Trois défauts : le créateur connaît le mot de passe de son
-- client, il circule par un canal non sûr (message, papier, oral), et le
-- directeur n'a aucune raison de le changer.
--
-- Désormais la création d'un directeur ne crée pas de compte : elle émet un
-- code à usage unique. Le compte naît à la première connexion, quand le
-- directeur choisit lui-même son mot de passe. C'est le même mécanisme que
-- les codes élève (v3) et parent (v13), étendu au troisième rôle.
--
-- L'email est saisi par le créateur et porté par le code : c'est lui qui
-- servira pour « mot de passe oublié ». Une faute de frappe ici laisse le
-- directeur sans moyen de récupération — la console permet de la corriger.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.director_codes (
  id          uuid primary key default uuid_generate_v4(),
  code        text not null unique,
  school_id   uuid not null references public.schools(id) on delete cascade,
  email       text not null,
  full_name   text not null,
  expires_at  timestamptz,
  used_at     timestamptz,
  used_by     uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists idx_director_codes_school on public.director_codes(school_id);
create index if not exists idx_director_codes_open
  on public.director_codes(school_id)
  where used_at is null;

-- RLS activée sans aucune policy permissive : tous les accès passent par la
-- clé de service (super-admin), qui contourne la RLS. Personne d'autre ne
-- doit pouvoir lire la table — un code lisible serait un compte directeur
-- offert.
alter table public.director_codes enable row level security;

drop policy if exists director_codes_no_public_access on public.director_codes;

notify pgrst, 'reload schema';

-- Contrôle : doit renvoyer une ligne, avec rowsecurity = true.
select tablename, rowsecurity
  from pg_tables
 where schemaname = 'public' and tablename = 'director_codes';
