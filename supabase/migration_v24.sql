-- ─────────────────────────────────────────────────────────────────────────────
-- v24 — Le stockage ne se feuillette plus
--
-- La v23 a fermé la TABLE des photos. Mais les policies de lecture de la v7
-- sur `storage.objects` (`using (bucket_id = 'photos')`, sans condition)
-- laissaient n'importe quel visiteur, avec la clé publique du site, LISTER
-- tous les fichiers du bucket — puis les ouvrir, le bucket étant public.
--
-- On retire ces deux policies. L'affichage dans l'application ne change pas :
-- les adresses publiques d'un bucket public ne passent pas par la RLS. Seul
-- le feuilletage disparaît ; la clé de service (super-admin, scripts) n'est
-- pas concernée.
--
-- RESTE VRAI : qui possède l'adresse exacte d'une photo peut l'ouvrir. Les
-- noms de fichiers sont aléatoires, donc impossibles à deviner.
--
-- Idempotente : rejouable sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

drop policy if exists "photos_public_read" on storage.objects;
drop policy if exists "avatars_public_read" on storage.objects;

-- Contrôle : il ne doit rester AUCUNE policy de lecture (SELECT ou ALL) qui
-- vise ces deux buckets sans condition. La liste ci-dessous les montre toutes.
select policyname, cmd, qual
  from pg_policies
 where schemaname = 'storage' and tablename = 'objects'
 order by cmd, policyname;
