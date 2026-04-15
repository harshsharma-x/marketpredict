import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0d1117",
        shell: "#161b22",
        panel: "#1c2330",
        mist: "#c3e7e2",
        glow: "#45d0b0",
        "glow-dim": "#2a8a74",
        copper: "#ff9b4a",
        "copper-dim": "#a85e22",
        ember: "#ff6b4a",
        ocean: "#53b6ff",
        "ocean-dim": "#2a6da8",
        violet: "#a78bfa",
        rose: "#fb7185",
        amber: "#fbbf24",
        neon: "#00ffe0",
        "neon-dim": "#00997a",
      },
      boxShadow: {
        panel: "0 1px 3px rgba(0,0,0,0.4), 0 8px 24px rgba(0,0,0,0.25)",
        "glow-sm": "0 0 8px rgba(69,208,176,0.20)",
        glow: "0 0 16px rgba(69,208,176,0.18)",
        copper: "0 0 16px rgba(255,155,74,0.18)",
        ocean: "0 0 16px rgba(83,182,255,0.18)",
        signal: "0 2px 8px rgba(0,0,0,0.4)",
      },
      backgroundImage: {
        mesh: "linear-gradient(160deg, #0d1117 0%, #111827 100%)",
        "panel-grad": "linear-gradient(160deg, #161b22, #131920)",
        "buy-grad": "linear-gradient(135deg, rgba(16,64,48,0.6), rgba(10,30,26,0.7))",
        "sell-grad": "linear-gradient(135deg, rgba(80,20,20,0.6), rgba(40,10,10,0.7))",
        "wait-grad": "linear-gradient(135deg, rgba(28,40,56,0.6), rgba(13,20,30,0.7))",
        "scanner-buy": "rgba(69,208,176,0.04)",
        "scanner-sell": "rgba(255,107,74,0.04)",
      },
      fontFamily: {
        display: ['"Space Grotesk"', "sans-serif"],
        body: ['"Inter"', "sans-serif"],
        mono: ['"JetBrains Mono"', '"Fira Code"', "monospace"],
      },
      animation: {
        "pulse-slow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "spin-slow": "spin 12s linear infinite",
        "fade-in": "fadeIn 0.35s ease-out forwards",
        "slide-up": "slideUp 0.35s ease-out forwards",
        shimmer: "shimmer 2s linear infinite",
      },
      keyframes: {
        fadeIn: {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        slideUp: {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% center" },
          "100%": { backgroundPosition: "200% center" },
        },
        tickerScroll: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
