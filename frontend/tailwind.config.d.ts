declare const _default: {
    content: string[];
    theme: {
        extend: {
            colors: {
                ink: string;
                shell: string;
                panel: string;
                mist: string;
                glow: string;
                "glow-dim": string;
                copper: string;
                "copper-dim": string;
                ember: string;
                ocean: string;
                "ocean-dim": string;
                violet: string;
                rose: string;
                amber: string;
                neon: string;
                "neon-dim": string;
            };
            boxShadow: {
                panel: string;
                glow: string;
                "glow-sm": string;
                copper: string;
                ocean: string;
                signal: string;
            };
            backgroundImage: {
                mesh: string;
                "panel-grad": string;
                "buy-grad": string;
                "sell-grad": string;
                "wait-grad": string;
                "scanner-buy": string;
                "scanner-sell": string;
                "neon-grad": string;
            };
            fontFamily: {
                display: [string, string];
                mono: [string, string, string];
            };
            animation: {
                "pulse-slow": string;
                "spin-slow": string;
                "glow-pulse": string;
                "ticker-scroll": string;
                "fade-in": string;
                "slide-up": string;
                "slide-right": string;
                shimmer: string;
            };
            keyframes: {
                glowPulse: {
                    "0%, 100%": {
                        opacity: string;
                        boxShadow: string;
                    };
                    "50%": {
                        opacity: string;
                        boxShadow: string;
                    };
                };
                tickerScroll: {
                    "0%": {
                        transform: string;
                    };
                    "100%": {
                        transform: string;
                    };
                };
                fadeIn: {
                    from: {
                        opacity: string;
                    };
                    to: {
                        opacity: string;
                    };
                };
                slideUp: {
                    from: {
                        opacity: string;
                        transform: string;
                    };
                    to: {
                        opacity: string;
                        transform: string;
                    };
                };
                slideRight: {
                    from: {
                        opacity: string;
                        transform: string;
                    };
                    to: {
                        opacity: string;
                        transform: string;
                    };
                };
                shimmer: {
                    "0%": {
                        backgroundPosition: string;
                    };
                    "100%": {
                        backgroundPosition: string;
                    };
                };
            };
        };
    };
    plugins: any[];
};
export default _default;
