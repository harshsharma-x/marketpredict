import type { ScannerItem } from "../types/contracts";

interface LiveTickerBarProps {
  items: ScannerItem[];
}

function TickerItem({ item }: { item: ScannerItem }) {
  const isPos = item.pct_change >= 0;
  const color = isPos ? "#45d0b0" : "#ff6b4a";
  const isStrong = item.signal.includes("STRONG");

  return (
    <span className="inline-flex items-center gap-2 px-5" style={{ borderRight: "1px solid rgba(255,255,255,0.06)" }}>
      <span className="font-display text-xs font-bold text-white">{item.symbol}</span>
      <span className="font-mono text-xs" style={{ color }}>
        ${item.price.toFixed(2)}
      </span>
      <span className="font-mono text-[10px] font-semibold" style={{ color }}>
        {isPos ? "+" : ""}{item.pct_change.toFixed(2)}%
      </span>
      {isStrong && (
        <span
          className="rounded px-1.5 py-0.5 text-[8px] font-bold"
          style={{
            background: item.signal.includes("BUY") ? "rgba(69,208,176,0.2)" : "rgba(255,107,74,0.2)",
            color: item.signal.includes("BUY") ? "#45d0b0" : "#ff6b4a",
            border: `1px solid ${item.signal.includes("BUY") ? "rgba(69,208,176,0.3)" : "rgba(255,107,74,0.3)"}`,
          }}
        >
          {item.signal.includes("BUY") ? "▲ STRONG" : "▼ STRONG"}
        </span>
      )}
    </span>
  );
}

export function LiveTickerBar({ items }: LiveTickerBarProps) {
  if (items.length === 0) return null;

  // Duplicate for seamless loop
  const doubled = [...items, ...items];

  return (
    <div className="relative overflow-hidden border-b border-white/[0.06] bg-[#111620]">
      <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-12 bg-gradient-to-r from-[#111620] to-transparent" />
      <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-12 bg-gradient-to-l from-[#111620] to-transparent" />

      <div className="flex items-center gap-0 py-2">
        <div className="ticker-track whitespace-nowrap">
          {doubled.map((item, i) => (
            <TickerItem key={`${item.symbol}-${i}`} item={item} />
          ))}
        </div>
      </div>
    </div>
  );
}
