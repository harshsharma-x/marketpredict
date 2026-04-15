import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { fetchScanner } from "../lib/api";
import type { MarketFilters, ScannerItem } from "../types/contracts";

interface MarketScannerPanelProps {
  filters: MarketFilters;
  onSelectSymbol: (symbol: string) => void;
}

type FilterMode = "all" | "buy" | "sell" | "strong";

function signalBadge(signal: string) {
  if (signal.includes("STRONG BUY"))
    return <span className="signal-strong-buy text-[10px]">STRONG BUY</span>;
  if (signal.includes("BUY"))
    return <span className="signal-buy text-[10px]">BUY</span>;
  if (signal.includes("STRONG SELL"))
    return <span className="signal-strong-sell text-[10px]">STRONG SELL</span>;
  if (signal.includes("SELL"))
    return <span className="signal-sell text-[10px]">SELL</span>;
  return <span className="signal-wait text-[10px]">WAIT</span>;
}

function trendBadge(trend: string) {
  if (trend === "bullish") return <span className="text-glow text-[10px] font-semibold">▲ BULL</span>;
  if (trend === "bearish") return <span className="text-ember text-[10px] font-semibold">▼ BEAR</span>;
  return <span className="text-mist/50 text-[10px]">─ NEUT</span>;
}

function rsiColor(rsi: number) {
  if (rsi > 70) return "#ff6b4a";
  if (rsi < 30) return "#45d0b0";
  return "rgba(195,231,226,0.65)";
}

function isForexSymbol(symbol: string) {
  return /^[A-Z]{6}$/.test(symbol);
}

function formatPrice(symbol: string, price: number): string {
  if (isForexSymbol(symbol)) return price.toFixed(4);
  return `$${price.toFixed(2)}`;
}

