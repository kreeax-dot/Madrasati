import { redirect } from "next/navigation";

/**
 * La page d'accueil publique (texte d'accroche, douleurs, fonctionnalités)
 * est retirée à la demande de Nour : elle n'ajoutait rien avant l'écran de
 * connexion, qui porte déjà le logo et le message de bienvenue.
 *
 * "/" mène donc directement à "/login". Le middleware laisse passer "/"
 * sans exiger de session (voir `isPublic` dans `lib/supabase/middleware.ts`) ;
 * ce n'est pas gênant ici puisqu'on ne fait que rediriger vers une autre
 * page elle-même publique.
 */
export default function RootPage() {
  redirect("/login");
}
