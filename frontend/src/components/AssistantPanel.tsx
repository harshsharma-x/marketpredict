import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { AssistantResponse, MarketFilters } from "../types/contracts";

interface AssistantPanelProps {
  filters: MarketFilters;
  response: AssistantResponse | null;
  asking: boolean;
  onAsk: (question: string) => Promise<void>;
}

const QUICK_QUESTIONS = [
  "Should I buy or sell right now?",
  "Is this a good time to enter?",
  "What is the risk on this trade?",
  "Where should I set my stop loss?",
  "What's the overall market trend?",
];

export function AssistantPanel({ response, asking, onAsk }: AssistantPanelProps) {
  const [question, setQuestion] = useState("");

  return (
    <div className="space-y-3">
      {/* Quick question chips */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setQuestion(q)}
            className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-white/55 transition hover:bg-white/[0.08] hover:text-white/80"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input */}
      <textarea
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        className="h-20 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-white/15 focus:bg-white/[0.06]"
        placeholder="Ask anything about this asset..."
      />

      {/* Submit */}
      <button
        type="button"
        onClick={() => onAsk(question)}
        disabled={asking || !question.trim()}
        className="w-full rounded-xl bg-white/[0.08] border border-white/10 py-2.5 text-sm font-semibold text-white transition hover:bg-white/[0.14] disabled:opacity-40"
      >
        {asking ? (
          <span className="flex items-center justify-center gap-2">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Thinking...
          </span>
        ) : (
          "Ask AI"
        )}
      </button>

      {/* Response */}
      <AnimatePresence mode="wait">
        {response && (
          <motion.div
            key={response.question}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4"
          >
            <div className="flex items-start gap-3 mb-3">
              <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-white/[0.08] text-xs text-white font-bold">
                AI
              </div>
              <p className="font-semibold text-white text-sm leading-snug">{response.verdict}</p>
            </div>

            {response.reasoning.length > 0 && (
              <div className="space-y-1.5 mb-3">
                {response.reasoning.map((item, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-white/60">
                    <span className="mt-1.5 h-1 w-1 flex-shrink-0 rounded-full bg-white/30" />
                    {item}
                  </div>
                ))}
              </div>
            )}

            {response.next_action && (
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2">
                <p className="text-[10px] text-white/40 mb-0.5 uppercase tracking-wider">What to do</p>
                <p className="text-xs text-white/80">{response.next_action}</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
