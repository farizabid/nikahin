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
        canvas: "var(--bg-canvas)",
        surface: {
          card: "var(--surface-card)",
          tint: "var(--brand-tint)",
        },
        brand: {
          primary: "var(--brand-primary)",
          "primary-soft": "var(--brand-primary-soft)",
          tint: "var(--brand-tint)",
          accent: "var(--brand-accent)",
          "accent-light": "var(--brand-accent-light)",
          "accent-dark": "var(--brand-accent-dark)",
          "accent-tint": "var(--brand-accent-tint)",
          "border-accent": "var(--brand-border-accent)",
        },
        ink: {
          primary: "var(--ink-primary)",
          secondary: "var(--ink-secondary)",
          muted: "var(--ink-muted)",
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
