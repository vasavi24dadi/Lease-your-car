/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#FBF9F5",
          100: "#F7F3EC",
          200: "#EFE9DF",
          300: "#E3DCD0",
          400: "#D3C9B9",
        },
        ink: {
          DEFAULT: "#1C1B18",
          700: "#3A3731",
          500: "#6B665D",
          400: "#8C867B",
          300: "#B4AEA3",
        },
        clay: {
          50: "#FAEEE8",
          100: "#F3E2D8",
          200: "#E9C9B6",
          400: "#D07A54",
          500: "#C2603C",
          600: "#A84E2E",
          700: "#8A3E24",
        },
        moss: "#2F7A57",
        amber: "#B7791F",
        brick: "#B4453A",
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        display: ["Georgia", "Cambria", "Times New Roman", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(28,27,24,.04), 0 10px 28px -16px rgba(28,27,24,.22)",
        lift: "0 22px 48px -22px rgba(28,27,24,.38)",
        nav: "0 1px 0 rgba(227,220,208,.9)",
      },
      borderRadius: {
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up .28s ease-out both",
      },
    },
  },
  plugins: [],
};
