import { useCallback, useRef, useState } from "react";
import type {
  AnalysisResponse,
  FairValueGap,
  LiquidityCluster,
  LiquiditySweep,
  OrderBlock,
  SupplyDemandZone,
  TradeSetup,
} from "../types/contracts";

interface TradingChartProps {
  analysis: AnalysisResponse;
}

const W = 1160;
const H = 620;
const VOL_H = 90;          // volume panel height
const PAD = { top: 20, right: 72, bottom: 28, left: 4, volGap: 8 };
const MAIN_H = H - VOL_H - PAD.top - PAD.bottom - PAD.volGap;
const PLOT_W = W - PAD.left - PAD.right;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(v: number, dp = 2) {
  return v.toFixed(dp);
}

function signalColor(signal: string): string {
  if (signal.includes("STRONG BUY")) return "#45d0b0";
  if (signal.includes("BUY")) return "#45d0b0";
  if (signal.includes("STRONG SELL")) return "#ff6b4a";
  if (signal.includes("SELL")) return "#ff6b4a";
  return "#7eafc0";
}

function trendColor(trend: string): string {
  if (trend === "bullish") return "#45d0b0";
  if (trend === "bearish") return "#ff6b4a";
  return "#7eafc0";
}

function formatTime(ts: string, timeframe: string): string {
  const d = new Date(ts);
  if (timeframe === "1D") return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

// ─── Main component ────────────────────────────────────────────────────────────

export function TradingChart({ analysis }: TradingChartProps) {
  const candles = analysis.candles.slice(-100);
  const timeframe = analysis.timeframe;
  const setup = analysis.trade_setup;

  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ x: number; y: number; idx: number } | null>(null);

  const visibleStart = analysis.chart_context
    ? Math.max(analysis.chart_context.visible_end_index - candles.length + 1, analysis.chart_context.visible_start_index)
    : 0;
  const visibleEnd = visibleStart + candles.length - 1;

  const maxPrice = Math.max(...candles.map((c) => c.high));
  const minPrice = Math.min(...candles.map((c) => c.low));
  const priceRange = maxPrice - minPrice || 1;
  const candleW = PLOT_W / candles.length;

  const maxVolume = Math.max(...candles.map((c) => c.volume), 1);
  const volTop = PAD.top + MAIN_H + PAD.volGap;

  const xForIndex = useCallback(
    (index: number) => PAD.left + (index - visibleStart + 0.5) * candleW,
    [visibleStart, candleW],
  );

  const yForPrice = useCallback(
    (price: number) => PAD.top + ((maxPrice - price) / priceRange) * MAIN_H,
    [maxPrice, priceRange],
  );

  const yForVol = useCallback(
    (vol: number) => volTop + VOL_H - (vol / maxVolume) * (VOL_H - 4),
    [volTop, maxVolume],
  );

  function inView(index: number) {
    return index >= visibleStart && index <= visibleEnd;
  }

  // Mouse interaction
  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * W;
    const svgY = ((e.clientY - rect.top) / rect.height) * H;
    const localIdx = Math.floor((svgX - PAD.left) / candleW);
    const idx = Math.max(0, Math.min(candles.length - 1, localIdx));
    setHover({ x: svgX, y: svgY, idx });
  }

  function handleMouseLeave() {
    setHover(null);
  }

  // ── Zone renderers ───────────────────────────────────────────────────────────

  function renderZone(
    zone: OrderBlock | FairValueGap | SupplyDemandZone,
    fill: string,
    stroke: string,
    opacity: number,
    startIndex: number,
    endIndex: number = visibleEnd,
    key: string,
    label?: string,
  ) {
    if (endIndex < visibleStart || startIndex > visibleEnd) return null;
    const x = xForIndex(Math.max(startIndex, visibleStart)) - candleW * 0.5;
    const x2 = xForIndex(Math.min(endIndex, visibleEnd)) + candleW * 0.5;
    const y = yForPrice(zone.zone_high);
    const h = Math.max(2, yForPrice(zone.zone_low) - y);

    return (
      <g key={key}>
        <rect x={x} y={y} width={x2 - x} height={h} fill={fill} fillOpacity={opacity} rx={4} />
        <rect x={x} y={y} width={x2 - x} height={h} fill="none" stroke={stroke} strokeOpacity={0.4} strokeWidth={0.8} rx={4} />
        {label && h > 12 && (
          <text x={x + 6} y={y + 11} fill={stroke} fillOpacity={0.85} fontSize={9} fontFamily="Space Grotesk">
            {label}
          </text>
        )}
      </g>
    );
  }

  function renderFVGZone(gap: FairValueGap, key: string) {
    if (gap.fill_index !== null && gap.fill_index !== undefined && gap.fill_index < visibleStart) return null;
    const startIndex = gap.index - 1;
    const endIndex = gap.fill_index ?? visibleEnd;
    if (endIndex < visibleStart || startIndex > visibleEnd) return null;

    const x = xForIndex(Math.max(startIndex, visibleStart)) - candleW * 0.5;
    const x2 = xForIndex(Math.min(endIndex, visibleEnd)) + candleW * 0.5;
    const y = yForPrice(gap.zone_high);
    const h = Math.max(2, yForPrice(gap.zone_low) - y);
    const isBull = gap.direction === "bullish";
    const color = isBull ? "#53b6ff" : "#ff9b4a";

    return (
      <g key={key}>
        {/* Striped FVG fill */}
        <defs>
          <pattern id={`fvg-${key}`} x="0" y="0" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="3" height="6" fill={color} fillOpacity={0.12} />
          </pattern>
        </defs>
        <rect x={x} y={y} width={x2 - x} height={h} fill={`url(#fvg-${key})`} rx={3} />
        <rect x={x} y={y} width={x2 - x} height={h} fill="none" stroke={color} strokeOpacity={0.35} strokeWidth={0.8} rx={3} />
        <text x={x + 5} y={y + 10} fill={color} fillOpacity={0.8} fontSize={8.5} fontFamily="Space Grotesk">
          {isBull ? "FVG ▲" : "FVG ▼"}
        </text>
        {gap.filled && (
          <line x1={x} y1={y + h / 2} x2={x2} y2={y + h / 2} stroke={color} strokeOpacity={0.5} strokeWidth={0.6} strokeDasharray="3 3" />
        )}
      </g>
    );
  }

  function renderLiquidityLine(cluster: LiquidityCluster, color: string, label: string, key: string) {
    if (cluster.end_index < visibleStart || cluster.start_index > visibleEnd) return null;
    const x1 = xForIndex(Math.max(cluster.start_index, visibleStart));
    const x2 = PAD.left + PLOT_W;
    const y = yForPrice(cluster.level);

    return (
      <g key={key}>
        <line x1={x1} y1={y} x2={x2} y2={y} stroke={color} strokeWidth={1} strokeDasharray="6 5" strokeOpacity={0.7} />
        <circle cx={x1} cy={y} r={3} fill={color} fillOpacity={0.8} />
        <text x={x2 - 4} y={y - 5} fill={color} fontSize={8.5} textAnchor="end" fontFamily="Space Grotesk">
          {label} {cluster.touches > 1 ? `×${cluster.touches}` : ""}
        </text>
      </g>
    );
  }

  function renderSweep(sweep: LiquiditySweep, key: string) {
    if (!inView(sweep.index)) return null;
    const x = xForIndex(sweep.index);
    const y = yForPrice(sweep.price);
    const isBull = sweep.direction === "bullish";
    const color = isBull ? "#45d0b0" : "#ff6b4a";
    const arrowY = isBull ? y + 14 : y - 14;
    const points = isBull
      ? `${x - 5},${arrowY} ${x + 5},${arrowY} ${x},${y}`
      : `${x - 5},${arrowY} ${x + 5},${arrowY} ${x},${y}`;

    return (
      <g key={key}>
        <polygon points={points} fill={color} fillOpacity={0.9} />
        <text
          x={x}
          y={isBull ? arrowY + 13 : arrowY - 5}
          fill={color}
          fontSize={8}
          textAnchor="middle"
          fontFamily="Space Grotesk"
          fontWeight="600"
        >
          SWEEP
        </text>
        <circle cx={x} cy={y} r={2.5} fill={color} fillOpacity={0.6} />
      </g>
    );
  }

  function renderStructureEvent(event: { index: number; price: number; type: string; direction: string }, key: string) {
    if (!inView(event.index)) return null;
    const x = xForIndex(event.index);
    const y = yForPrice(event.price);
    const isBOS = event.type === "BOS";
    const isBull = event.direction === "bullish";
    const color = isBOS ? (isBull ? "#45d0b0" : "#ff6b4a") : "#ff9b4a";

    return (
      <g key={key}>
        {/* Marker line */}
        <line
          x1={x}
          y1={isBull ? y - 22 : y + 22}
          x2={x}
          y2={y}
          stroke={color}
          strokeWidth={1}
          strokeOpacity={0.6}
          strokeDasharray="3 2"
        />
        {/* Badge */}
        <rect
          x={x - 14}
          y={isBull ? y - 34 : y + 22}
          width={28}
          height={13}
          rx={3}
          fill={color}
          fillOpacity={0.18}
          stroke={color}
          strokeOpacity={0.5}
          strokeWidth={0.7}
        />
        <text
          x={x}
          y={isBull ? y - 24 : y + 32}
          fill={color}
          fontSize={8}
          textAnchor="middle"
          fontFamily="Space Grotesk"
          fontWeight="700"
        >
          {event.type}
        </text>
      </g>
    );
  }

  // ── Setup level lines ─────────────────────────────────────────────────────────

  function renderSetupLines(s: TradeSetup) {
    if (s.direction === "WAIT") return null;
    const isBuy = s.direction === "BUY";
    const entryY = yForPrice(s.entry);
    const slY = yForPrice(s.stop_loss);
    const tpY = yForPrice(s.take_profit);
    const x1 = PAD.left;
    const x2 = W - PAD.right;

    return (
      <g>
        {/* TP line */}
        <line x1={x1} y1={tpY} x2={x2 - 4} y2={tpY} stroke="#45d0b0" strokeWidth={1} strokeDasharray="8 5" strokeOpacity={0.7} />
        <text x={x2 + 2} y={tpY + 4} fill="#45d0b0" fontSize={9.5} fontFamily="Space Grotesk" fontWeight="600">
          TP {fmt(s.take_profit)}
        </text>

        {/* Entry line */}
        <line x1={x1} y1={entryY} x2={x2 - 4} y2={entryY} stroke={isBuy ? "#45d0b0" : "#ff6b4a"} strokeWidth={1.5} strokeOpacity={0.9} />
        <rect x={x2 + 2} y={entryY - 9} width={60} height={14} rx={3} fill={isBuy ? "rgba(69,208,176,0.2)" : "rgba(255,107,74,0.2)"} />
        <text x={x2 + 6} y={entryY + 2} fill={isBuy ? "#45d0b0" : "#ff6b4a"} fontSize={9} fontFamily="Space Grotesk" fontWeight="700">
          {s.direction} {fmt(s.entry)}
        </text>

        {/* SL line */}
        <line x1={x1} y1={slY} x2={x2 - 4} y2={slY} stroke="#ff6b4a" strokeWidth={1} strokeDasharray="8 5" strokeOpacity={0.7} />
        <text x={x2 + 2} y={slY + 4} fill="#ff6b4a" fontSize={9.5} fontFamily="Space Grotesk" fontWeight="600">
          SL {fmt(s.stop_loss)}
        </text>
      </g>
    );
  }

  // ── Current price line ────────────────────────────────────────────────────────

  const lastClose = candles[candles.length - 1]?.close ?? 0;
  const lastPriceY = yForPrice(lastClose);
  const priceIsUp = candles.length > 1 && lastClose >= candles[candles.length - 2]?.close;

  // ── Hover tooltip ─────────────────────────────────────────────────────────────

  function renderTooltip() {
    if (!hover) return null;
    const c = candles[hover.idx];
    if (!c) return null;
    const isBull = c.close >= c.open;
    const color = isBull ? "#45d0b0" : "#ff6b4a";
    const tipW = 155;
    const tipH = 108;
    let tipX = hover.x + 14;
    let tipY = hover.y - tipH / 2;
    if (tipX + tipW > W - PAD.right) tipX = hover.x - tipW - 14;
    if (tipY < PAD.top) tipY = PAD.top;
    if (tipY + tipH > PAD.top + MAIN_H) tipY = PAD.top + MAIN_H - tipH;

    const rows = [
      ["O", fmt(c.open)],
      ["H", fmt(c.high)],
      ["L", fmt(c.low)],
      ["C", fmt(c.close)],
      ["V", (c.volume / 1000).toFixed(0) + "K"],
    ];

    return (
      <g>
        {/* Crosshair lines */}
        <line x1={hover.x} y1={PAD.top} x2={hover.x} y2={PAD.top + MAIN_H} stroke="rgba(255,255,255,0.2)" strokeWidth={0.8} strokeDasharray="4 4" />
        <line x1={PAD.left} y1={hover.y} x2={W - PAD.right} y2={hover.y} stroke="rgba(255,255,255,0.2)" strokeWidth={0.8} strokeDasharray="4 4" />

        {/* Price at crosshair */}
        {hover.y >= PAD.top && hover.y <= PAD.top + MAIN_H && (
          <>
            <rect x={W - PAD.right + 2} y={hover.y - 9} width={64} height={14} rx={2} fill="rgba(255,255,255,0.12)" />
            <text x={W - PAD.right + 6} y={hover.y + 2} fill="rgba(255,255,255,0.7)" fontSize={9.5} fontFamily="Space Grotesk">
              {fmt(minPrice + (1 - (hover.y - PAD.top) / MAIN_H) * priceRange)}
            </text>
          </>
        )}

        {/* Tooltip box */}
        <rect x={tipX} y={tipY} width={tipW} height={tipH} rx={8} fill="rgba(6,18,26,0.96)" stroke="rgba(255,255,255,0.12)" strokeWidth={0.8} />
        <rect x={tipX} y={tipY} width={4} height={tipH} rx={2} fill={color} fillOpacity={0.85} />

        <text x={tipX + 12} y={tipY + 16} fill="rgba(200,235,230,0.5)" fontSize={8.5} fontFamily="Space Grotesk">
          {formatTime(c.timestamp, timeframe)} {c.kill_zone ? "⚡ KZ" : ""}
        </text>

        {rows.map(([label, val], i) => (
          <g key={label}>
            <text x={tipX + 12} y={tipY + 32 + i * 16} fill="rgba(200,235,230,0.45)" fontSize={8.5} fontFamily="Space Grotesk">
              {label}
            </text>
            <text
              x={tipX + 26}
              y={tipY + 32 + i * 16}
              fill={label === "C" ? color : "rgba(225,240,236,0.88)"}
              fontSize={9}
              fontFamily="Space Grotesk"
              fontWeight={label === "C" ? "600" : "400"}
            >
              {val}
            </text>
          </g>
        ))}
      </g>
    );
  }

  // ── Candles ────────────────────────────────────────────────────────────────────

  function renderCandles() {
    return candles.map((c, localIdx) => {
      const index = visibleStart + localIdx;
      const x = xForIndex(index);
      const isBull = c.close >= c.open;
      const bodyTop = yForPrice(Math.max(c.open, c.close));
      const bodyBottom = yForPrice(Math.min(c.open, c.close));
      const wickTop = yForPrice(c.high);
      const wickBottom = yForPrice(c.low);
      const bodyH = Math.max(1.5, bodyBottom - bodyTop);
      const color = isBull ? "#5eead4" : "#f87171";
      const isHovered = hover?.idx === localIdx;

      // Volume bar
      const volBarH = (c.volume / maxVolume) * (VOL_H - 6);
      const volColor = isBull ? "rgba(69,208,176,0.5)" : "rgba(248,113,113,0.5)";

      return (
        <g key={c.timestamp}>
          {/* Kill zone background */}
          {c.kill_zone && (
            <rect
              x={x - candleW / 2}
              y={PAD.top}
              width={candleW}
              height={MAIN_H}
              fill="rgba(255,155,74,0.04)"
            />
          )}

          {/* Hover highlight */}
          {isHovered && (
            <rect
              x={x - candleW / 2}
              y={PAD.top}
              width={candleW}
              height={MAIN_H + PAD.volGap + VOL_H}
              fill="rgba(255,255,255,0.03)"
            />
          )}

          {/* Wick */}
          <line x1={x} y1={wickTop} x2={x} y2={wickBottom} stroke={color} strokeWidth={1} strokeOpacity={0.85} />

          {/* Body */}
          <rect
            x={x - candleW * 0.3}
            y={bodyTop}
            width={candleW * 0.6}
            height={bodyH}
            rx={1.5}
            fill={color}
            fillOpacity={isBull ? 0.88 : 0.82}
          />

          {/* Volume bar */}
          <rect
            x={x - candleW * 0.35}
            y={volTop + VOL_H - volBarH}
            width={candleW * 0.7}
            height={volBarH}
            rx={1}
            fill={volColor}
          />
        </g>
      );
    });
  }

  // ── Price grid ────────────────────────────────────────────────────────────────

  function renderGrid() {
    const lines = 7;
    return Array.from({ length: lines }).map((_, i) => {
      const y = PAD.top + (MAIN_H / (lines - 1)) * i;
      const price = maxPrice - (priceRange / (lines - 1)) * i;
      return (
        <g key={`grid-${i}`}>
          <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="rgba(255,255,255,0.05)" strokeWidth={0.8} />
          <text x={W - PAD.right + 5} y={y + 4} fill="rgba(195,231,226,0.45)" fontSize={9.5} fontFamily="Space Grotesk">
            {fmt(price)}
          </text>
        </g>
      );
    });
  }

  // ── Time axis ─────────────────────────────────────────────────────────────────

  function renderTimeAxis() {
    const step = Math.max(1, Math.floor(candles.length / 8));
    return candles
      .filter((_, i) => i % step === 0)
      .map((c, i) => {
        const x = xForIndex(visibleStart + i * step);
        const y = PAD.top + MAIN_H + PAD.volGap + VOL_H + 16;
        return (
          <text key={c.timestamp} x={x} y={y} fill="rgba(195,231,226,0.35)" fontSize={8.5} textAnchor="middle" fontFamily="Space Grotesk">
            {formatTime(c.timestamp, timeframe)}
          </text>
        );
      });
  }

  const sigColor = signalColor(setup.signal);

  return (
    <div className="space-y-3">
      {/* Metrics row */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <MetricCap label="Bias" value={analysis.market_bias} color={trendColor(analysis.structure.trend)} />
        <MetricCap label="Signal" value={setup.signal} color={sigColor} bold />
        <MetricCap label="Structure" value={analysis.structure.status} color="rgba(195,231,226,0.7)" />
        <MetricCap
          label="Session"
          value={`${analysis.sessions.active_session}${analysis.sessions.kill_zone ? " ⚡ KZ" : ""}`}
          color="rgba(255,155,74,0.9)"
        />
      </div>

      {/* Chart */}
      <div className="overflow-x-auto rounded-3xl border border-white/[0.07] bg-[#040e14]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="min-w-[820px] select-none"
          style={{ fontFamily: "Space Grotesk, sans-serif" }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          <defs>
            <linearGradient id="bg-grad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#040e14" />
              <stop offset="100%" stopColor="#040e14" />
            </linearGradient>
            <clipPath id="chart-clip">
              <rect x={PAD.left} y={PAD.top} width={PLOT_W} height={MAIN_H} />
            </clipPath>
            <clipPath id="vol-clip">
              <rect x={PAD.left} y={volTop} width={PLOT_W} height={VOL_H} />
            </clipPath>
          </defs>

          {/* Background */}
          <rect width={W} height={H} fill="#040e14" />

          {/* Price grid */}
          {renderGrid()}

          {/* S&D Zones (deepest layer) */}
          <g clipPath="url(#chart-clip)">
            {analysis.supply_demand_zones.slice(-5).map((z) =>
              renderZone(
                z,
                z.type === "demand" ? "#1a4a3a" : "#4a1a1a",
                z.type === "demand" ? "#45d0b0" : "#ff6b4a",
                0.22,
                z.index,
                visibleEnd,
                `sd-${z.index}-${z.type}`,
                z.type.toUpperCase(),
              ),
            )}

            {/* FVG Zones */}
            {analysis.fair_value_gaps.slice(-5).map((gap) =>
              renderFVGZone(gap, `fvg-${gap.index}-${gap.direction}`),
            )}

            {/* Order Blocks */}
            {analysis.order_blocks.slice(-5).map((ob) =>
              renderZone(
                ob,
                ob.direction === "bullish" ? "#1a3d35" : "#3d1a1a",
                ob.direction === "bullish" ? "#45d0b0" : "#ff6b4a",
                ob.mitigated ? 0.10 : 0.28,
                ob.index,
                visibleEnd,
                `ob-${ob.index}-${ob.direction}`,
                `${ob.direction === "bullish" ? "BULL" : "BEAR"} OB${ob.mitigated ? " ✓" : ""}`,
              ),
            )}

            {/* Setup lines */}
            {renderSetupLines(setup)}

            {/* Liquidity lines */}
            {analysis.liquidity.equal_highs.slice(-3).map((c) =>
              renderLiquidityLine(c, "#ff9b4a", "EQH", `eqh-${c.start_index}`),
            )}
            {analysis.liquidity.equal_lows.slice(-3).map((c) =>
              renderLiquidityLine(c, "#53b6ff", "EQL", `eql-${c.start_index}`),
            )}

            {/* Candles */}
            {renderCandles()}

            {/* BOS / CHOCH events */}
            {analysis.structure.events.slice(-8).map((ev) =>
              renderStructureEvent(ev, `struct-${ev.index}-${ev.type}`),
            )}

            {/* Liquidity sweeps */}
            {analysis.liquidity.sweeps.slice(-5).map((sw) =>
              renderSweep(sw, `sweep-${sw.index}-${sw.direction}`),
            )}
          </g>

          {/* Current price line */}
          <line
            x1={PAD.left}
            y1={lastPriceY}
            x2={W - PAD.right}
            y2={lastPriceY}
            stroke={priceIsUp ? "#5eead4" : "#f87171"}
            strokeWidth={0.8}
            strokeDasharray="3 5"
            strokeOpacity={0.6}
          />
          <rect x={W - PAD.right + 2} y={lastPriceY - 9} width={64} height={14} rx={3} fill={priceIsUp ? "rgba(94,234,212,0.18)" : "rgba(248,113,113,0.18)"} />
          <text x={W - PAD.right + 6} y={lastPriceY + 2} fill={priceIsUp ? "#5eead4" : "#f87171"} fontSize={9.5} fontFamily="Space Grotesk" fontWeight="600">
            {fmt(lastClose)}
          </text>

          {/* Volume label */}
          <text x={PAD.left + 4} y={volTop + 12} fill="rgba(195,231,226,0.25)" fontSize={8.5} fontFamily="Space Grotesk">
            VOLUME
          </text>
          <line x1={PAD.left} y1={volTop} x2={W - PAD.right} y2={volTop} stroke="rgba(255,255,255,0.06)" />

          {/* Time axis */}
          {renderTimeAxis()}

          {/* Hover tooltip */}
          {renderTooltip()}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        <LegendChip color="#45d0b0" label="Order Block (Bull)" fill="rgba(26,61,53,0.7)" />
        <LegendChip color="#ff6b4a" label="Order Block (Bear)" fill="rgba(61,26,26,0.7)" />
        <LegendChip color="#53b6ff" label="FVG / EQL" fill="rgba(26,40,61,0.5)" dashed />
        <LegendChip color="#ff9b4a" label="Liquidity / EQH" fill="rgba(61,42,20,0.5)" dashed />
        <LegendChip color="#45d0b0" label="BOS" pill label2="CHOCH" color2="#ff9b4a" />
        <LegendChip color="#ff9b4a" label="Kill Zone ⚡" fill="rgba(255,155,74,0.08)" />
      </div>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function MetricCap({
  label,
  value,
  color,
  bold = false,
}: {
  label: string;
  value: string;
  color: string;
  bold?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
      <p className="text-[9px] uppercase tracking-[0.38em] text-mist/35">{label}</p>
      <p className="mt-1.5 font-display text-sm leading-tight" style={{ color, fontWeight: bold ? 700 : 500 }}>
        {value}
      </p>
    </div>
  );
}

function LegendChip({
  color,
  label,
  fill,
  dashed,
  pill,
  label2,
  color2,
}: {
  color: string;
  label: string;
  fill?: string;
  dashed?: boolean;
  pill?: boolean;
  label2?: string;
  color2?: string;
}) {
  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] px-2.5 py-1 text-[10px]"
      style={{ background: fill ?? "rgba(255,255,255,0.03)" }}
    >
      {pill ? (
        <>
          <span className="rounded px-1.5 py-0.5 text-[9px] font-bold" style={{ background: color + "22", color }}>
            {label}
          </span>
          {label2 && (
            <span className="rounded px-1.5 py-0.5 text-[9px] font-bold" style={{ background: (color2 ?? color) + "22", color: color2 ?? color }}>
              {label2}
            </span>
          )}
        </>
      ) : (
        <>
          <span
            className="inline-block h-2 w-5 rounded-sm"
            style={{
              background: fill ?? color,
              border: `1px ${dashed ? "dashed" : "solid"} ${color}`,
            }}
          />
          <span style={{ color: "rgba(195,231,226,0.6)" }}>{label}</span>
        </>
      )}
    </div>
  );
}
