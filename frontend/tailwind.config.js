export default {
    content: ["./index.html", "./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            colors: {
                ink: "#040d12",
                shell: "#07141a",
                panel: "rgba(8, 20, 28, 0.80)",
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
                panel: "0 32px 80px rgba(0,0,0,0.42)",
                glow: "0 0 24px rgba(69,208,176,0.35), 0 0 48px rgba(69,208,176,0.18)",
                "glow-sm": "0 0 12px rgba(69,208,176,0.30)",
                copper: "0 0 24px rgba(255,155,74,0.35)",
                ocean: "0 0 24px rgba(83,182,255,0.35)",
                signal: "0 8px 32px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08)",
            },
            backgroundImage: {
                mesh: "radial-gradient(circle at 15% 25%, rgba(69,208,176,0.22), transparent 36%), radial-gradient(circle at 85% 10%, rgba(255,155,74,0.18), transparent 28%), radial-gradient(circle at 50% 85%, rgba(83,182,255,0.14), transparent 32%), linear-gradient(160deg, rgba(4,13,18,0.98), rgba(7,20,28,0.95))",
                "panel-grad": "linear-gradient(160deg, rgba(8,20,28,0.95), rgba(5,14,20,0.92))",
                "buy-grad": "linear-gradient(135deg, rgba(26,105,88,0.85), rgba(11,43,46,0.90))",
                "sell-grad": "linear-gradient(135deg, rgba(122,63,48,0.85), rgba(46,21,21,0.90))",
                "wait-grad": "linear-gradient(135deg, rgba(36,65,79,0.80), rgba(13,31,40,0.90))",
                "scanner-buy": "linear-gradient(90deg, rgba(69,208,176,0.12), transparent)",
                "scanner-sell": "linear-gradient(90deg, rgba(255,107,74,0.12), transparent)",
                "neon-grad": "linear-gradient(135deg, rgba(0,255,224,0.18), rgba(83,182,255,0.14))",
            },
            fontFamily: {
                display: ['"Space Grotesk"', "sans-serif"],
                mono: ['"JetBrains Mono"', '"Fira Code"', "monospace"],
            },
            animation: {
                "pulse-slow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
                "spin-slow": "spin 12s linear infinite",
                "glow-pulse": "glowPulse 2.5s ease-in-out infinite",
                "ticker-scroll": "tickerScroll 60s linear infinite",
                "fade-in": "fadeIn 0.4s ease-out forwards",
                "slide-up": "slideUp 0.4s ease-out forwards",
                "slide-right": "slideRight 0.35s ease-out forwards",
                shimmer: "shimmer 2s linear infinite",
            },
            keyframes: {
                glowPulse: {
                    "0%, 100%": { opacity: "1", boxShadow: "0 0 20px rgba(69,208,176,0.4)" },
                    "50%": { opacity: "0.75", boxShadow: "0 0 40px rgba(69,208,176,0.7)" },
                },
                tickerScroll: {
                    "0%": { transform: "translateX(0)" },
                    "100%": { transform: "translateX(-50%)" },
                },
                fadeIn: {
                    from: { opacity: "0" },
                    to: { opacity: "1" },
                },
                slideUp: {
                    from: { opacity: "0", transform: "translateY(16px)" },
                    to: { opacity: "1", transform: "translateY(0)" },
                },
                slideRight: {
                    from: { opacity: "0", transform: "translateX(-12px)" },
                    to: { opacity: "1", transform: "translateX(0)" },
                },
                shimmer: {
                    "0%": { backgroundPosition: "-200% center" },
                    "100%": { backgroundPosition: "200% center" },
                },
            },
        },
    },
    plugins: [],
};
