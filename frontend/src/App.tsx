import { startTransition, useDeferredValue, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

import { askAssistant, fetchAnalysis, fetchBacktest, fetchJournal, fetchScanner, saveJournalEntry } from "./lib/api";
import { getUser, clearAuth, saveSignal } from "./lib/auth";
import type { User } from "./lib/auth";
import { AuthModal } from "./components/AuthModal";
import { AssistantPanel } from "./components/AssistantPanel";
import { BacktestPanel } from "./components/BacktestPanel";
import { JournalPanel } from "./components/JournalPanel";
import { MarketScannerPanel } from "./components/MarketScannerPanel";
import { MultiTimeframePanel } from "./components/MultiTimeframePanel";
import { TradingChart } from "./components/TradingChart";
import { IntelligencePanel } from "./components/IntelligencePanel";
import type {
  AnalysisResponse,
  AssistantResponse,
  BacktestResponse,
  JournalEntry,
  MarketFilters,
  ScannerItem,
  Timeframe,
} from "./types/contracts";

// ── Constants ─────────────────────────────────────────────────────────────────

const STOCKS = [
  "AAPL","MSFT","GOOGL","AMZN","NVDA",
  "TSLA","META","JPM","V","JNJ",
  "UNH","XOM","WMT","PG","MA",
  "HD","BAC","CVX","KO","NFLX",
];
const FOREX = [
  "EURUSD","GBPUSD","USDJPY","USDCHF","AUDUSD",
  "USDCAD","NZDUSD","EURGBP","EURJPY","GBPJPY",
  "XAUUSD","XAGUSD",
];
const ALL_SYMBOLS = [...STOCKS, ...FOREX];
const TIMEFRAMES: Timeframe[] = ["1h", "4h", "1D"];
const TF_LABELS: Record<string, string> = { "1h": "1 Hour", "4h": "4 Hour", "1D": "Daily" };

const defaultFilters: MarketFilters = {
  symbol: "AAPL",
  timeframe: "1h",
  risk_tolerance: 55,
  sessions: ["london", "newyork"],
};

type Tab = "home" | "markets" | "chart" | "journal";

// ── Helpers ───────────────────────────────────────────────────────────────────

function isForex(sym: string) {
  return FOREX.includes(sym);
}

function formatPrice(price: number, sym: string) {
  if (isForex(sym) && price < 50) return price.toFixed(4);
  return `$${price.toFixed(2)}`;
}

function signalColors(signal: string) {
  if (signal.includes("STRONG BUY")) return { bg: "rgba(69,208,176,0.12)", border: "rgba(69,208,176,0.35)", text: "#45d0b0" };
  if (signal.includes("BUY"))        return { bg: "rgba(69,208,176,0.08)", border: "rgba(69,208,176,0.25)", text: "#45d0b0" };
  if (signal.includes("STRONG SELL"))return { bg: "rgba(255,107,74,0.12)", border: "rgba(255,107,74,0.35)", text: "#ff6b4a" };
  if (signal.includes("SELL"))       return { bg: "rgba(255,107,74,0.08)", border: "rgba(255,107,74,0.25)", text: "#ff6b4a" };
  return { bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.1)", text: "#8b9caf" };
}

// ── Boot screen ───────────────────────────────────────────────────────────────

function BootScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0d1117]">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.07] border border-white/10">
        <span className="font-display text-xl font-bold text-white">MP</span>
      </div>
      <h1 className="text-lg font-semibold text-white">Loading MarketPredict</h1>
      <p className="mt-1 text-sm text-white/40">Getting live data...</p>
      <div className="mt-5 flex items-center gap-2">
        {[0, 150, 300].map((d) => (
          <div key={d} className="h-1.5 w-1.5 rounded-full bg-white/30 animate-bounce" style={{ animationDelay: `${d}ms` }} />
        ))}
      </div>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────

