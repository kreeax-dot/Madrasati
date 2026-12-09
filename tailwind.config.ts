import type { Config } from "tailwindcss";

/**
 * Identité visuelle v40 — « le cahier ».
 *
 * L'application emprunte au cahier d'écolier : un papier chaud, une encre
 * bleu nuit, une marge rouge réservée à ce qui presse, des lignes Séyès
 * bleu pâle pour ce qui est sélectionné. Rien de décoratif : pas de dégradé,
 * pas de rond en fond de carte, pas d'ombre colorée.
 *
 * LA TECHNIQUE
 *
 * Plutôt que de réécrire 650 classes `slate-*` et 120 classes `brand-*`, on
 * redéfinit les ÉCHELLES elles-mêmes :
 *   • `slate` devient une gamme de gris chauds, du papier (#FAF8F3) au texte
 *     (#1C1C1A), en passant par le trait (#E6E1D6) ;
 *   • `brand` devient la gamme du bleu — 600 = bleu des boutons, 800 = encre ;
 *   • `red` se cale sur la marge (#D2432F).
 * Chaque écran change donc d'un coup, et de façon cohérente : un composant
 * oublié ne peut pas rester dans l'ancienne charte.
 *
 * Les valeurs de référence sont aussi exposées par leur nom (`encre`,
 * `marge`, `seyes`…) pour le code neuf, qui doit les préférer.
 */
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // ── Les jetons de la charte, par leur nom ──────────────────────────
        encre: "#1E3A7B",
        bleu: "#2747D9",
        marge: { DEFAULT: "#D2432F", bg: "#FBE9E5" },
        seyes: "#DCE5F3",
        papier: "#FAF8F3",
        carte: "#FFFFFF",
        trait: "#E6E1D6",
        texte: { DEFAULT: "#1C1C1A", 2: "#6B6860" },

        // ── Bleu : 600 = boutons et liens, 800 = encre (titres, actif) ─────
        brand: {
          50: "#F1F4FB",
          100: "#DCE5F3",
          200: "#BCCBEC",
          300: "#8FA6E2",
          400: "#5A78DE",
          500: "#2747D9",
          600: "#2747D9",
          700: "#1F3BB5",
          800: "#1E3A7B",
          900: "#182F63",
        },

        // ── Gris chauds : 50 = papier, 200 = trait, 500 = texte-2, 900 = texte
        slate: {
          50: "#FAF8F3",
          100: "#F3F0E8",
          200: "#E6E1D6",
          300: "#D3CDBF",
          400: "#A09B90",
          500: "#6B6860",
          600: "#57544D",
          700: "#3F3D38",
          800: "#2A2926",
          900: "#1C1C1A",
          950: "#121211",
        },

        // ── Rouge : la marge. Seulement l'urgent — impayé, retard, examen. ──
        red: {
          50: "#FBE9E5",
          100: "#F6D3CC",
          200: "#EDB0A5",
          300: "#E38575",
          400: "#DC6553",
          500: "#D2432F",
          600: "#C13A27",
          700: "#A63220",
          800: "#86291B",
          900: "#6B2318",
        },
      },
      fontFamily: {
        // Variables posées par next/font dans app/layout.tsx. IBM Plex Sans
        // n'a pas de glyphes arabes : le navigateur bascule tout seul sur
        // IBM Plex Sans Arabic pour chaque caractère arabe, ce qui donne la
        // même famille dans les deux langues, même au sein d'une phrase.
        sans: [
          "var(--font-plex)",
          "var(--font-plex-arabic)",
          "system-ui",
          "sans-serif",
        ],
      },
      fontWeight: {
        // La charte s'arrête au semi-gras (600). Les anciens `font-bold`
        // suivent sans qu'il faille les réécrire un par un.
        bold: "600",
        extrabold: "600",
      },
      borderRadius: {
        // Rayons de la charte : 6 px boutons, 8 px cartes. Les anciennes
        // classes 2xl / 3xl (20 et 24 px) étaient la signature « appli
        // générique » qu'on retire.
        md: "6px",
        lg: "6px",
        xl: "8px",
        "2xl": "8px",
        "3xl": "10px",
      },
      boxShadow: {
        // Plus d'ombre colorée. Une carte se détache par son trait, pas par
        // un halo.
        soft: "0 1px 0 rgba(28, 28, 26, 0.03)",
        card: "0 1px 2px rgba(28, 28, 26, 0.06)",
        tile: "none",
        nav: "none",
        pop: "0 8px 24px rgba(28, 28, 26, 0.12)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "slide-up": {
          from: { transform: "translateY(6px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in 180ms ease-out",
        "slide-up": "slide-up 220ms cubic-bezier(0.2, 0.7, 0.3, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
