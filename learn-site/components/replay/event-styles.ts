import type { ReplayEventType } from "./replay-types";

export interface EventStyle {
  label: string;
  color: string;
  bg: string;
}

export const EVENT_STYLES: Record<ReplayEventType, EventStyle> = {
  text:        { label: "text",        color: "#3b82f6", bg: "rgba(59,130,246,0.12)" },
  tool_call:   { label: "tool_call",   color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  tool_result: { label: "tool_result", color: "#f59e0b", bg: "rgba(245,158,11,0.08)" },
  thinking:    { label: "thinking",    color: "#a855f7", bg: "rgba(168,85,247,0.12)" },
  usage:       { label: "usage",       color: "#6b7280", bg: "rgba(107,114,128,0.12)" },
  stop:        { label: "stop",        color: "#10b981", bg: "rgba(16,185,129,0.12)" },
};
