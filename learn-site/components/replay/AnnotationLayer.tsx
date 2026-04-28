"use client";
import { AnimatePresence, motion } from "framer-motion";
import type { ReplayAnnotation } from "./replay-types";

export interface AnnotationLayerProps {
  annotations: ReplayAnnotation[];
  currentTs: number;
  visible: boolean;
}

const VISIBILITY_WINDOW_MS = 3500;

export default function AnnotationLayer({ annotations, currentTs, visible }: AnnotationLayerProps) {
  if (!visible) return null;
  const active = annotations.filter((a) => currentTs >= a.ts && currentTs - a.ts < VISIBILITY_WINDOW_MS);

  return (
    <div className="pointer-events-none absolute inset-x-4 bottom-4 flex flex-col gap-2">
      <AnimatePresence>
        {active.map((a, i) => (
          <motion.div
            key={`${a.ts}-${i}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-2 text-sm text-fg-1 backdrop-blur-md"
          >
            💡 {a.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
