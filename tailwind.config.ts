import type { Config } from "tailwindcss";
const config: Config = { content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { ink: "#17251f", forest: "#176b4b", cream: "#f8f7f2", orange: "#e9854a" } } }, plugins: [] };
export default config;
