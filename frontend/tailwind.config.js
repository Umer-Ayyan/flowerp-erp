/** @type {import('tailwindcss').Config} */
// FlowERP corporate design system — navy #101828 primary, orange #FF5A00 accent.
// Legacy violet/indigo/purple utilities are remapped to the navy scale so the
// whole product renders corporate without touching every module page.
const navy = {
  50: "#F9FAFB", 100: "#F2F4F7", 200: "#EAECF0", 300: "#98A2B3", 400: "#667085",
  500: "#344054", 600: "#101828", 700: "#0B1220", 800: "#0B1220", 900: "#0B1220", 950: "#0B1220",
};
const brandOrange = {
  50: "#FFF4ED", 100: "#FFE6D5", 200: "#FECCAA", 300: "#FDA774", 400: "#FF8A4C",
  500: "#FF5A00", 600: "#E04E00", 700: "#B83E00", 800: "#933200", 900: "#7A2A00", 950: "#431407",
};
module.exports = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/modules/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: navy,
        accent: brandOrange,
        violet: navy,
        indigo: navy,
        purple: navy,
        fuchsia: brandOrange,
        orange: brandOrange,
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,24,40,.06), 0 1px 3px rgba(16,24,40,.10)",
      },
    },
  },
  plugins: [],
};
