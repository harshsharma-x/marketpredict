import { motion } from "framer-motion";
import type { AnalysisResponse } from "../types/contracts";

interface IntelligencePanelProps {
  analysis: AnalysisResponse;
}

export function IntelligencePanel({ analysis }: IntelligencePanelProps) {
  const blocks = analysis.order_blocks.slice(-4);
  const gaps = analysis.fair_value_gaps.slice(-4);
  const zones = analysis.supply_demand_zones.slice(-5);
  const activeAlerts = analysis.alerts.slice(0, 4);

  const activeOBs = blocks.filter((b) => !b.mitigated).length;
  const unfilledFVGs = gaps.filter((g) => !g.filled).length;

  return (
    <div className="space-y-4">
      {/* Summary metrics */}
      <div className="grid gap-3 sm:grid-cols-4">
        <SummaryMetric
          label="Trend Shifts Detected"
          value={analysis.structure.events.length}
          note="direction changes"
          color="#45d0b0"
        />
        <SummaryMetric
          label="Stop Hunt Events"
          value={analysis.liquidity.sweeps.length}
          note="traps triggered"
          color="#ff9b4a"
        />
        <SummaryMetric
          label="Active Price Zones"
          value={activeOBs}
          note={`of ${blocks.length} zones`}
          color="#53b6ff"
        />
        <SummaryMetric
          label="Prime Trading Hours"
          value={analysis.sessions.kill_zone ? "ACTIVE" : "INACTIVE"}
          note={analysis.sessions.active_session}
          color={analysis.sessions.kill_zone ? "#ff9b4a" : "#7eafc0"}
          isText
        />
      </div>

      {/* Alerts feed */}
      {activeAlerts.length > 0 && (
        <div className="space-y-2">
          {activeAlerts.map((alert, i) => {
            const isStrong = alert.signal.includes("STRONG");
            const isBuy = alert.signal.includes("BUY");
            const isSell = alert.signal.includes("SELL") || alert.signal.includes("SELL");
            const color = isBuy ? "#45d0b0" : isSell ? "#ff6b4a" : "#ff9b4a";

            return (
              <motion.div
                key={`${alert.signal}-${alert.timestamp}-${i}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.07 }}
                className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3"
                style={{ borderLeftColor: color + "60", borderLeftWidth: 2 }}
              >
                <div
                  className="mt-0.5 h-2 w-2 flex-shrink-0 rounded-full"
                  style={{ background: color, boxShadow: `0 0 6px ${color}`, animation: isStrong ? "pulse 2s infinite" : "none" }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-xs font-bold" style={{ color }}>
                      {alert.signal}
                    </span>
                    <span className="text-[9px] text-mist/30">{new Date(alert.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-mist/60">{alert.message}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Three zone lists */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ZoneList
          title="Key Price Zones"
          count={blocks.length}
          color="#45d0b0"
          items={blocks.map((b) => ({
            key: `${b.index}-${b.direction}`,
            direction: b.direction,
            low: b.zone_low,
            high: b.zone_high,
            meta: `${b.score.toFixed(0)}% strength`,
            badge: b.mitigated ? "used up" : "active",
            badgeColor: b.mitigated ? "#7eafc0" : "#45d0b0",
          }))}
        />
        <ZoneList
          title="Price Imbalances"
          count={gaps.length}
          color="#53b6ff"
          items={gaps.map((g) => ({
            key: `${g.index}-${g.direction}`,
            direction: g.direction,
            low: g.zone_low,
            high: g.zone_high,
            meta: `${g.fill_pct.toFixed(0)}% closed`,
            badge: g.filled ? "filled" : "open",
            badgeColor: g.filled ? "#7eafc0" : "#53b6ff",
          }))}
        />
        <ZoneList
          title="Buy & Sell Zones"
          count={zones.length}
          color="#ff9b4a"
          items={zones.map((z) => ({
            key: `${z.index}-${z.type}`,
            direction: z.type,
            low: z.zone_low,
            high: z.zone_high,
            meta: `${z.strength.toFixed(0)}% strength`,
            badge: `×${z.touches} touches`,
            badgeColor: "#ff9b4a",
          }))}
        />
      </div>

      {/* Liquidity clusters */}
      {(analysis.liquidity.equal_highs.length > 0 || analysis.liquidity.equal_lows.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <LiquidityClusterList
            title="Resistance Clusters"
            clusters={analysis.liquidity.equal_highs.slice(-3)}
            color="#ff9b4a"
          />
          <LiquidityClusterList
            title="Support Clusters"
            clusters={analysis.liquidity.equal_lows.slice(-3)}
            color="#53b6ff"
          />
        </div>
      )}
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function SummaryMetric({
  label,
  value,
  note,
  color,
  isText = false,
}: {
  label: string;
  value: number | string;
  note: string;
  color: string;
  isText?: boolean;
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
      <p className="eyebrow">{label}</p>
      <p
        className="mt-1.5 font-display font-bold"
        style={{ color, fontSize: isText ? "0.9rem" : "1.4rem" }}
      >
        {value}
      </p>
      <p className="mt-0.5 text-xs text-white/40">{note}</p>
    </div>
  );
}

function ZoneList({
  title,
  count,
  color,
  items,
}: {
  title: string;
  count: number;
  color: string;
  items: Array<{
    key: string;
    direction: string;
    low: number;
    high: number;
    meta: string;
    badge: string;
    badgeColor: string;
  }>;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          <p className="font-display text-sm font-semibold text-white">{title}</p>
        </div>
        <span
          className="rounded-full px-2 py-0.5 text-[9px] font-semibold"
          style={{ background: color + "18", color }}
        >
          {count}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        {items.map((item, i) => (
          <motion.div
            key={item.key}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold capitalize text-white">{item.direction}</span>
              <span
                className="rounded px-1.5 py-0.5 text-[8px] font-semibold"
                style={{ background: item.badgeColor + "20", color: item.badgeColor }}
              >
                {item.badge}
              </span>
            </div>
            <p className="mt-1 font-mono text-[10px] text-mist/55">
              ${item.low.toFixed(2)} – ${item.high.toFixed(2)}
            </p>
            <p className="text-[9px] text-mist/35">{item.meta}</p>
          </motion.div>
        ))}

        {items.length === 0 && (
          <p className="text-center text-xs text-mist/30 py-2">No zones detected</p>
        )}
      </div>
    </div>
  );
}

function LiquidityClusterList({
  title,
  clusters,
  color,
}: {
  title: string;
  clusters: Array<{ level: number; touches: number; bias: string }>;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
      <p className="font-display text-sm font-semibold" style={{ color }}>{title}</p>
      <div className="mt-2 space-y-1.5">
        {clusters.map((c, i) => (
          <div key={i} className="flex items-center justify-between rounded-xl bg-black/20 px-3 py-2">
            <span className="font-mono text-xs text-white">${c.level.toFixed(2)}</span>
            <div className="flex items-center gap-2">
              <span className="text-[9px] text-mist/45">×{c.touches} touches</span>
              <span className="text-[9px] capitalize" style={{ color }}>{c.bias}</span>
            </div>
          </div>
        ))}
        {clusters.length === 0 && <p className="text-xs text-mist/30">None detected</p>}
      </div>
    </div>
  );
}
