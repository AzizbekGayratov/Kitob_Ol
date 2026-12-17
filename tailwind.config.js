/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        serif: ["Lora", "Georgia", "serif"],
      },
      colors: {
        // taken from the KitobOL logo
        brand: { DEFAULT: "#CE3738", dark: "#A82A2B", soft: "#FBEAEA" },
        ink: { DEFAULT: "#2C3033", soft: "#5B6166", faint: "#8C9196" },
        paper: { DEFAULT: "#FAF7F2", card: "#FFFFFF", line: "#ECE6DC" },
        leaf: { DEFAULT: "#2F7D5B", soft: "#E6F2EC" },
        amber: { DEFAULT: "#B7791F", soft: "#FDF3E1" },
      },
      boxShadow: {
        card: "0 1px 2px rgba(44,48,51,0.06), 0 4px 16px rgba(44,48,51,0.06)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
