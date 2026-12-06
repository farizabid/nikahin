import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ["var(--font-serif)", "Cormorant Garamond", "Georgia", "serif"],
        sans: ["var(--font-sans)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        script: ["var(--font-script)", "Great Vibes", "cursive"],
      },
      colors: {
        canvas: "rgb(var(--bg-canvas-rgb) / <alpha-value>)",
        surface: {
          card: "rgb(var(--surface-card-rgb) / <alpha-value>)",
          tint: "rgb(var(--brand-tint-rgb) / <alpha-value>)",
        },
        brand: {
          primary: "rgb(var(--brand-primary-rgb) / <alpha-value>)",
          "primary-soft": "rgb(var(--brand-primary-soft-rgb) / <alpha-value>)",
          tint: "rgb(var(--brand-tint-rgb) / <alpha-value>)",
          accent: "rgb(var(--brand-accent-rgb) / <alpha-value>)",
          "accent-light": "rgb(var(--brand-accent-light-rgb) / <alpha-value>)",
          "accent-dark": "rgb(var(--brand-accent-dark-rgb) / <alpha-value>)",
          "accent-tint": "rgb(var(--brand-accent-tint-rgb) / <alpha-value>)",
          "border-accent": "var(--brand-border-accent)",
        },
        ink: {
          primary: "rgb(var(--ink-primary-rgb) / <alpha-value>)",
          secondary: "rgb(var(--ink-secondary-rgb) / <alpha-value>)",
          muted: "rgb(var(--ink-muted-rgb) / <alpha-value>)",
        },
        semantic: {
          ok: "#0E8A7D",
          warn: "#D97706",
          danger: "#E11D48",
        },
      },
      boxShadow: {
        spatial: "0 24px 60px -24px rgba(18, 35, 68, 0.14)",
        "spatial-soft": "0 14px 36px -18px rgba(18, 35, 68, 0.12)",
        dock: "0 20px 50px -16px rgba(16, 27, 48, 0.24), 0 0 0 1px rgba(255, 255, 255, 0.72) inset",
        jewel: "0 16px 34px -10px rgba(200, 159, 82, 0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