export function MarketScannerPanel({ filters, onSelectSymbol }: MarketScannerPanelProps) {
  const [data, setData] = useState<ScannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [mode, setMode] = useState<FilterMode>("all");
  const [sortKey, setSortKey] = useState<"confidence" | "pct_change" | "rr">("confidence");
  const [lastFetch, setLastFetch] = useState<Date | null>(null);
  const [scanKey, setScanKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(false);
      try {
        const res = await fetchScanner({
          timeframe: filters.timeframe,
          sessions: filters.sessions,
          risk_tolerance: filters.risk_tolerance,
        });
        if (!active) return;
        setData(res.results.filter((r) => !r.error));
        setLastFetch(new Date());
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    const timer = setInterval(() => void load(), 90_000);
    return () => { active = false; clearInterval(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.timeframe, filters.sessions.join(","), filters.risk_tolerance, scanKey]);

  const filtered = data
    .filter((item) => {
      if (mode === "buy") return item.signal.includes("BUY");
      if (mode === "sell") return item.signal.includes("SELL");
      if (mode === "strong") return item.signal.includes("STRONG");
      return true;
    })
    .sort((a, b) => {
      if (sortKey === "confidence") return b.confidence - a.confidence;
      if (sortKey === "pct_change") return Math.abs(b.pct_change) - Math.abs(a.pct_change);
      if (sortKey === "rr") return b.risk_reward - a.risk_reward;
      return 0;
    });

  const buyCount = data.filter((d) => d.signal.includes("BUY")).length;
  const sellCount = data.filter((d) => d.signal.includes("SELL")).length;
  const strongCount = data.filter((d) => d.signal.includes("STRONG")).length;

  return (
    <div className="space-y-4">
      {/* Header + stats */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="live-dot" />
          <div>
            <p className="font-display text-sm font-semibold text-white">
              {loading ? "Scanning..." : `${data.length} Symbols · ${filters.timeframe}`}
            </p>
            {lastFetch && (
              <p className="text-[10px] text-mist/35">Updated {lastFetch.toLocaleTimeString()}</p>
            )}
          </div>
        </div>

        {/* Market sentiment bar */}
        {!loading && data.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <div className="h-2 w-2 rounded-full bg-glow" />
              <span className="text-xs text-mist/60">{buyCount} Buy</span>
            </div>
            <div className="h-4 w-24 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-glow to-ocean"
                style={{ width: `${(buyCount / Math.max(data.length, 1)) * 100}%` }}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2 w-2 rounded-full bg-ember" />
              <span className="text-xs text-mist/60">{sellCount} Sell</span>
            </div>
            <span className="rounded-full border border-copper/30 bg-copper/10 px-2.5 py-0.5 text-[10px] font-semibold text-copper">
              {strongCount} STRONG
            </span>
          </div>
        )}
      </div>

      {/* Filter + Sort bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-2">
        <div className="flex gap-1">
          {(["all", "strong", "buy", "sell"] as FilterMode[]).map((f) => (
            <button
              key={f}
              onClick={() => setMode(f)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition-all ${
                mode === f
                  ? "bg-white/10 text-white"
                  : "text-mist/50 hover:bg-white/5 hover:text-mist/80"
              }`}
            >
              {f === "all" ? `All (${data.length})` : f === "strong" ? `Strong (${strongCount})` : f === "buy" ? `Buy (${buyCount})` : `Sell (${sellCount})`}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-mist/35">Sort:</span>
          {([["confidence", "Confidence"], ["pct_change", "Move%"], ["rr", "R:R"]] as [typeof sortKey, string][]).map(
            ([k, label]) => (
              <button
                key={k}
                onClick={() => setSortKey(k)}
                className={`rounded-lg px-2.5 py-1 text-[10px] transition ${
                  sortKey === k ? "bg-white/10 text-white" : "text-mist/40 hover:text-mist/70"
                }`}
              >
                {label}
              </button>
            ),
          )}
          <button
            onClick={() => setScanKey((k) => k + 1)}
            disabled={loading}
            className="ml-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] text-mist/60 transition hover:bg-white/10 disabled:opacity-40"
          >
            {loading ? "..." : "↺ Scan"}
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-white/[0.04]" style={{ animationDelay: `${i * 60}ms` }} />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
          <p className="text-sm text-mist/50">Backend not available — start the FastAPI server to enable live scanning.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#030c12]">
          {/* Column headers */}
          <div className="grid min-w-[820px] grid-cols-[110px,80px,64px,110px,80px,80px,70px,70px,70px,60px] items-center border-b border-white/[0.06] px-3 py-2 text-[9px] uppercase tracking-[0.3em] text-mist/30">
            <span>Symbol</span>
            <span>Price</span>
            <span>Chg%</span>
            <span>Signal</span>
            <span>Conf.</span>
            <span>Trend</span>
            <span className="text-center">OB</span>
            <span className="text-center">RSI</span>
            <span className="text-center">R:R</span>
            <span />
          </div>

          <div className="min-w-[820px] divide-y divide-white/[0.04]">
            <AnimatePresence>
              {filtered.map((item, i) => {
                const isPos = item.pct_change >= 0;
                const isBull = item.trend === "bullish";
                const rowBg = item.signal.includes("STRONG BUY")
                  ? "bg-scanner-buy"
                  : item.signal.includes("STRONG SELL")
                  ? "bg-scanner-sell"
                  : "";

                return (
                  <motion.div
                    key={item.symbol}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.25, delay: i * 0.025 }}
                    className={`grid grid-cols-[110px,80px,64px,110px,80px,80px,70px,70px,70px,60px] items-center px-3 py-2.5 transition-all ${rowBg} hover:bg-white/[0.03] cursor-pointer`}
                    onClick={() => onSelectSymbol(item.symbol)}
                  >
                    {/* Symbol */}
                    <div className="flex items-center gap-2">
                      <div
                        className="h-6 w-6 flex-shrink-0 rounded-lg border flex items-center justify-center"
                        style={{
                          borderColor: isBull ? "rgba(69,208,176,0.3)" : "rgba(255,107,74,0.3)",
                          background: isBull ? "rgba(69,208,176,0.08)" : "rgba(255,107,74,0.08)",
                        }}
                      >
                        <span className="text-[7px] font-bold" style={{ color: isBull ? "#45d0b0" : "#ff6b4a" }}>
                          {item.symbol.slice(0, 2)}
                        </span>
                      </div>
                      <span className="font-display text-sm font-semibold text-white">{item.symbol}</span>
                    </div>

                    {/* Price */}
                    <span className="font-mono text-xs text-mist/80">{formatPrice(item.symbol, item.price)}</span>

                    {/* Change% */}
                    <span
                      className="font-mono text-xs font-semibold"
                      style={{ color: isPos ? "#45d0b0" : "#ff6b4a" }}
                    >
                      {isPos ? "+" : ""}{item.pct_change.toFixed(2)}%
                    </span>

                    {/* Signal */}
                    <div>{signalBadge(item.signal)}</div>

                    {/* Confidence bar */}
                    <div className="flex items-center gap-2">
                      <div className="relative h-1.5 w-full rounded-full bg-white/[0.07]">
                        <div
                          className="absolute left-0 top-0 h-1.5 rounded-full"
                          style={{
                            width: `${item.confidence}%`,
                            background: item.confidence > 70 ? "#45d0b0" : item.confidence > 50 ? "#ff9b4a" : "#7eafc0",
                          }}
                        />
                      </div>
                      <span className="text-[10px] text-mist/50 w-8">{item.confidence.toFixed(0)}%</span>
                    </div>

                    {/* Trend */}
                    <div>{trendBadge(item.trend)}</div>

                    {/* OB Count */}
                    <div className="text-center">
                      <span
                        className="inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          background: item.active_obs > 0 ? "rgba(69,208,176,0.12)" : "rgba(255,255,255,0.04)",
                          color: item.active_obs > 0 ? "#45d0b0" : "rgba(195,231,226,0.4)",
                        }}
                      >
                        {item.active_obs}/{item.ob_count}
                      </span>
                    </div>

                    {/* RSI */}
                    <div className="text-center">
                      <span className="font-mono text-xs font-semibold" style={{ color: rsiColor(item.rsi) }}>
                        {item.rsi.toFixed(0)}
                      </span>
                    </div>

                    {/* R:R */}
                    <div className="text-center">
                      <span
                        className="font-mono text-xs font-semibold"
                        style={{ color: item.risk_reward >= 2.5 ? "#45d0b0" : item.risk_reward >= 1.5 ? "#ff9b4a" : "#ff6b4a" }}
                      >
                        {item.risk_reward.toFixed(1)}R
                      </span>
                    </div>

                    {/* Analyze button */}
                    <div className="text-right">
                      <button
                        className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[9px] text-mist/50 transition hover:bg-white/[0.1] hover:text-white"
                        onClick={(e) => { e.stopPropagation(); onSelectSymbol(item.symbol); }}
                      >
                        Analyze →
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {!loading && filtered.length === 0 && !error && (
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 text-center">
          <p className="text-sm text-mist/40">No {mode !== "all" ? mode : ""} signals found for {filters.timeframe} timeframe.</p>
        </div>
      )}
    </div>
  );
}
