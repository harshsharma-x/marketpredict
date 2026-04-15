import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { fetchMTF } from "../lib/api";
import type { MarketFilters, MTFResponse, MTFSnapshot } from "../types/contracts";

interface MultiTimeframePanelProps {
  filters: MarketFilters;
}

function trendColor(trend: string) {
  if (trend === "bullish") return "#45d0b0";
  if (trend === "bearish") return "#ff6b4a";
  return "#7eafc0";
}

function alignmentColor(alignment: string) {
  if (alignment.includes("BULLISH ALIGNED")) return "#45d0b0";
  if (alignment.includes("BULLISH BIAS")) return "#7ed6c0";
  if (alignment.includes("BEARISH ALIGNED")) return "#ff6b4a";
  if (alignment.includes("BEARISH BIAS")) return "#ff9b9b";
  return "#7eafc0";
}

function alignmentBg(alignment: string) {
  if (alignment.includes("BULLISH ALIGNED")) return "from-[#0d3a2e] to-[#071e18]";
  if (alignment.includes("BULLISH BIAS")) return "from-[#0a2e23] to-[#07191a]";
  if (alignment.includes("BEARISH ALIGNED")) return "from-[#3a0d0d] to-[#1e0707]";
  if (alignment.includes("BEARISH BIAS")) return "from-[#2e0a0a] to-[#190606]";
  return "from-[#112030] to-[#07141c]";
}

