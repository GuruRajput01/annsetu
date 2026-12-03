import type { Config } from "tailwindcss";

// Design tokens. Palette is drawn from the subject: betel-leaf green, chilli red,
// turmeric yellow, on a pale lime-wash ground. Change them here, not in components.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        leaf: { DEFAULT: "#1F4D3A", dark: "#16382A", light: "#2F6B52" },
        wash: "#EEF3E2",
        chilli: { DEFAULT: "#B8321C", dark: "#962714" },
        turmeric: "#E0A100",
        slate: { ink: "#22302A", muted: "#5B6B63" },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      borderRadius: { card: "14px", control: "10px" },
    },
  },
  plugins: [],
};

export default config;
