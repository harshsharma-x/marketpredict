import { motion } from "framer-motion";
import type { PropsWithChildren, ReactNode } from "react";

interface SectionCardProps extends PropsWithChildren {
  title: string;
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
  accent?: string;
  glow?: boolean;
}

export function SectionCard({
  title,
  eyebrow,
  actions,
  className = "",
  accent,
  children,
}: SectionCardProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className={`bg-[#161b22] rounded-2xl border border-white/[0.08] p-5 shadow-panel ${className}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-2.5">
          {accent && (
            <span
              className="mt-0.5 h-3.5 w-0.5 flex-shrink-0 rounded-full opacity-70"
              style={{ background: accent }}
            />
          )}
          <div>
            {eyebrow && (
              <p className="eyebrow">{eyebrow}</p>
            )}
            <h2 className="mt-0.5 font-display text-base font-semibold text-white">{title}</h2>
          </div>
        </div>
        {actions && <div className="flex-shrink-0">{actions}</div>}
      </div>

      {/* Content */}
      <div>{children}</div>
    </motion.section>
  );
}