export default function App() {
  const [user, setUser] = useState<User | null>(() => getUser());
  const [showAuth, setShowAuth] = useState(false);
  const [tab, setTab] = useState<Tab>("home");

  const [filters, setFilters] = useState<MarketFilters>(defaultFilters);
  const deferredFilters = useDeferredValue(filters);

  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [backtest, setBacktest]   = useState<BacktestResponse | null>(null);
  const [journal, setJournal]     = useState<JournalEntry[]>([]);
  const [scanData, setScanData]   = useState<ScannerItem[]>([]);
  const [assistantReply, setAssistantReply] = useState<AssistantResponse | null>(null);

  const [loading, setLoading]       = useState(true);
  const [asking, setAsking]         = useState(false);
  const [savingJournal, setSavingJournal] = useState(false);
  const [signalSaved, setSignalSaved]     = useState(false);
  const [refreshKey, setRefreshKey]       = useState(0);

  // asset picker dropdown
  const [showPicker, setShowPicker] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");

  // ── Data loading ────────────────────────────────────────────────────────────
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [a, b, j] = await Promise.all([
        fetchAnalysis(deferredFilters),
        fetchBacktest(deferredFilters),
        fetchJournal(),
      ]);
      if (!active) return;
      startTransition(() => {
        setAnalysis(a);
        setBacktest(b);
        setJournal(j);
      });
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [deferredFilters, refreshKey]);

  useEffect(() => {
    let active = true;
    async function loadScan() {
      const res = await fetchScanner({
        timeframe: deferredFilters.timeframe,
        sessions: deferredFilters.sessions,
        risk_tolerance: deferredFilters.risk_tolerance,
      });
      if (active) setScanData(res.results.filter((r) => !r.error));
    }
    void loadScan();
    const t = window.setInterval(() => void loadScan(), 90_000);
    return () => { active = false; clearInterval(t); };
  }, [deferredFilters.timeframe, deferredFilters.sessions.join(","), deferredFilters.risk_tolerance]);

  useEffect(() => {
    const t = window.setInterval(() => setRefreshKey((k) => k + 1), 45_000);
    return () => clearInterval(t);
  }, []);

  // ── Handlers ────────────────────────────────────────────────────────────────
  async function handleAsk(question: string) {
    setAsking(true);
    const reply = await askAssistant({
      question,
      symbol: filters.symbol,
      timeframe: filters.timeframe,
      risk_tolerance: filters.risk_tolerance,
      sessions: filters.sessions,
    });
    setAssistantReply(reply);
    setAsking(false);
  }

  async function handleSave(thesis: string) {
    if (!analysis) return;
    setSavingJournal(true);
    try {
      const entry = await saveJournalEntry({
        symbol: analysis.symbol,
        direction: analysis.trade_setup.direction,
        thesis,
        entry: analysis.trade_setup.entry,
        stop_loss: analysis.trade_setup.stop_loss,
        take_profit: analysis.trade_setup.take_profit,
        outcome: "open",
        tags: ["ai", analysis.trade_setup.signal.toLowerCase().replace(/\s+/g, "-")],
      });
      setJournal((curr) => [entry, ...curr].slice(0, 20));
    } finally {
      setSavingJournal(false);
    }
  }

  async function handleSaveSignal() {
    if (!analysis || !user) { setShowAuth(true); return; }
    try {
      await saveSignal({
        symbol: analysis.symbol,
        timeframe: analysis.timeframe,
        signal: analysis.trade_setup.signal,
        confidence: analysis.trade_setup.confidence,
        entry: analysis.trade_setup.entry,
        stop_loss: analysis.trade_setup.stop_loss,
        take_profit: analysis.trade_setup.take_profit,
        risk_reward: analysis.trade_setup.risk_reward,
      });
      setSignalSaved(true);
      setTimeout(() => setSignalSaved(false), 2500);
    } catch {/* silent */}
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  if (!analysis || !backtest) return <BootScreen />;

  const setup = analysis.trade_setup;
  const price = analysis.current_price;
  const prevClose = analysis.candles[analysis.candles.length - 2]?.close ?? price;
  const priceChange = price - prevClose;
  const pricePct = (priceChange / Math.max(prevClose, 0.01)) * 100;
  const priceUp = priceChange >= 0;
  const sc = signalColors(setup.signal);

  const filteredSymbols = ALL_SYMBOLS.filter((s) =>
    s.toLowerCase().includes(pickerQuery.toLowerCase())
  );

  const TABS: { id: Tab; label: string; icon: string }[] = [
    { id: "home",    label: "Home",    icon: "⊙" },
    { id: "markets", label: "Markets", icon: "▦" },
    { id: "chart",   label: "Chart",   icon: "◫" },
    { id: "journal", label: "Journal", icon: "☰" },
  ];

  return (
    <div className="min-h-screen bg-[#0d1117] text-white flex flex-col">

      {/* ── Top bar ─────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0d1117]/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.08] border border-white/10">
              <span className="text-xs font-bold text-white">MP</span>
            </div>
            <span className="text-sm font-semibold text-white">MarketPredict</span>
          </div>

          {/* Right: user */}
          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white">
                {user.username[0].toUpperCase()}
              </div>
              <button
                onClick={() => { clearAuth(); setUser(null); }}
                className="text-xs text-white/40 hover:text-white/70 transition"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowAuth(true)}
              className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-1.5 text-sm font-medium text-white hover:bg-white/10 transition"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* ── Asset + Timeframe selector bar ──────────────────────────────────── */}
      <div className="border-b border-white/[0.06] bg-[#111620]">
        <div className="mx-auto max-w-2xl px-4 py-3">
          <div className="flex items-center gap-3">

            {/* Asset picker */}
            <div className="relative flex-1">
              <button
                onClick={() => { setShowPicker((v) => !v); setPickerQuery(""); }}
                className="flex w-full items-center justify-between rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2.5 text-left transition hover:bg-white/[0.08]"
              >
                <div>
                  <p className="text-[10px] text-white/40 uppercase tracking-wider">Asset</p>
                  <p className="font-semibold text-white text-sm">
                    {isForex(filters.symbol)
                      ? `${filters.symbol.slice(0,3)}/${filters.symbol.slice(3)}`
                      : filters.symbol}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-sm" style={{ color: priceUp ? "#45d0b0" : "#ff6b4a" }}>
                    {formatPrice(price, filters.symbol)}
                  </p>
                  <p className="text-[11px]" style={{ color: priceUp ? "#45d0b0" : "#ff6b4a" }}>
                    {priceUp ? "▲" : "▼"} {Math.abs(pricePct).toFixed(2)}%
                  </p>
                </div>
              </button>

              {/* Picker dropdown */}
              <AnimatePresence>
                {showPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute top-full left-0 right-0 z-50 mt-1.5 rounded-2xl border border-white/[0.1] bg-[#161b22] shadow-2xl"
                  >
                    <div className="p-2">
                      <input
                        autoFocus
                        placeholder="Search assets..."
                        value={pickerQuery}
                        onChange={(e) => setPickerQuery(e.target.value)}
                        className="w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-sm text-white outline-none placeholder:text-white/25 focus:border-white/15"
                      />
                    </div>
                    <div className="max-h-56 overflow-y-auto px-2 pb-2">
                      {filteredSymbols.length === 0 && (
                        <p className="py-4 text-center text-xs text-white/30">No results</p>
                      )}
                      {/* Stocks */}
                      {filteredSymbols.filter((s) => STOCKS.includes(s)).length > 0 && (
                        <>
                          <p className="px-2 py-1 text-[9px] uppercase tracking-widest text-white/25">Stocks</p>
                          {filteredSymbols.filter((s) => STOCKS.includes(s)).map((sym) => (
                            <button
                              key={sym}
                              onMouseDown={() => {
                                setFilters((p) => ({ ...p, symbol: sym }));
                                setShowPicker(false);
                              }}
                              className={`w-full rounded-xl px-3 py-2 text-left text-sm font-medium transition hover:bg-white/[0.07] ${
                                sym === filters.symbol ? "text-[#45d0b0]" : "text-white/70"
                              }`}
                            >
                              {sym}
                            </button>
                          ))}
                        </>
                      )}
                      {/* Forex */}
                      {filteredSymbols.filter((s) => FOREX.includes(s)).length > 0 && (
                        <>
                          <p className="px-2 py-1 text-[9px] uppercase tracking-widest text-white/25">Forex & Metals</p>
                          {filteredSymbols.filter((s) => FOREX.includes(s)).map((sym) => (
                            <button
                              key={sym}
                              onMouseDown={() => {
                                setFilters((p) => ({ ...p, symbol: sym }));
                                setShowPicker(false);
                              }}
                              className={`w-full rounded-xl px-3 py-2 text-left text-sm font-medium transition hover:bg-white/[0.07] ${
                                sym === filters.symbol ? "text-[#ff9b4a]" : "text-white/70"
                              }`}
                            >
                              {sym.slice(0,3)}/{sym.slice(3)}
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Timeframe pills */}
            <div className="flex gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  onClick={() => setFilters((p) => ({ ...p, timeframe: tf }))}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    filters.timeframe === tf
                      ? "bg-white/[0.12] text-white"
                      : "text-white/35 hover:text-white/70"
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            {/* Refresh */}
            <button
              onClick={() => setRefreshKey((k) => k + 1)}
              disabled={loading}
              className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-2.5 text-white/50 hover:text-white transition disabled:opacity-40"
              title="Refresh data"
            >
              <span className={`text-sm ${loading ? "animate-spin inline-block" : ""}`}>↺</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Auth modal ───────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showAuth && (
          <AuthModal
            onSuccess={(u) => { setUser(u); setShowAuth(false); }}
            onClose={() => setShowAuth(false)}
          />
        )}
      </AnimatePresence>

      {/* ── Tab content ─────────────────────────────────────────────────────── */}
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-5">
        <AnimatePresence mode="wait">
          {tab === "home" && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Big signal hero card */}
              <div
                className="rounded-2xl border p-6"
                style={{ background: sc.bg, borderColor: sc.border }}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-white/40 uppercase tracking-wider mb-1">AI Recommendation</p>
                    <h2
                      className="text-4xl font-bold tracking-wide"
                      style={{ color: sc.text }}
                    >
                      {setup.signal}
                    </h2>
                    <p className="mt-1 text-sm text-white/50">
                      {setup.confidence.toFixed(0)}% confident · {setup.risk_level} risk
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-white/40 mb-1">Win Chance</p>
                    <p className="text-2xl font-bold text-white">{setup.probability_of_success}%</p>
                  </div>
                </div>

                {/* Direction banner */}
                {setup.direction !== "WAIT" && (
                  <div className="mt-4 rounded-xl bg-white/[0.06] px-4 py-3">
                    <p className="text-sm font-medium text-white">
                      {setup.direction === "BUY"
                        ? "↗ Price is expected to go up — consider buying"
                        : "↘ Price is expected to go down — consider selling"}
                    </p>
                  </div>
                )}

                {/* Why this signal */}
                {setup.rationale.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {setup.rationale.slice(0, 4).map((r) => (
                      <span
                        key={r}
                        className="rounded-lg border border-white/[0.08] bg-white/[0.05] px-2.5 py-1 text-xs text-white/60"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                )}

                {/* Save button */}
                <button
                  onClick={handleSaveSignal}
                  className={`mt-4 w-full rounded-xl py-2.5 text-sm font-semibold transition ${
                    signalSaved
                      ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"
                      : "bg-white/[0.07] border border-white/10 text-white/60 hover:bg-white/[0.12] hover:text-white"
                  }`}
                >
                  {signalSaved ? "✓ Signal Saved" : user ? "Save This Signal" : "Sign In to Save Signal"}
                </button>
              </div>

              {/* Entry / Stop / Target */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#161b22] p-5">
                <p className="text-xs text-white/40 uppercase tracking-wider mb-4">Trade Levels</p>
                <div className="grid grid-cols-3 gap-3">
                  <LevelCard label="Enter at" value={setup.entry} color="#53b6ff" sym={filters.symbol} />
                  <LevelCard label="Stop Loss" value={setup.stop_loss} color="#ff6b4a" sym={filters.symbol} />
                  <LevelCard label="Target" value={setup.take_profit} color="#45d0b0" sym={filters.symbol} />
                </div>
                {setup.direction !== "WAIT" && (
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-white/[0.04] px-4 py-3">
                    <div>
                      <p className="text-xs text-white/40">Reward vs Risk</p>
                      <p className="font-bold text-white text-lg">{setup.risk_reward.toFixed(1)}x</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-white/40">Risk</p>
                      <p className="text-sm font-semibold text-white/70">
                        {formatPrice(Math.abs(setup.entry - setup.stop_loss), filters.symbol)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-white/40">Potential Gain</p>
                      <p className="text-sm font-semibold" style={{ color: "#45d0b0" }}>
                        {formatPrice(Math.abs(setup.take_profit - setup.entry), filters.symbol)}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* AI Chat */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#161b22] p-5">
                <p className="text-xs text-white/40 uppercase tracking-wider mb-4">Ask AI</p>
                <AssistantPanel
                  filters={filters}
                  response={assistantReply}
                  asking={asking}
                  onAsk={handleAsk}
                />
              </div>
            </motion.div>
          )}

          {tab === "markets" && (
            <motion.div
              key="markets"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="rounded-2xl border border-white/[0.08] bg-[#161b22] p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-white">Live Market Scan</h2>
                    <p className="text-xs text-white/40 mt-0.5">{scanData.length} assets · updating every 90s</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="live-dot" />
                    <span className="text-xs text-white/40">Live</span>
                  </div>
                </div>
                <MarketScannerPanel
                  filters={filters}
                  onSelectSymbol={(sym) => {
                    setFilters((p) => ({ ...p, symbol: sym }));
                    setTab("home");
                  }}
                />
              </div>
            </motion.div>
          )}

          {tab === "chart" && (
            <motion.div
              key="chart"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="rounded-2xl border border-white/[0.08] bg-[#161b22] p-5">
                <h2 className="font-semibold text-white mb-4">Price Chart</h2>
                <TradingChart analysis={analysis} />
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-[#161b22] p-5">
                <h2 className="font-semibold text-white mb-1">Timeframe Overview</h2>
                <p className="text-xs text-white/40 mb-4">Signal across short, medium and long term</p>
                <MultiTimeframePanel filters={filters} />
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-[#161b22] p-5">
                <h2 className="font-semibold text-white mb-1">Market Details</h2>
                <p className="text-xs text-white/40 mb-4">Price action patterns and key levels</p>
                <IntelligencePanel analysis={analysis} />
              </div>
            </motion.div>
          )}

          {tab === "journal" && (
            <motion.div
              key="journal"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Strategy stats */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#161b22] p-5">
                <h2 className="font-semibold text-white mb-1">Strategy Performance</h2>
                <p className="text-xs text-white/40 mb-4">How this AI strategy has performed historically</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatCard label="Win Rate" value={`${backtest.win_rate.toFixed(0)}%`} color="#45d0b0" />
                  <StatCard label="Total Trades" value={String(backtest.total_trades)} />
                  <StatCard label="Avg Reward" value={`${backtest.expectancy.toFixed(2)}R`} color={backtest.expectancy > 0 ? "#45d0b0" : "#ff6b4a"} />
                  <StatCard label="Max Drawdown" value={`${backtest.max_drawdown.toFixed(1)}%`} color="#ff9b4a" />
                </div>
              </div>

              {/* Trade journal */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#161b22] p-5">
                <h2 className="font-semibold text-white mb-1">Trade Journal</h2>
                <p className="text-xs text-white/40 mb-4">Log and track your trades</p>
                <JournalPanel
                  analysis={analysis}
                  entries={journal}
                  onSave={handleSave}
                  saving={savingJournal}
                />
              </div>

              {/* Backtest panel */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#161b22] p-5">
                <h2 className="font-semibold text-white mb-4">Recent Trades (Backtest)</h2>
                <BacktestPanel backtest={backtest} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── Bottom tab bar ───────────────────────────────────────────────────── */}
      <nav className="sticky bottom-0 border-t border-white/[0.07] bg-[#0d1117]/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl">
          {TABS.map(({ id, label, icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex flex-1 flex-col items-center gap-1 py-3 text-xs font-medium transition ${
                tab === id ? "text-white" : "text-white/35 hover:text-white/60"
              }`}
            >
              <span className="text-base leading-none">{icon}</span>
              <span>{label}</span>
              {tab === id && (
                <motion.div layoutId="tab-indicator" className="h-0.5 w-8 rounded-full bg-white/60" />
              )}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

// ── Small reusable cards ──────────────────────────────────────────────────────

function LevelCard({ label, value, color, sym }: { label: string; value: number; color: string; sym: string }) {
  return (
    <div className="rounded-xl border p-3 text-center" style={{ borderColor: color + "30", background: color + "08" }}>
      <p className="text-[10px] text-white/40 mb-1">{label}</p>
      <p className="font-bold text-sm" style={{ color }}>
        {FOREX.includes(sym) && value < 50 ? value.toFixed(4) : `$${value.toFixed(2)}`}
      </p>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-center">
      <p className="text-[10px] text-white/40 mb-1">{label}</p>
      <p className="font-bold text-base" style={{ color: color ?? "rgba(255,255,255,0.85)" }}>{value}</p>
    </div>
  );
}
