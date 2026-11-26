-- Madrasati v14 : FACTURATION EN MASSE + REÇUS CONFORMES.
--
-- Pourquoi
-- --------
-- `createPayment` ne crée qu'UNE échéance à la fois, par formulaire. Pour une
-- école de 200 élèves sur 9 mois de scolarité, c'est 1800 saisies manuelles :
-- aucun directeur ne le fera, et c'est précisément ce qu'Ecolia met en avant
-- (« facturation en masse, par élève, par classe ou par niveau entier »).
--
-- Cette migration ajoute ce qu'il faut pour :
--   1. Un reçu opposable : NIF et RC de l'école, numéro de reçu, mode de
--      règlement. En Algérie une facture sans NIF/RC ne vaut rien, et le
--      décret 26-310 soumet désormais les écoles privées à une inspection
--      financière — le directeur doit pouvoir sortir ses états.
--   2. Les index qui manquent sur les tris réels de la page paiements.
--
-- Idempotente.

-- ─── 1. IDENTITÉ FISCALE DE L'ÉCOLE ──────────────────────────────────────────
alter table public.schools add column if not exists nif   text;
alter table public.schools add column if not exists rc    text;
alter table public.schools add column if not exists email text;

comment on column public.schools.nif is
  'Numéro d''identification fiscale, imprimé sur les reçus.';
comment on column public.schools.rc is
  'Numéro de registre de commerce, imprimé sur les reçus.';

-- ─── 2. REÇUS ────────────────────────────────────────────────────────────────
alter table public.payments add column if not exists receipt_no text;
alter table public.payments add column if not exists method     text;
alter table public.payments add column if not exists note       text;

comment on column public.payments.receipt_no is
  'Numéro de reçu, attribué à l''encaissement. Unique par école.';
comment on column public.payments.method is
  'Mode de règlement : especes | cheque | virement.';

-- Un numéro de reçu ne doit jamais être réutilisé à l'intérieur d'une école.
-- Index partiel : les échéances non encaissées n'ont pas de numéro.
create unique index if not exists idx_payments_receipt_unique
  on public.payments(school_id, receipt_no)
  where receipt_no is not null;

-- ─── 3. INDEX MANQUANTS ──────────────────────────────────────────────────────
-- La page /payments trie par due_date et filtre par statut ; sans ces index
-- une école avec deux ans d'historique fait un seq scan à chaque affichage.
create index if not exists idx_payments_school_due
  on public.payments(school_id, due_date desc);
create index if not exists idx_payments_status
  on public.payments(school_id, status);
create index if not exists idx_absences_date
  on public.absences(school_id, date desc);

-- ─── 4. COMPTEUR DE REÇUS ────────────────────────────────────────────────────
-- Numérotation continue par école et par année civile : 2026-0001, 2026-0002…
-- Calculée côté base pour qu'un double clic ne produise pas deux fois le
-- même numéro.
create or replace function public.next_receipt_no(p_school_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year  text := to_char(now(), 'YYYY');
  v_count int;
begin
  select count(*) + 1
    into v_count
    from public.payments
   where school_id = p_school_id
     and receipt_no like v_year || '-%';

  return v_year || '-' || lpad(v_count::text, 4, '0');
end;
$$;

-- ─── 5. RELOAD POSTGREST SCHEMA CACHE ────────────────────────────────────────
notify pgrst, 'reload schema';
