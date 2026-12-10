-- ─────────────────────────────────────────────────────────────────────────────
-- v22 — Annonces ciblées par classe
--
-- Jusqu'ici une annonce partait à toute l'école. Une sortie de CM2 ou une
-- réunion des parents de 6e A ne concerne pourtant qu'une classe : l'envoyer
-- à tout le monde noie l'information utile et habitue les familles à ne plus
-- lire.
--
-- MODÈLE
--
--   class_id NULL  → toute l'école (le cas par défaut, inchangé)
--   class_id posé  → seulement les élèves de cette classe et leurs parents
--
-- `on delete cascade` : si la classe disparaît, ses annonces aussi. Un
-- `set null` les aurait transformées en annonces pour toute l'école — une
-- information privée d'une classe diffusée à tous.
--
-- LECTURE
--
-- L'ancienne policy contenait `or school_id = current_school_id()` sans
-- qualifier le rôle : vraie pour tout membre de l'école. Sans conséquence
-- tant que toutes les annonces étaient publiques ; avec des annonces de
-- classe, elle les montrerait à toutes les familles. C'est exactement
-- l'erreur corrigée en v19 sur les élèves et les paiements. La policy est
-- donc réécrite avec la clause directeur qualifiée.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.announcements
  add column if not exists class_id uuid
  references public.classes(id) on delete cascade;

create index if not exists idx_announcements_class
  on public.announcements(class_id)
  where class_id is not null;

comment on column public.announcements.class_id is
  'NULL = toute l''école ; sinon seulement cette classe (élèves et parents).';

drop policy if exists "announcements_select" on public.announcements;
create policy "announcements_select" on public.announcements for select
  using (
    public.is_super_admin()
    -- Le directeur voit toutes les annonces de son école, ciblées ou non.
    or (
      public.current_role_value() = 'director'
      and school_id = public.current_school_id()
    )
    -- Familles et élèves : une annonce pour toute l'école si l'un de « leurs »
    -- élèves est dans cette école, une annonce de classe seulement si l'un de
    -- leurs élèves est DANS cette classe.
    or exists (
      select 1 from public.students s
      where s.school_id = announcements.school_id
        and (announcements.class_id is null or s.class_id = announcements.class_id)
        and (
          s.parent_id = auth.uid()
          or public.is_parent_of(s.id)
          or exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.student_id = s.id
          )
        )
    )
  );

notify pgrst, 'reload schema';

-- Contrôle : la colonne existe.
select column_name, data_type
  from information_schema.columns
 where table_schema = 'public'
   and table_name = 'announcements'
   and column_name = 'class_id';
