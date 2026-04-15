import { motion } from "framer-motion";
import type { BacktestResponse } from "../types/contracts";

interface BacktestPanelProps {
  backtest: BacktestResponse;
}

export function BacktestPanel({ backtest }: BacktestPanelProps) {
  const winRate = backtest.win_rate;
  const pf = backtest.profit_factor;
  const wrc = winRate >= 60 ? "#45d0b0" : winRate >= 45 ? "#ff9b4a" : "#ff6b4a";
  const pfc = pf >= 1.5 ? "#45d0b0" : pf >= 1.0 ? "#ff9b4a" : "#ff6b4a";

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Win Rate" value={`${winRate}%`} color={wrc} subtext={`${backtest.wins}W / ${backtest.losses}L`} />
        <StatCard label="Expectancy" value={`${backtest.expectancy}R`} color={backtest.expectancy > 0 ? "#45d0b0" : "#ff6b4a"} />
        <StatCard label="Profit Factor" value={`${pf}×`} color={pfc} subtext={pf >= 2 ? "Excellent" : pf >= 1.5 ? "Good" : "Fair"} />
        <StatCard label="Max Drawdown" value={`${backtest.max_drawdown}R`} color={backtest.max_drawdown > 5 ? "#ff6b4a" : "#ff9b4a"} />
      </div>

      {/* Win rate bar */}
      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="text-mist/50">Strategy Performance Band</span>
          <span style={{ color: wrc }} className="font-display font-bold">{winRate}% Win Rate</span>
        </div>
        <div className="relative h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div
            className="absolute left-0 top-0 h-full rounded-full"
            style={{ background: `linear-gradient(90deg, ${wrc}, ${wrc}88)` }}
            initial={{ width: 0 }}
            animate={{ width: `${winRate}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
          {/* 50% marker */}
          <div className="absolute top-0 h-full w-px bg-white/20" style={{ left: "50%" }} />
        </div>
        <div className="mt-1.5 flex justify-between text-[9px] text-mist/25">
          <span>0%</span>
          <span>50% Breakeven</span>
          <span>100%</span>
        </div>
      </div>

      {/* Trade tape */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#030c12]">
        <div className="flex items-center justify-between border-b border-white/[0.05] px-4 py-3">
          <p className="font-display text-sm font-semibold text-white">Sample Trade Tape</p>
          <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-mist/40">
            {backtest.total_trades} scanned
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.05] text-[9px] uppercase tracking-[0.25em] text-mist/30">
                <th className="px-4 py-2.5 font-medium">Signal</th>
                <th className="px-3 py-2.5 font-medium">Dir</th>
                <th className="px-3 py-2.5 font-medium">Entry</th>
                <th className="px-3 py-2.5 font-medium">R:R</th>
                <th className="px-3 py-2.5 font-medium">Outcome</th>
                <th className="px-3 py-2.5 font-medium">PnL</th>
              </tr>
            </thead>
            <tbody>
              {backtest.sample_trades.map((trade, i) => {
                const isWin = trade.outcome === "win";
                const isLoss = trade.outcome === "loss";
                const pnlColor = trade.pnl_r > 0 ? "#45d0b0" : trade.pnl_r < 0 ? "#ff6b4a" : "#7eafc0";

                return (
                  <motion.tr
                    key={`${trade.index}-${trade.signal}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.04 }}
                    className="border-b border-white/[0.04] hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-2.5 font-display text-xs font-semibold text-white">{trade.signal}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-semibold"
                        style={{
                          color: trade.direction === "BUY" ? "#45d0b0" : trade.direction === "SELL" ? "#ff6b4a" : "#7eafc0",
                          background: trade.direction === "BUY" ? "rgba(69,208,176,0.12)" : trade.direction === "SELL" ? "rgba(255,107,74,0.12)" : "rgba(255,255,255,0.05)",
                        }}
                      >
                        {trade.direction}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-mist/65">{trade.entry.toFixed(2)}</td>
                    <td className="px-3 py-2.5 font-mono text-mist/65">{trade.risk_reward.toFixed(1)}R</td>
                    <td className="px-3 py-2.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] capitalize"
                        style={{
                          color: isWin ? "#45d0b0" : isLoss ? "#ff6b4a" : "#7eafc0",
                          background: isWin ? "rgba(69,208,176,0.1)" : isLoss ? "rgba(255,107,74,0.1)" : "rgba(255,255,255,0.05)",
                        }}
                      >
                        {trade.outcome}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold" style={{ color: pnlColor }}>
                      {trade.pnl_r > 0 ? "+" : ""}{trade.pnl_r.toFixed(2)}R
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
  subtext,
}: {
  label: string;
  value: string;
  color: string;
  subtext?: string;
}) {
  return (
    <div
      className="rounded-2xl border p-3.5"
      style={{ borderColor: color + "20", background: color + "08" }}
    >
      <p className="eyebrow">{label}</p>
      <p className="mt-2 font-display text-2xl font-bold" style={{ color }}>
        {value}
      </p>
      {subtext && <p className="mt-0.5 text-[10px] text-mist/40">{subtext}</p>}
    </div>
  );
}
