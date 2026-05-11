"use client";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";

export interface QuizOption {
  label: string;
  correct?: boolean;
  explanation?: string;
}

export interface QuizProps {
  question: string;
  options: QuizOption[];
}

export default function Quiz({ question, options }: QuizProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [shake, setShake] = useState(false);

  const result = selected !== null ? options[selected] : null;

  function pick(i: number) {
    setSelected(i);
    if (!options[i].correct) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  }

  return (
    <motion.div
      animate={shake ? { x: [-6, 6, -4, 4, 0] } : {}}
      transition={{ duration: 0.4 }}
      className={`my-8 rounded-2xl border bg-surface-1 p-6 transition-colors ${
        result?.correct
          ? "border-event-stop/50 shadow-[0_0_24px_-8px_rgba(16,185,129,0.4)]"
          : result
            ? "border-red-500/50 shadow-[0_0_24px_-8px_rgba(239,68,68,0.4)]"
            : "border-surface-border"
      }`}
    >
      <div className="mb-3 flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-brand-400">
        <span>⚡ Quick Check</span>
      </div>
      <h4 className="mb-4 text-lg font-semibold text-fg-1">{question}</h4>
      <div className="space-y-2">
        {options.map((opt, i) => {
          const isSelected = selected === i;
          const showResult = isSelected && result;
          const showWrongExplanation = isSelected && result && !result.correct && !!result.explanation;
          return (
            <button
              key={i}
              onClick={() => pick(i)}
              disabled={selected !== null && result?.correct}
              aria-pressed={isSelected}
              aria-describedby={showWrongExplanation ? "quiz-explanation" : undefined}
              className={`block w-full rounded-lg border px-4 py-2 text-left text-sm transition-colors ${
                showResult && opt.correct
                  ? "border-event-stop bg-event-stop/10 text-fg-1"
                  : showResult
                    ? "border-red-500 bg-red-500/10 text-fg-1"
                    : "border-surface-border bg-surface-0 text-fg-2 hover:bg-surface-2"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      <AnimatePresence>
        {result?.explanation && (
          <motion.p
            id="quiz-explanation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4 rounded-lg bg-surface-0 px-4 py-3 text-sm text-fg-2"
          >
            {result.correct ? "✓ " : "✗ "}{result.explanation}
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
