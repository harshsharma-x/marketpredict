import { motion } from "framer-motion";
import type { AnalysisResponse } from "../types/contracts";

interface SetupPanelProps {
  analysis: AnalysisResponse;
}

function riskColor(level: string) {
  if (level === "conservative") return "#45d0b0";
  if (level === "balanced") return "#ff9b4a";
  if (level === "elevated" || level === "aggressive") return "#ff6b4a";
  return "#7eafc0";
}

function rrColor(rr: number) {
  if (rr >= 3) return "#45d0b0";
  if (rr >= 2) return "#7ed6c0";
  if (rr >= 1.5) return "#ff9b4a";
  return "#ff6b4a";
}

export function SetupPanel({ analysis }: SetupPanelProps) {
  const setup = analysis.trade_setup;
  const isBuy = setup.direction === "BUY";
  const isSell = setup.direction === "SELL";
  const isWait = setup.direction === "WAIT";

  const risk = Math.abs(setup.entry - setup.stop_loss);
  const reward = Math.abs(setup.take_profit - setup.entry);
  const rc = riskColor(setup.risk_level);
  const rrc = rrColor(setup.risk_reward);

  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Your Trade Plan</p>
          <h3 className="mt-2 font-display text-xl font-bold text-white">Entry & Exit Levels</h3>
          <p className="mt-1 text-xs text-mist/50">{analysis.symbol} · {analysis.timeframe}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span
            className="rounded-full border px-3.5 py-1.5 font-display text-lg font-bold"
            style={{
              color: rrc,
              borderColor: rrc + "40",
              background: rrc + "12",
            }}
          >
            {setup.risk_reward.toFixed(1)}R
          </span>
          <span className="text-[10px]" style={{ color: rc }}>
            {setup.risk_level.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Direction indicator */}
      {!isWait && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mt-4 rounded-2xl border p-3"
          style={{
            background: isBuy ? "rgba(69,208,176,0.06)" : "rgba(255,107,74,0.06)",
            borderColor: isBuy ? "rgba(69,208,176,0.25)" : "rgba(255,107,74,0.25)",
          }}
        >
          <div className="flex items-center gap-2">
            <span className="text-2xl">{isBuy ? "↗" : "↘"}</span>
            <div>
              <p className="font-display text-base font-bold" style={{ color: isBuy ? "#45d0b0" : "#ff6b4a" }}>
                {isBuy ? "BUY — Price expected to rise" : "SELL — Price expected to fall"}
              </p>
              <p className="text-[10px] text-mist/45">
                Risk ${risk.toFixed(2)} · Potential gain ${reward.toFixed(2)}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Price levels */}
      <div className="mt-4 grid gap-2 md:grid-cols-3">
        <PriceLevel label="Entry" value={setup.entry} accent="#53b6ff" icon="⊕" />
        <PriceLevel label="Stop Loss" value={setup.stop_loss} accent="#ff6b4a" icon="⊗" />
        <PriceLevel label="Take Profit" value={setup.take_profit} accent="#45d0b0" icon="⊙" />
      </div>

      {/* Visual price bar */}
      {!isWait && (
        <div className="mt-4 rounded-xl bg-white/[0.03] p-3">
          <div className="relative h-2 rounded-full bg-white/[0.06]">
            {/* Risk zone */}
            <div
              className="absolute top-0 h-2 rounded-l-full"
              style={{
                left: isBuy ? "0%" : `${Math.min(80, (setup.risk_reward / (setup.risk_reward + 1)) * 100)}%`,
                width: `${Math.min(30, 100 / (setup.risk_reward + 1))}%`,
                background: "rgba(255,107,74,0.5)",
              }}
            />
            {/* Reward zone */}
            <div
              className="absolute top-0 h-2 rounded-r-full"
              style={{
                right: isBuy ? "0%" : undefined,
                left: isBuy ? `${Math.min(70, 100 / (setup.risk_reward + 1))}%` : undefined,
                width: `${Math.min(60, (setup.risk_reward / (setup.risk_reward + 1)) * 100)}%`,
                background: "rgba(69,208,176,0.5)",
              }}
            />
            {/* Entry marker */}
            <div
              className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white bg-ocean"
              style={{ left: `${(1 / (setup.risk_reward + 1)) * 100}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[9px] text-mist/35">
            <span>Stop Loss</span>
            <span>Enter Here</span>
            <span>Take Profit</span>
          </div>
        </div>
      )}

      {/* Confluence factors */}
      <div className="mt-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
        <p className="eyebrow mb-3">Why This Signal?</p>
        <div className="flex flex-wrap gap-1.5">
          {setup.rationale.map((item, i) => (
            <motion.span
              key={item}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              className="rounded-xl border border-white/[0.07] bg-white/[0.04] px-2.5 py-1.5 text-xs text-mist/65"
            >
              {item}
            </motion.span>
          ))}
        </div>
      </div>
    </div>
  );
}

function PriceLevel({ label, value, accent, icon }: { label: string; value: number; accent: string; icon: string }) {
  return (
    <div
      className="rounded-2xl border p-3"
      style={{ borderColor: accent + "25", background: accent + "08" }}
    >
      <div className="flex items-center gap-1.5">
        <span className="text-sm" style={{ color: accent }}>{icon}</span>
        <p className="text-[10px] uppercase tracking-[0.25em] text-mist/40">{label}</p>
      </div>
      <p className="mt-1.5 font-display text-xl font-bold" style={{ color: accent }}>
        ${value.toFixed(2)}
      </p>
    </div>
  );
}
