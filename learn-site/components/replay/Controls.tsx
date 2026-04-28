"use client";
import type { ReplayEngine } from "./replay-engine";
import { useEffect, useState } from "react";

export interface ControlsProps {
  engine: ReplayEngine;
  showAnnotations: boolean;
  onToggleAnnotations: () => void;
  onFullscreen: () => void;
}

const SPEEDS = [0.5, 1, 2, 4];

export default function Controls({ engine, showAnnotations, onToggleAnnotations, onFullscreen }: ControlsProps) {
  const [state, setState] = useState(engine.getState());

  useEffect(() => {
    return engine.subscribe(setState);
  }, [engine]);

  const dur = engine.data.duration_ms;

  function onScrub(e: React.ChangeEvent<HTMLInputElement>) {
    engine.seek(parseFloat(e.target.value));
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={dur}
          step={1}
          value={state.currentTs}
          onChange={onScrub}
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-surface-2 accent-brand-500"
        />
        <span className="font-mono text-xs text-fg-3 tabular-nums">
          {(state.currentTs / 1000).toFixed(1)}s / {(dur / 1000).toFixed(0)}s
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => engine.stepBackward()}
          className="rounded-lg border border-surface-border bg-surface-1 px-3 py-1.5 text-sm hover:bg-surface-2"
          aria-label="Previous event"
        >
          ⏮
        </button>
        <button
          onClick={() => engine.toggle()}
          className="rounded-lg border border-surface-border bg-brand-500 px-3 py-1.5 text-sm text-white hover:bg-brand-600"
          aria-label={state.playing ? "Pause" : "Play"}
        >
          {state.playing ? "⏸" : "▶"}
        </button>
        <button
          onClick={() => engine.stepForward()}
          className="rounded-lg border border-surface-border bg-surface-1 px-3 py-1.5 text-sm hover:bg-surface-2"
          aria-label="Next event"
        >
          ⏭
        </button>
        <select
          value={state.speed}
          onChange={(e) => engine.setSpeed(parseFloat(e.target.value))}
          className="rounded-lg border border-surface-border bg-surface-1 px-2 py-1.5 text-sm hover:bg-surface-2"
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
        <button
          onClick={onToggleAnnotations}
          className={`rounded-lg border border-surface-border px-3 py-1.5 text-sm hover:bg-surface-2 ${
            showAnnotations ? "bg-surface-2" : "bg-surface-1"
          }`}
        >
          ⊕ 注释
        </button>
        <button
          onClick={onFullscreen}
          className="ml-auto rounded-lg border border-surface-border bg-surface-1 px-3 py-1.5 text-sm hover:bg-surface-2"
          aria-label="Fullscreen"
        >
          ⤢
        </button>
      </div>
    </div>
  );
}
