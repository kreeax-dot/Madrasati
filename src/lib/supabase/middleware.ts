import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  // Expose the pathname to server components via a request header. Next.js
  // doesn't surface route params to server components in the App Router,
  // and we need it so AppHeader can show the "school name + version" strip
  // only on /dashboard.
  request.headers.set("x-next-pathname", request.nextUrl.pathname);
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options?: CookieOptions }[],
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          // Preserve the pathname header when supabase rewrites the response.
          request.headers.set("x-next-pathname", request.nextUrl.pathname);
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // La console super-admin a son propre portail. Un visiteur non authentifié
  // qui atteint une URL de la console doit atterrir sur /adash/login, surtout
  // pas sur le portail des écoles : il s'y connecterait pour être refusé
  // ensuite par la garde de rôle.
  const isConsole = pathname === "/adash" || pathname.startsWith("/adash/");
  const isConsoleLogin = pathname === "/adash/login";

  const isAuthPage = pathname.startsWith("/login") || isConsoleLogin;
  const isPublic =
    pathname === "/" ||
    // Site public : demande de démonstration.
    pathname === "/demo" ||
    // Échappatoire PWA : un client coincé sur un vieux service worker doit
    // pouvoir l'atteindre même sans session valide.
    pathname.startsWith("/force-update") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/icons") ||
    pathname.startsWith("/manifest") ||
    pathname.startsWith("/sw.js");

  if (!user && !isAuthPage && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = isConsole ? "/adash/login" : "/login";
    return NextResponse.redirect(url);
  }

  // Le site public est pour les visiteurs. Un compte connecté qui tape
  // l'adresse du site retrouve directement son école.
  if (user && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  if (user && isAuthPage) {
    const url = request.nextUrl.clone();
    // Depuis le portail console, on renvoie vers la console ; son layout
    // refoulera un compte non habilité vers /dashboard.
    url.pathname = isConsoleLogin ? "/adash" : "/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}
