-- ─────────────────────────────────────────────────────────────────────────────
-- v26 — Notifications sur le téléphone (Web Push)
--
-- Une ligne par téléphone (ou navigateur) qui a accepté les notifications.
-- Un même compte peut en avoir plusieurs : le téléphone du parent, celui du
-- second parent connecté au même compte, une tablette…
--
-- `endpoint`, `p256dh` et `auth` viennent du navigateur (PushSubscription) :
-- c'est l'adresse où le service de notifications du téléphone attend nos
-- messages, et les clés pour les chiffrer. Ils ne donnent accès à rien
-- d'autre qu'à l'envoi d'une notification vers CE téléphone.
-- `locale` : la langue de l'application au moment de l'abonnement, pour
-- écrire la notification dans la langue de la personne.
--
-- Écriture et lecture : uniquement par le serveur (clé de service), depuis
-- les actions `savePushSubscription` / `removePushSubscription`, qui
-- vérifient que l'abonnement appartient bien au compte connecté. Aucune
-- policy ouverte : la RLS refuse tout accès direct.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.push_subscriptions (
  id          uuid primary key default uuid_generate_v4(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  locale      text not null default 'fr',
  user_agent  text,
  created_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_profile
  on public.push_subscriptions(profile_id);

alter table public.push_subscriptions enable row level security;

-- Le super-admin peut lire (diagnostic) ; personne d'autre n'y touche
-- directement.
drop policy if exists push_subscriptions_admin on public.push_subscriptions;
create policy push_subscriptions_admin on public.push_subscriptions for select
  using (public.is_super_admin());

grant select, insert, update, delete on public.push_subscriptions to service_role;

notify pgrst, 'reload schema';