function TimeframeCard({ snap, label }: { snap: MTFSnapshot; label: "HTF" | "MTF" | "LTF" }) {
  const tc = trendColor(snap.trend);
  const labelColors = { HTF: "#ff9b4a", MTF: "#53b6ff", LTF: "#45d0b0" };
  const labelColor = labelColors[label];
  const LABEL_DISPLAY = { HTF: "Long-Term", MTF: "Mid-Term", LTF: "Short-Term" };
  const events = snap.events ?? [];
  const lastEvent = snap.last_event;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4"
    >
      {/* Label + TF badge */}
      <div className="flex items-center justify-between gap-2">
        <span
          className="rounded-lg px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.3em]"
          style={{ background: labelColor + "18", color: labelColor, border: `1px solid ${labelColor}30` }}
        >
          {LABEL_DISPLAY[label]}
        </span>
        <span className="font-mono text-[10px] text-mist/40">{snap.timeframe}</span>
      </div>

      {/* Trend */}
      <div className="mt-3 flex items-center gap-2">
        <span className="text-xl" style={{ color: tc }}>
          {snap.trend === "bullish" ? "▲" : snap.trend === "bearish" ? "▼" : "─"}
        </span>
        <div>
          <p className="font-display text-base font-bold capitalize" style={{ color: tc }}>
            {snap.trend}
          </p>
          <p className="text-[9px] uppercase tracking-[0.2em] text-mist/35">{snap.status}</p>
        </div>
      </div>

      {/* Confidence bar */}
      <div className="mt-3">
        <div className="mb-1 flex justify-between text-[9px] text-mist/40">
          <span>Trend Confidence</span>
          <span style={{ color: tc }}>{snap.confidence.toFixed(0)}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div
            className="h-full rounded-full"
            style={{ background: tc }}
            initial={{ width: 0 }}
            animate={{ width: `${snap.confidence}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Mini stats */}
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <MiniStat label="Zones" value={snap.ob_count} />
        <MiniStat label="Hunts" value={snap.sweep_count} />
        <MiniStat label="Gaps" value={snap.fvg_count} />
      </div>

      {/* Recent events */}
      {events.length > 0 && (
        <div className="mt-3 space-y-1">
          {events.slice(-2).map((ev, i) => {
            const evColor = ev.type === "BOS" ? (ev.direction === "bullish" ? "#45d0b0" : "#ff6b4a") : "#ff9b4a";
            return (
              <div key={i} className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2 py-1">
                <span className="rounded px-1 py-0.5 text-[8px] font-bold" style={{ background: evColor + "20", color: evColor }}>
                  {ev.type}
                </span>
                <span className="text-[9px] capitalize text-mist/50">{ev.direction}</span>
                <span className="ml-auto font-mono text-[9px] text-mist/35">{ev.price?.toFixed(2)}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Last event banner */}
      {lastEvent && (
        <div
          className="mt-2 rounded-lg px-2 py-1.5 text-[9px]"
          style={{
            background: (lastEvent.direction === "bullish" ? "rgba(69,208,176,0.08)" : "rgba(255,107,74,0.08)"),
            border: `1px solid ${lastEvent.direction === "bullish" ? "rgba(69,208,176,0.2)" : "rgba(255,107,74,0.2)"}`,
          }}
        >
          <span style={{ color: lastEvent.direction === "bullish" ? "#45d0b0" : "#ff6b4a" }}>
            {lastEvent.type} {lastEvent.direction}
          </span>
          <span className="text-mist/40"> @ {lastEvent.price?.toFixed(2)}</span>
        </div>
      )}

      {/* Kill zone dot */}
      {snap.kill_zone && (
        <div className="mt-2 flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-copper" />
          <span className="text-[9px] text-copper">Prime Hours Active</span>
        </div>
      )}
    </motion.div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-black/20 px-2 py-1 text-center">
      <p className="text-[8px] text-mist/30">{label}</p>
      <p className="font-display text-sm font-semibold text-white">{value}</p>
    </div>
  );
}

export function MultiTimeframePanel({ filters }: MultiTimeframePanelProps) {
  const [data, setData] = useState<MTFResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchMTF({
      symbol: filters.symbol,
      timeframe: filters.timeframe,
      sessions: filters.sessions,
      risk_tolerance: filters.risk_tolerance,
    }).then((res) => {
      if (active) {
        setData(res);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [filters.symbol, filters.timeframe, filters.sessions.join(",")]);

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-white/[0.04]" style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 text-center">
        <p className="text-sm text-mist/45">Multi-timeframe analysis unavailable.</p>
        <p className="mt-1 text-xs text-mist/30">Start the FastAPI backend to enable MTF analysis.</p>
      </div>
    );
  }

  const aColor = alignmentColor(data.alignment);
  const aBg = alignmentBg(data.alignment);

  return (
    <div className="space-y-4">
      {/* Alignment banner */}
      <motion.div
        key={data.alignment}
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className={`rounded-2xl border border-white/[0.08] bg-gradient-to-br ${aBg} p-4`}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Timeframe Alignment — {data.symbol}</p>
            <h3 className="mt-2 font-display text-xl font-bold" style={{ color: aColor }}>
              {data.alignment}
            </h3>
            <p className="mt-1.5 text-sm text-mist/60">{data.recommendation}</p>
          </div>
          <div className="text-right">
            <p className="eyebrow">Score</p>
            <p className="font-display text-3xl font-bold mt-1" style={{ color: aColor }}>
              {data.alignment_score.toFixed(0)}%
            </p>
          </div>
        </div>

        {/* Alignment score bar */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/30">
          <motion.div
            className="h-full rounded-full"
            style={{ background: aColor }}
            initial={{ width: 0 }}
            animate={{ width: `${data.alignment_score}%` }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          />
        </div>
      </motion.div>

      {/* Three TF cards */}
      <div className="grid gap-3 md:grid-cols-3">
        <TimeframeCard snap={data.htf} label="HTF" />
        <TimeframeCard snap={data.mtf} label="MTF" />
        <TimeframeCard snap={data.ltf} label="LTF" />
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 text-[10px] text-mist/40">
        <span className="rounded px-2 py-0.5" style={{ background: "rgba(255,155,74,0.12)", color: "#ff9b4a" }}>Long-Term — overall direction</span>
        <span className="rounded px-2 py-0.5" style={{ background: "rgba(83,182,255,0.12)", color: "#53b6ff" }}>Mid-Term — confirms trend</span>
        <span className="rounded px-2 py-0.5" style={{ background: "rgba(69,208,176,0.12)", color: "#45d0b0" }}>Short-Term — entry timing</span>
      </div>
    </div>
  );
}
