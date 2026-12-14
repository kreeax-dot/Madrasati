-- ─────────────────────────────────────────────────────────────────────────────
-- v23 — Cloisonnement des photos
--
-- LE PROBLÈME
--
-- La policy `photos_select` (v7) contenait `or school_id = current_school_id()`
-- sans qualifier le rôle. `current_school_id()` renvoie l'école de TOUT compte
-- connecté, parent et élève compris : la condition était donc vraie pour
-- chaque membre de l'école. Résultat : un parent voyait les photos de toutes
-- les classes, et les photos individuelles de tous les enfants.
--
-- C'est exactement l'erreur corrigée en v19 sur les élèves, les paiements et
-- les absences. Les photos avaient été oubliées.
--
-- LA RÈGLE, DÉSORMAIS
--
--   • le directeur voit toutes les photos de son école ;
--   • une photo de CLASSE est vue par les élèves de cette classe et leurs
--     parents ;
--   • une photo INDIVIDUELLE n'est vue que par cet élève et ses parents.
--
-- La policy `photos_coparent_select` (v18, second parent) est conservée : elle
-- applique déjà cette règle aux co-parents.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

drop policy if exists "photos_select" on public.photos;
create policy "photos_select" on public.photos for select
  using (
    public.is_super_admin()
    or (
      public.current_role_value() = 'director'
      and school_id = public.current_school_id()
    )
    -- Photo de classe : un élève de cette classe dont je suis le parent ou
    -- le compte.
    or (
      photos.class_id is not null and exists (
        select 1 from public.students s
        where s.class_id = photos.class_id
          and s.school_id = photos.school_id
          and (
            s.parent_id = auth.uid()
            or public.is_parent_of(s.id)
            or exists (
              select 1 from public.profiles p
              where p.id = auth.uid() and p.student_id = s.id
            )
          )
      )
    )
    -- Photo individuelle : seulement l'élève concerné et ses parents.
    or (
      photos.student_id is not null and exists (
        select 1 from public.students s
        where s.id = photos.student_id
          and (
            s.parent_id = auth.uid()
            or public.is_parent_of(s.id)
            or exists (
              select 1 from public.profiles p
              where p.id = auth.uid() and p.student_id = s.id
            )
          )
      )
    )
  );

notify pgrst, 'reload schema';

-- Contrôle : la policy n'a plus de clause école non qualifiée.
select policyname, qual
  from pg_policies
 where schemaname = 'public' and tablename = 'photos' and policyname = 'photos_select';
