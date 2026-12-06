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
        midnight: {
          950: "#070B19",
          900: "#0B1026",
          850: "#101733",
          800: "#151E42",
          700: "#1E2956",
        },
        lavender: {
          300: "#D8CEFF",
          400: "#C4B5FD",
          500: "#A78BFA",
        },
        periwinkle: {
          300: "#B8CEFF",
          400: "#93B4FD",
          500: "#7C9DF8",
        },
        dustyPink: {
          300: "#F2CDD3",
          400: "#E8B4BC",
          500: "#D6949F",
        },
        softMint: {
          300: "#C6F6E0",
          400: "#A7F3D0",
          500: "#6EE7B7",
        },
        paleAqua: {
          300: "#C7F9FF",
          400: "#A5F3FC",
        },
        cream: {
          100: "#FAF5EE",
          200: "#EFE6D8",
        },
        mutedGold: {
          300: "#F2D99D",
          400: "#E5C17B",
          500: "#C9A154",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      boxShadow: {
        celestial: "0 12px 48px -12px rgba(9, 13, 36, 0.72), 0 0 28px rgba(196, 181, 253, 0.08)",
        auric: "0 0 32px rgba(229, 193, 123, 0.16)",
      },
    },
  },
  plugins: [],
};

export default config;
