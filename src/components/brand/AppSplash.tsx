/**
 * L'animation de lancement de l'application (v51), la même que l'intro du
 * site : le carré du logo se remplit, la marge rouge descend, le « m » monte,
 * le nom apparaît et le point jaune tombe sur le « i ».
 *
 * Elle ne retarde RIEN : le tableau de bord se charge dessous, et le rideau
 * se lève tout seul au bout d'environ 1,5 s, en CSS pur (pas de JavaScript à
 * attendre, pas de bibliothèque). Une fois par session : le petit script
 * ci-dessous la masque (sans la retirer : React s'attend à la trouver) avant le premier affichage si elle a déjà été vue, et
 * personne ne la revoit en passant d'une page à l'autre. Désactivée pour qui
 * demande moins d'animations (prefers-reduced-motion, voir globals.css).
 */
export function AppSplash() {
  return (
    <>
      <div id="app-splash" className="app-splash" aria-hidden suppressHydrationWarning>
        <span className="app-splash-logo" dir="ltr">
          <span className="app-splash-mark">
            <span className="app-splash-trait" />
            <span className="app-splash-m">m</span>
          </span>
          <span className="app-splash-words">
            <span className="app-splash-fr">
              madrasat<span className="app-splash-i">ı</span>
            </span>
            <span className="app-splash-ar">مدرستي</span>
          </span>
        </span>
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{var s=document.getElementById('app-splash');if(s){if(sessionStorage.getItem('mz-splash')==='1'){s.style.display='none'}else{sessionStorage.setItem('mz-splash','1');setTimeout(function(){s.style.display='none'},1850)}}}catch(e){}",
        }}
      />
    </>
  );
}
