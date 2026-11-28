-- ─────────────────────────────────────────────────────────────────────────────
-- v17 — Messages : réponse autorisée ou non + mode des comptes famille
--
-- 1. messages.allow_reply
--
-- Toutes les communications d'une école ne sont pas des conversations.
-- « Réunion jeudi 14h » n'appelle pas de réponse, et un directeur qui écrit à
-- 300 familles ne veut pas 300 fils ouverts. À l'inverse « votre fils a été
-- malade » en appelle une. C'est l'expéditeur qui sait, donc c'est lui qui
-- décide, message par message.
--
-- `true` par défaut : les messages déjà envoyés restent des conversations, et
-- une école qui ne touche jamais à ce réglage garde le comportement actuel.
--
-- 2. schools.features.parentAccounts
--
-- Les écoles ne fonctionnent pas toutes pareil. Dans une crèche ou une
-- primaire, l'élève n'a pas de téléphone : le compte est celui des parents.
-- Au collège, l'élève a le sien et les parents veulent le leur. Le choix est
-- donc par école, pas par produit.
--
--   true  (défaut) → deux comptes distincts : un élève, un parent
--   false           → un seul compte par élève, utilisé par la famille
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── 1. RÉPONSE AUTORISÉE ────────────────────────────────────────────────────
alter table public.messages
  add column if not exists allow_reply boolean not null default true;

comment on column public.messages.allow_reply is
  'false = message d''information : le destinataire ne peut pas répondre dans ce fil.';

-- ─── 2. MODE DES COMPTES FAMILLE ─────────────────────────────────────────────
-- `features` est un jsonb ; on ajoute la clé aux écoles qui ne l'ont pas
-- encore, sans toucher aux autres réglages.
update public.schools
   set features = coalesce(features, '{}'::jsonb)
                  || jsonb_build_object('parentAccounts', true)
 where features is null
    or not (features ? 'parentAccounts');

-- ─── 3. RELOAD POSTGREST SCHEMA CACHE ────────────────────────────────────────
notify pgrst, 'reload schema';

-- ─── 4. CONTRÔLE ─────────────────────────────────────────────────────────────
-- Doit renvoyer une ligne par école, toutes avec parent_accounts renseigné.
select name,
       features ->> 'parentAccounts' as parent_accounts
  from public.schools
 order by name;
