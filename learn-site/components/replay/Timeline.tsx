"use client";
import type { ReplayData, ReplayEventType } from "./replay-types";
import { EVENT_STYLES } from "./event-styles";

export interface TimelineProps {
  data: ReplayData;
  currentTs: number;
  onSeek: (ts: number) => void;
}

const TRACKS: ReplayEventType[] = ["text", "tool_call", "thinking", "usage", "stop"];

export default function Timeline({ data, currentTs, onSeek }: TimelineProps) {
  function pct(ts: number) {
    return (ts / data.duration_ms) * 100;
  }

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    onSeek(ratio * data.duration_ms);
  }

  return (
    <div className="space-y-1.5">
      {TRACKS.map((track) => {
        const events = data.events.filter((ev) =>
          track === "tool_call" ? ev.type === "tool_call" || ev.type === "tool_result" : ev.type === track
        );
        return (
          <div key={track} className="flex items-center gap-2 text-xs">
            <span
              className="w-20 shrink-0 font-mono"
              style={{ color: EVENT_STYLES[track].color }}
            >
              {EVENT_STYLES[track].label}
            </span>
            <div
              className="relative h-5 flex-1 cursor-pointer rounded bg-surface-2"
              onClick={handleClick}
            >
              {events.map((ev, i) => (
                <div
                  key={i}
                  className="absolute top-0.5 h-4 rounded"
                  style={{
                    left: `${pct(ev.ts)}%`,
                    width: "0.5rem",
                    background: `linear-gradient(135deg, ${EVENT_STYLES[ev.type].color}, ${EVENT_STYLES[ev.type].color}88)`,
                    boxShadow: `0 0 12px ${EVENT_STYLES[ev.type].color}66`,
                  }}
                  title={`${ev.type} @ ${(ev.ts / 1000).toFixed(2)}s`}
                />
              ))}
              <div
                className="absolute top-0 h-full w-px bg-fg-1"
                style={{ left: `${pct(currentTs)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
