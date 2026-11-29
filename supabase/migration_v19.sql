-- ─────────────────────────────────────────────────────────────────────────────
-- v19 — Cloisonnement des familles (correctif de confidentialité)
--
-- CE QUI NE VA PAS
--
-- Trois policies de lecture contiennent, avant la branche parent :
--
--     or school_id = current_school_id()
--
-- `current_school_id()` renvoie l'école du compte connecté — y compris pour
-- un parent ou un élève. La condition est donc vraie pour TOUT membre de
-- l'école, et la branche « cet élève est mon enfant » juste en dessous ne
-- sert plus à rien.
--
-- Concrètement, dans une école de 300 élèves, n'importe quel parent pouvait
-- lire :
--   • students  → nom et date de naissance des 300 élèves
--   • payments  → montants, échéances et impayés de toutes les familles
--   • absences  → absences de tous les enfants
--
-- Les policies d'ÉCRITURE n'étaient pas concernées : elles portent déjà
-- `current_role_value() = 'director'`. C'est exactement ce qui manquait ici.
--
-- CE QU'ON NE TOUCHE PAS
--
-- `classes`, `schedules`, `homework`, `canteen_menus`, `announcements`
-- gardent l'accès à l'échelle de l'école : un emploi du temps, un menu ou
-- une annonce ne sont pas des données personnelles, et les restreindre
-- casserait des écrans légitimes.
--
-- Les deux parents (migration v18) sont pris en compte via `is_parent_of`.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── ÉLÈVES ──────────────────────────────────────────────────────────────────
drop policy if exists "students_select" on public.students;
create policy "students_select" on public.students for select
  using (
    is_super_admin()
    -- Qualifié par le rôle : c'est la correction.
    or (current_role_value() = 'director' and school_id = current_school_id())
    or parent_id = auth.uid()
    or is_parent_of(id)
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.student_id = students.id
    )
  );

-- ─── PAIEMENTS ───────────────────────────────────────────────────────────────
drop policy if exists "payments_select" on public.payments;
create policy "payments_select" on public.payments for select
  using (
    is_super_admin()
    or (current_role_value() = 'director' and school_id = current_school_id())
    or exists (
      select 1 from public.students s
      where s.id = payments.student_id
        and (
          s.parent_id = auth.uid()
          or is_parent_of(s.id)
          or exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.student_id = s.id
          )
        )
    )
  );

-- ─── ABSENCES ────────────────────────────────────────────────────────────────
drop policy if exists "absences_select" on public.absences;
create policy "absences_select" on public.absences for select
  using (
    is_super_admin()
    or (current_role_value() = 'director' and school_id = current_school_id())
    or exists (
      select 1 from public.students s
      where s.id = absences.student_id
        and (
          s.parent_id = auth.uid()
          or is_parent_of(s.id)
          or exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.student_id = s.id
          )
        )
    )
  );

-- Les policies additives de la v18 restent en place : elles n'ouvraient déjà
-- que l'enfant du second parent, et se combinent en OU avec celles-ci.

-- ─── RELOAD POSTGREST SCHEMA CACHE ───────────────────────────────────────────
notify pgrst, 'reload schema';

-- ─── CONTRÔLE ────────────────────────────────────────────────────────────────
-- Les trois policies doivent mentionner le rôle « director ».
select tablename,
       policyname,
       qual like '%director%' as cloisonnee
  from pg_policies
 where schemaname = 'public'
   and policyname in ('students_select', 'payments_select', 'absences_select')
 order by tablename;
