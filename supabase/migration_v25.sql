-- ─────────────────────────────────────────────────────────────────────────────
-- v25 — Demandes de démonstration
--
-- Le formulaire « Demander une démonstration » du site public enregistre
-- chaque demande ici. Le super-admin les retrouve dans la console
-- (/adash/demandes) et peut les marquer comme traitées.
--
-- Écriture : uniquement par le serveur (clé de service), depuis l'action du
-- formulaire, qui valide et filtre les robots. Aucun visiteur n'écrit ni ne
-- lit directement cette table.
-- Lecture : le super-admin seulement.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.demo_requests (
  id            uuid primary key default uuid_generate_v4(),
  created_at    timestamptz not null default now(),
  school_name   text not null,
  contact_name  text not null,
  role          text,
  email         text,
  phone         text,
  city          text,
  school_kind   text,
  students      text,
  message       text,
  locale        text,
  status        text not null default 'new' check (status in ('new', 'contacted', 'done'))
);

create index if not exists idx_demo_requests_created
  on public.demo_requests(created_at desc);

alter table public.demo_requests enable row level security;

drop policy if exists demo_requests_admin on public.demo_requests;
create policy demo_requests_admin on public.demo_requests for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

grant select, insert, update, delete on public.demo_requests to service_role;
grant select, update on public.demo_requests to authenticated;

notify pgrst, 'reload schema';

select tablename, rowsecurity from pg_tables
 where schemaname = 'public' and tablename = 'demo_requests';
