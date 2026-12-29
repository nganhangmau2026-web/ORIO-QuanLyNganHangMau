/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Be Vietnam Pro"',
          "Inter",
          "Segoe UI",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
      },
      colors: {
        pastel: {
          bg: "#F5F9FF",
          card: "#FFFFFF",
          border: "#E2EEFF",
          coral: "#FFE4E8",
          peach: "#FEF3C7",
          mint: "#D1FAE5",
          lavender: "#F3E8FF",
          sky: "#E0F2FE",
        },
      },
      boxShadow: {
        soft: "0 8px 30px rgba(59, 130, 246, 0.08)",
        card: "0 4px 18px rgba(15, 23, 42, 0.05)",
      },
    },
  },
  plugins: [],
};
