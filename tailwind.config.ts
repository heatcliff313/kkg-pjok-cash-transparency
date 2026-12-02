import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "#0F294A",
          hover: "#1E3A8A",
        },
        app: "#F8FAFC",
        surface: "#FFFFFF",
        border: "#E2E8F0",
        text: {
          primary: "#0F172A",
          secondary: "#64748B",
        },
        income: {
          text: "#047857",
          badge: "#D1FAE5",
          icon: "#10B981",
        },
        expense: {
          text: "#BE123C",
          badge: "#FFE4E6",
          icon: "#F43F5E",
        },
        inactive: {
          text: "#475569",
          badge: "#F1F5F9",
        },
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta-sans)", "Inter", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
