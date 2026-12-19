/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Surface Vercel's per-deploy git SHA to the browser so the version badge
  // can display it. Empty string locally — the version helper falls back to
  // "local" in that case.
  env: {
    NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA:
      process.env.VERCEL_GIT_COMMIT_SHA ??
      process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ??
      "",
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
  // Adresse courte de l'application, à imprimer sur les codes remis aux
  // familles et à donner aux écoles : le site public est à la racine.
  async redirects() {
    return [
      // /connect ouvre directement l'onglet « J'ai un code » : c'est
      // l'adresse de l'affiche parents et de son QR code.
      { source: "/connect", destination: "/login?mode=code", permanent: false },
      { source: "/app", destination: "/login", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // Manifest must always be revalidated so a renamed/refreshed PWA shell
        // is picked up by mobile installs.
        source: "/manifest.json",
        headers: [
          { key: "Content-Type", value: "application/manifest+json" },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      {
        // Service worker must NEVER be cached — that's how broken caching
        // strategies become un-killable. Force a fresh fetch every load.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate, max-age=0",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      // Content-addressable build artifacts are safe to cache forever — in
      // PRODUCTION only. In `next dev` the files keep the same name
      // (app/page.js) from one edit to the next: cached for a year, the
      // browser kept running an old page and every new client component
      // failed with « reading 'call' ».
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              source: "/_next/static/:path*",
              headers: [
                { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
              ],
            },
          ]
        : []),
    ];
  },
};

export default nextConfig;
