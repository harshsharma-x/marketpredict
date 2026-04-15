import { useState } from "react";
import { motion } from "framer-motion";
import type { MarketFilters, SessionName, Timeframe } from "../types/contracts";

interface ControlBarProps {
  filters: MarketFilters;
  loading: boolean;
  onFiltersChange: (next: MarketFilters) => void;
  onRefresh: () => void;
}

const STOCKS = [
  "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA",
  "TSLA", "META", "JPM", "V", "JNJ",
  "UNH", "XOM", "WMT", "PG", "MA",
  "HD", "BAC", "CVX", "KO", "NFLX",
];

const FOREX = [
  "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD",
  "USDCAD", "NZDUSD", "EURGBP", "EURJPY", "GBPJPY",
  "XAUUSD", "XAGUSD",
];

const WATCHLIST = [...STOCKS, ...FOREX];

const TIMEFRAMES: Timeframe[] = ["1m", "5m", "15m", "1h", "4h", "1D"];

const TF_LABELS: Record<Timeframe, string> = {
  "1m": "1 Min",
  "5m": "5 Min",
  "15m": "15 Min",
  "1h": "1 Hour",
  "4h": "4 Hour",
  "1D": "Daily",
};

const SESSIONS: { key: SessionName; label: string; color: string }[] = [
  { key: "london", label: "London", color: "#53b6ff" },
  { key: "newyork", label: "New York", color: "#ff9b4a" },
];

