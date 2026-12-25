import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        royal: {
          950: "#0d0417",
          900: "#170829",
          800: "#260e42",
          700: "#3b1464",
          600: "#581c87",
          500: "#7e22ce",
          400: "#a855f7",
          300: "#c084fc",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
