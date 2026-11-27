-- ─────────────────────────────────────────────────────────────────────────────
-- v15 — Droits d'accès du Data API sur le schéma public
--
-- POURQUOI CETTE MIGRATION EXISTE
--
-- Les projets Supabase créés récemment n'accordent plus automatiquement les
-- privilèges sur `public` aux rôles de l'API (`anon`, `authenticated`,
-- `service_role`). Les tables sont bien là, les policies RLS aussi, mais
-- chaque requête repart avec :
--
--   42501  permission denied for table schools
--   hint   GRANT SELECT ON public.schools TO service_role;
--
-- Symptôme trompeur : l'application se comporte exactement comme si les
-- migrations n'avaient pas été appliquées. Elles l'ont été — il manque
-- seulement les GRANT.
--
-- SÉCURITÉ
--
-- Accorder largement aux rôles de l'API est le fonctionnement normal de
-- Supabase : ce n'est pas le GRANT qui protège les données, c'est la RLS.
-- Pour que ce soit vrai ici, l'étape 1 réactive la RLS sur TOUTE table du
-- schéma `public` qui ne l'aurait pas — on ne donne jamais de droits à `anon`
-- sur une table non protégée. L'étape 3 affiche le résultat : toute ligne
-- rendue par la dernière requête est une table à examiner.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── 1. RLS D'ABORD, GRANTS ENSUITE ──────────────────────────────────────────
do $$
declare
  r record;
begin
  for r in
    select tablename
      from pg_tables
     where schemaname = 'public'
  loop
    execute format(
      'alter table public.%I enable row level security',
      r.tablename
    );
  end loop;
end
$$;

-- ─── 2. PRIVILÈGES DES RÔLES DE L'API ────────────────────────────────────────
grant usage on schema public to anon, authenticated, service_role;

grant all on all tables    in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all functions in schema public to anon, authenticated, service_role;

-- Les objets créés plus tard héritent des mêmes droits, sinon la prochaine
-- migration qui ajoute une table recrée exactement ce problème.
alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on functions to anon, authenticated, service_role;

-- ─── 3. RELOAD POSTGREST SCHEMA CACHE ────────────────────────────────────────
notify pgrst, 'reload schema';

-- ─── 4. CONTRÔLE ─────────────────────────────────────────────────────────────
-- Doit renvoyer « Success. No rows returned ». Chaque ligne rendue est une
-- table du schéma public SANS RLS : à corriger avant de mettre en ligne.
select tablename as table_sans_rls
  from pg_tables
 where schemaname = 'public'
   and not rowsecurity;