export function ControlBar({ filters, loading, onFiltersChange, onRefresh }: ControlBarProps) {
  const [symbolInput, setSymbolInput] = useState(filters.symbol);
  const [showWatchlist, setShowWatchlist] = useState(false);

  function update<K extends keyof MarketFilters>(key: K, value: MarketFilters[K]) {
    onFiltersChange({ ...filters, [key]: value });
  }

  function selectSymbol(sym: string) {
    setSymbolInput(sym);
    update("symbol", sym);
    setShowWatchlist(false);
  }

  function handleSymbolKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      const v = symbolInput.trim().toUpperCase();
      if (v) { update("symbol", v); setShowWatchlist(false); }
    }
  }

  function handleSymbolBlur(e: React.FocusEvent<HTMLInputElement>) {
    const v = e.target.value.trim().toUpperCase();
    if (v && v !== filters.symbol) update("symbol", v);
    setTimeout(() => setShowWatchlist(false), 180);
  }

  function toggleSession(session: SessionName) {
    const has = filters.sessions.includes(session);
    const sessions = has
      ? filters.sessions.filter((s) => s !== session)
      : [...filters.sessions, session];
    update("sessions", sessions.length > 0 ? sessions : [session]);
  }

  const riskLabel =
    filters.risk_tolerance <= 33 ? "Conservative" : filters.risk_tolerance <= 66 ? "Balanced" : "Aggressive";

  const riskColor =
    filters.risk_tolerance <= 33 ? "#45d0b0" : filters.risk_tolerance <= 66 ? "#ff9b4a" : "#ff6b4a";

  return (
    <div className="bg-[#161b22] grid gap-3 rounded-2xl border border-white/[0.08] p-4 shadow-panel lg:grid-cols-[1fr,0.7fr,0.9fr,0.85fr,auto]">

      {/* Symbol search */}
      <div className="relative space-y-1.5">
        <label className="eyebrow">Choose Asset</label>
        <div className="relative">
          <input
            className="field-shell pr-8"
            value={symbolInput}
            onChange={(e) => {
              setSymbolInput(e.target.value.toUpperCase());
              setShowWatchlist(true);
            }}
            onKeyDown={handleSymbolKeyDown}
            onFocus={() => setShowWatchlist(true)}
            onBlur={handleSymbolBlur}
            placeholder="AAPL"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-mist/30 text-xs">↵</span>
        </div>

        {/* Dropdown */}
        {showWatchlist && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute top-full left-0 z-50 mt-1.5 w-full rounded-2xl border border-white/[0.08] bg-[#040e14]/95 shadow-panel backdrop-blur-xl"
          >
            <div className="max-h-60 overflow-y-auto p-1.5">
              {/* Stocks group */}
              {STOCKS.filter((s) => s.includes(symbolInput) || symbolInput === "").length > 0 && (
                <>
                  <p className="px-3 pb-1 pt-1.5 text-[8px] uppercase tracking-[0.3em] text-mist/30">Stocks</p>
                  {STOCKS.filter((s) => s.includes(symbolInput) || symbolInput === "").map((sym) => (
                    <button
                      key={sym}
                      onMouseDown={() => selectSymbol(sym)}
                      className={`w-full rounded-xl px-3 py-2 text-left text-sm transition hover:bg-white/[0.06] ${
                        sym === filters.symbol ? "bg-white/[0.08] text-glow" : "text-mist/70"
                      }`}
                    >
                      <span className="font-display font-semibold">{sym}</span>
                    </button>
                  ))}
                </>
              )}
              {/* Forex group */}
              {FOREX.filter((s) => s.includes(symbolInput) || symbolInput === "").length > 0 && (
                <>
                  <p className="px-3 pb-1 pt-1.5 text-[8px] uppercase tracking-[0.3em] text-mist/30">Forex</p>
                  {FOREX.filter((s) => s.includes(symbolInput) || symbolInput === "").map((sym) => (
                    <button
                      key={sym}
                      onMouseDown={() => selectSymbol(sym)}
                      className={`w-full rounded-xl px-3 py-2 text-left text-sm transition hover:bg-white/[0.06] ${
                        sym === filters.symbol ? "bg-white/[0.08] text-copper" : "text-mist/70"
                      }`}
                    >
                      <span className="font-display font-semibold">{sym.slice(0, 3)}</span>
                      <span className="text-mist/40">/{sym.slice(3)}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Timeframe selector */}
      <div className="space-y-1.5">
        <label className="eyebrow">Timeframe</label>
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-1">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => update("timeframe", tf)}
              className={`rounded-xl py-1.5 text-xs font-semibold transition-all ${
                filters.timeframe === tf
                  ? "bg-white/[0.12] text-white shadow-inner"
                  : "text-mist/45 hover:bg-white/[0.05] hover:text-mist/80"
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
        <p className="text-[9px] text-mist/30">{TF_LABELS[filters.timeframe]}</p>
      </div>

      {/* Risk calibration */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="eyebrow">Risk Level</label>
          <span className="text-[9px] font-semibold" style={{ color: riskColor }}>
            {riskLabel}
          </span>
        </div>
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs text-mist/50">How much risk?</span>
            <span className="font-display text-sm font-bold" style={{ color: riskColor }}>
              {filters.risk_tolerance}%
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            value={filters.risk_tolerance}
            onChange={(e) => update("risk_tolerance", Number(e.target.value))}
            className="w-full"
            style={{ accentColor: riskColor }}
          />
          <div className="mt-1.5 flex justify-between text-[9px] text-mist/25">
            <span>Conservative</span>
            <span>Aggressive</span>
          </div>
        </div>
      </div>

      {/* Session filter */}
      <div className="space-y-1.5">
        <label className="eyebrow">Trading Session</label>
        <div className="space-y-1.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-2">
          {SESSIONS.map(({ key, label, color }) => {
            const active = filters.sessions.includes(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleSession(key)}
                className="relative w-full overflow-hidden rounded-xl px-3 py-2 text-left text-sm font-medium transition-all"
                style={{
                  background: active ? `${color}18` : "rgba(255,255,255,0.03)",
                  border: `1px solid ${active ? color + "40" : "rgba(255,255,255,0.05)"}`,
                  color: active ? color : "rgba(195,231,226,0.45)",
                }}
              >
                <span className="flex items-center gap-2">
                  {active && <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />}
                  {label}
                  {active && <span className="ml-auto text-[9px] opacity-70">Active ✓</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Refresh button */}
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="relative overflow-hidden rounded-3xl border border-glow/25 bg-gradient-to-br from-glow/15 to-ocean/10 px-5 text-left transition-all hover:-translate-y-0.5 hover:border-glow/50 hover:shadow-glow disabled:opacity-60"
      >
        {loading && (
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer" />
        )}
        <p className="eyebrow">Market Refresh</p>
        <p className="mt-2 font-display text-lg font-semibold text-white">
          {loading ? "Analyzing..." : "Refresh Now"}
        </p>
        <p className="mt-1 text-xs text-mist/50">
          {loading ? "Running AI analysis..." : "Re-run AI + market analysis"}
        </p>
        {!loading && <p className="mt-2 text-[10px] text-glow/60">↺ Auto-updates every 45s</p>}
      </button>
    </div>
  );
}
