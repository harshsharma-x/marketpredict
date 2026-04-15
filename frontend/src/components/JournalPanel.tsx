import { useState } from "react";

import type { AnalysisResponse, JournalEntry } from "../types/contracts";

interface JournalPanelProps {
  analysis: AnalysisResponse;
  entries: JournalEntry[];
  onSave: (thesis: string) => Promise<void>;
  saving: boolean;
}

export function JournalPanel({ analysis, entries, onSave, saving }: JournalPanelProps) {
  const [thesis, setThesis] = useState(
    `Institutional ${analysis.trade_setup.signal.toLowerCase()} driven by ${analysis.trade_setup.rationale
      .slice(0, 2)
      .join(" + ")}.`,
  );

  return (
    <div className="grid gap-5 xl:grid-cols-[0.95fr,1.05fr]">
      <div className="rounded-[24px] border border-white/10 bg-white/5 p-5">
        <p className="text-[11px] uppercase tracking-[0.35em] text-mist/45">Trade Journal</p>
        <textarea
          value={thesis}
          onChange={(event) => setThesis(event.target.value)}
          className="mt-4 h-40 w-full rounded-[22px] border border-white/10 bg-black/20 px-4 py-4 text-sm text-white outline-none ring-0 placeholder:text-mist/35"
          placeholder="Document the SMC thesis..."
        />
        <button
          type="button"
          onClick={() => onSave(thesis)}
          disabled={saving}
          className="mt-4 w-full rounded-[22px] border border-white/10 bg-[linear-gradient(135deg,rgba(255,155,74,0.24),rgba(83,182,255,0.18))] px-4 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] disabled:opacity-60"
        >
          {saving ? "Saving Trade..." : "Save Current Setup"}
        </button>
      </div>

      <div className="rounded-[24px] border border-white/10 bg-white/5 p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-lg text-white">Recent Notes</p>
          <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-mist/45">
            {entries.length} entries
          </span>
        </div>
        <div className="mt-4 space-y-3">
          {entries.map((entry) => (
            <div key={entry.id} className="rounded-[18px] border border-white/10 bg-black/20 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">
                    {entry.symbol} · {entry.direction}
                  </p>
                  <p className="mt-1 text-xs text-mist/45">{new Date(entry.created_at).toLocaleString()}</p>
                </div>
                <span className="rounded-full border border-white/10 px-3 py-1 text-xs capitalize text-copper">
                  {entry.outcome}
                </span>
              </div>
              <p className="mt-3 text-sm text-mist/70">{entry.thesis}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

