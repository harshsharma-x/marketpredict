import { motion, AnimatePresence } from "framer-motion";
import type { AnalysisResponse } from "../types/contracts";

interface SignalPanelProps {
  analysis: AnalysisResponse;
}

function signalMeta(signal: string) {
  if (signal.includes("STRONG BUY"))
    return { border: "border-emerald-500/25", label: "#45d0b0", badge: "signal-strong-buy" };
  if (signal.includes("BUY"))
    return { border: "border-emerald-500/15", label: "#45d0b0", badge: "signal-buy" };
  if (signal.includes("STRONG SELL"))
    return { border: "border-red-500/25", label: "#ff6b4a", badge: "signal-strong-sell" };
  if (signal.includes("SELL"))
    return { border: "border-red-500/15", label: "#ff6b4a", badge: "signal-sell" };
  return { border: "border-white/[0.08]", label: "#8b9caf", badge: "signal-wait" };
}

function indicatorColor(rsi: number): string {
  if (rsi > 70) return "#ff6b4a";
  if (rsi < 30) return "#45d0b0";
  return "#7eafc0";
}

export function SignalPanel({ analysis }: SignalPanelProps) {
  const setup = analysis.trade_setup;
  const ml = analysis.ml_prediction;
  const meta = signalMeta(setup.signal);
  const indicators = ml.indicators;

  const confidence = setup.confidence;
  // SVG arc for confidence gauge
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const arc = (confidence / 100) * circumference * 0.75; // 270° arc
  const arcColor = meta.label;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={setup.signal}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className={`rounded-2xl border ${meta.border} bg-[#1a2130] p-4`}
      >
        {/* Header row */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <p className="eyebrow">AI Market Analysis</p>

            <motion.h3
              key={setup.signal}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              className={`mt-3 font-display text-3xl font-bold tracking-wide ${meta.badge}`}
              style={{ WebkitTextFillColor: "initial" }}
            >
              {setup.signal}
            </motion.h3>

            <p className="mt-2 text-sm text-mist/65">
              {ml.direction === "UP" ? "Upward" : ml.direction === "DOWN" ? "Downward" : "Neutral"} bias · {analysis.structure.trend} trend · {ml.regime} market
            </p>
          </div>

          {/* Confidence arc gauge */}
          <div className="relative flex flex-col items-center">
            <svg width="96" height="96" viewBox="0 0 96 96">
              {/* Background track */}
              <circle
                cx="48" cy="48" r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="6"
                strokeDasharray={`${circumference * 0.75} ${circumference * 0.25}`}
                strokeLinecap="round"
                transform="rotate(135 48 48)"
              />
              {/* Progress arc */}
              <motion.circle
                cx="48" cy="48" r={radius}
                fill="none"
                stroke={arcColor}
                strokeWidth="6"
                strokeDasharray={`${arc} ${circumference}`}
                strokeLinecap="round"
                transform="rotate(135 48 48)"
                strokeOpacity={0.9}
                initial={{ strokeDasharray: `0 ${circumference}` }}
                animate={{ strokeDasharray: `${arc} ${circumference}` }}
                transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
              />
              {/* Glow arc */}
              <motion.circle
                cx="48" cy="48" r={radius}
                fill="none"
                stroke={arcColor}
                strokeWidth="2"
                strokeDasharray={`${arc} ${circumference}`}
                strokeLinecap="round"
                transform="rotate(135 48 48)"
                strokeOpacity={0.3}
                filter="blur(3px)"
                initial={{ strokeDasharray: `0 ${circumference}` }}
                animate={{ strokeDasharray: `${arc} ${circumference}` }}
                transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
              />
              {/* Center text */}
              <text x="48" y="44" textAnchor="middle" fill="white" fontSize="16" fontFamily="Space Grotesk" fontWeight="700">
                {confidence.toFixed(0)}%
              </text>
              <text x="48" y="58" textAnchor="middle" fill="rgba(195,231,226,0.4)" fontSize="8" fontFamily="Space Grotesk">
                CONFIDENCE
              </text>
            </svg>
          </div>
        </div>

        {/* Metrics row */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Metric title="Win Chance" value={`${setup.probability_of_success}%`} color={arcColor} />
          <Metric title="Risk Level" value={setup.risk_level} />
          <Metric title="Going Up?" value={`${ml.probability_up}%`} color={ml.direction === "UP" ? "#45d0b0" : "#ff6b4a"} />
        </div>

        {/* Technical indicators strip */}
        <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
          <p className="eyebrow mb-3">Technical Readings</p>
          <div className="grid grid-cols-4 gap-2">
            <IndicatorCell label="Momentum" value={indicators.rsi.toFixed(0)} color={indicatorColor(indicators.rsi)} unit="" />
            <IndicatorCell
              label="Trend"
              value={(indicators.macd_hist > 0 ? "+" : "") + indicators.macd_hist.toFixed(3)}
              color={indicators.macd_hist > 0 ? "#45d0b0" : "#ff6b4a"}
            />
            <IndicatorCell
              label="Range Pos."
              value={indicators.bb_pct.toFixed(0)}
              color={indicators.bb_pct > 80 ? "#ff6b4a" : indicators.bb_pct < 20 ? "#45d0b0" : "#7eafc0"}
              unit="%"
            />
            <IndicatorCell
              label="Strength"
              value={indicators.stoch_k.toFixed(0)}
              color={indicators.stoch_k > 80 ? "#ff6b4a" : indicators.stoch_k < 20 ? "#45d0b0" : "#7eafc0"}
              unit="%"
            />
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2">
            <IndicatorCell
              label="OB/OS"
              value={indicators.williams_r.toFixed(0)}
              color={indicators.williams_r > -20 ? "#ff6b4a" : indicators.williams_r < -80 ? "#45d0b0" : "#7eafc0"}
            />
            <IndicatorCell
              label="Dev."
              value={indicators.cci.toFixed(0)}
              color={indicators.cci > 100 ? "#ff6b4a" : indicators.cci < -100 ? "#45d0b0" : "#7eafc0"}
            />
            <IndicatorCell
              label="Volume"
              value={(indicators.volume_trend > 0 ? "+" : "") + indicators.volume_trend.toFixed(0)}
              color={indicators.volume_trend > 10 ? "#45d0b0" : indicators.volume_trend < -10 ? "#ff6b4a" : "#7eafc0"}
              unit="%"
            />
            <IndicatorCell label="Mkt Type" value={ml.regime} isText />
          </div>
        </div>

        {/* Top contributors */}
        <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
          <p className="eyebrow mb-3">Why This Signal?</p>
          <div className="space-y-2.5">
            {ml.top_contributors.slice(0, 5).map((item, i) => {
              const isBull = item.impact > 0;
              const barColor = isBull ? "#45d0b0" : "#ff6b4a";
              const barW = Math.min(100, Math.abs(item.impact) * 22);
              return (
                <motion.div
                  key={item.feature}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.06 }}
                  className="grid grid-cols-[1fr,auto,80px] items-center gap-2 text-xs"
                >
                  <span className="truncate text-mist/65">{item.feature.replace(/_/g, " ").replace(/\bsmc\b/gi, "price").replace(/\bml\b/gi, "AI").replace(/\bchoch\b/gi, "reversal").replace(/\bbos\b/gi, "breakout")}</span>
                  <span className="font-mono text-xs font-medium" style={{ color: barColor }}>
                    {item.impact > 0 ? "+" : ""}{item.impact.toFixed(2)}
                  </span>
                  <div className="relative h-1.5 rounded-full bg-white/[0.07]">
                    <motion.div
                      className="absolute left-0 top-0 h-1.5 rounded-full"
                      style={{ background: barColor }}
                      initial={{ width: 0 }}
                      animate={{ width: `${barW}%` }}
                      transition={{ duration: 0.5, delay: 0.2 + i * 0.06 }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Strong signal note */}
        {setup.signal.includes("STRONG") && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2">
            <span className="live-dot" />
            <span className="text-xs text-white/55">
              Strong signal — AI and price action are fully aligned
            </span>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

function Metric({ title, value, color }: { title: string; value: string; color?: string }) {
  return (
    <div className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2">
      <p className="text-[9px] uppercase tracking-[0.2em] text-white/35">{title}</p>
      <p className="mt-1 font-display text-sm font-semibold capitalize" style={{ color: color ?? "rgba(255,255,255,0.8)" }}>
        {value}
      </p>
    </div>
  );
}

function IndicatorCell({
  label,
  value,
  color,
  unit = "",
  isText = false,
}: {
  label: string;
  value: string;
  color?: string;
  unit?: string;
  isText?: boolean;
}) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-2 py-1.5">
      <p className="text-[8px] uppercase tracking-[0.15em] text-white/30">{label}</p>
      <p
        className="mt-0.5 font-mono text-xs font-semibold"
        style={{ color: color ?? "rgba(255,255,255,0.65)", fontSize: isText ? "9px" : undefined }}
      >
        {value}{unit}
      </p>
    </div>
  );
}
