import type { Config } from "tailwindcss";

/**
 * Identité visuelle v40 — « le cahier », reprise en v51 avec la direction
 * artistique du nouveau site (papier chaud, boutons « autocollant », titres
 * arrondis en Nunito). Le site (`app/site.css`) et l'application partagent
 * désormais les mêmes valeurs.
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
 *   • `slate` devient une gamme de gris NEUTRES, du fond (#FAFAFA) au texte
 *     (#1C1C1E), en passant par le trait (#E4E4E7) — v44 : les gris chauds
 *     donnaient un air de « projet généré par IA » ;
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
        creme: "#F5F1E8",
        carte: "#FFFFFF",
        trait: { DEFAULT: "#E6E1D6", d: "#D3CCBC" },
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

        // ── Gris du papier (v51, chauds comme le site) : 50 = fond discret,
        //    200 = trait, 500 = texte-2, 900 = texte.
        slate: {
          50: "#F7F5EF",
          100: "#F1EEE6",
          200: "#E6E1D6",
          300: "#D3CCBC",
          400: "#A8A294",
          500: "#6B6860",
          600: "#57544D",
          700: "#403E39",
          800: "#2B2A27",
          900: "#1C1C1A",
          950: "#121210",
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
        // Polices embarquées, chargées dans app/layout.tsx. IBM Plex Sans
        // n'a pas de glyphes arabes : le navigateur bascule tout seul sur
        // IBM Plex Sans Arabic pour chaque caractère arabe, ce qui donne la
        // même famille dans les deux langues, même au sein d'une phrase.
        sans: [
          '"IBM Plex Sans"',
          '"IBM Plex Sans Arabic"',
          "system-ui",
          "sans-serif",
        ],
        // Titres arrondis (v51). Nunito n'a pas d'arabe : l'arabe passe sur
        // IBM Plex Sans Arabic. Réservée aux titres, jamais au texte courant.
        display: [
          "Nunito",
          '"IBM Plex Sans"',
          '"IBM Plex Sans Arabic"',
          "system-ui",
          "sans-serif",
        ],
      },
      fontWeight: {
        // v51 : le gras (700) revient pour les boutons et l'emphase, comme
        // sur le site ; 800 ne sert qu'aux titres en Nunito.
        bold: "700",
        extrabold: "800",
      },
      borderRadius: {
        // v51 : 10 px pour les boutons, champs et petits contrôles (12 px
        // pour les boutons principaux, voir .btn), 8 px pour les cartes.
        md: "10px",
        lg: "10px",
        xl: "8px",
        "2xl": "8px",
        "3xl": "12px",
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
