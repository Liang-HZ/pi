"use client";
import { AnimatePresence, motion } from "framer-motion";
import type { ReplayEvent } from "./replay-types";
import { EVENT_STYLES } from "./event-styles";

export interface MainStageProps {
  currentEvent: ReplayEvent | null;
  currentTs: number;
}

function formatPayload(event: ReplayEvent): string {
  if (event.type === "text" || event.type === "thinking") return event.payload.delta;
  return JSON.stringify(event.payload, null, 2);
}

export default function MainStage({ currentEvent, currentTs }: MainStageProps) {
  return (
    <div className="relative min-h-[280px] overflow-hidden rounded-2xl border border-surface-border bg-surface-1 p-8">
      <AnimatePresence mode="wait">
        {currentEvent ? (
          <motion.div
            key={`${currentEvent.ts}-${currentEvent.type}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.25 }}
            className="space-y-3"
          >
            <div className="flex items-center gap-3">
              <span
                className="rounded-full px-3 py-1 text-xs font-mono font-semibold"
                style={{
                  backgroundColor: EVENT_STYLES[currentEvent.type].bg,
                  color: EVENT_STYLES[currentEvent.type].color,
                }}
              >
                {EVENT_STYLES[currentEvent.type].label}
              </span>
              <span className="font-mono text-xs text-fg-3">
                · {(currentEvent.ts / 1000).toFixed(2)}s
              </span>
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-base text-fg-1">
              {formatPayload(currentEvent)}
            </pre>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-fg-3">
            (no event yet — press play)
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute right-4 top-4 font-mono text-xs text-fg-3">
        {(currentTs / 1000).toFixed(1)}s
      </div>
    </div>
  );
}
