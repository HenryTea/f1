import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        surface: "#101318",
        "surface-raised": "#171b22",
        accent: "#e10600",
      },
    },
  },
  plugins: [],
};

export default config;
