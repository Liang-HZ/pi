import type { ReplayData, ReplayEvent } from "./replay-types";

export interface ReplayState {
  currentTs: number;
  playing: boolean;
  speed: number;
  visibleEvents: ReplayEvent[];
  currentEvent: ReplayEvent | null;
}

export interface ReplayEngine {
  getState(): ReplayState;
  subscribe(fn: (s: ReplayState) => void): () => void;
  play(): void;
  pause(): void;
  toggle(): void;
  seek(ts: number): void;
  stepForward(): void;
  stepBackward(): void;
  setSpeed(speed: number): void;
  tick(dtMs: number): void;
  reset(): void;
  data: ReplayData;
}

export function createReplayEngine(data: ReplayData): ReplayEngine {
  let currentTs = 0;
  let playing = false;
  let speed = 1;
  const subs = new Set<(s: ReplayState) => void>();

  function computeState(): ReplayState {
    const visibleEvents = data.events.filter((e) => e.ts <= currentTs);
    const currentEvent = visibleEvents.length > 0 ? visibleEvents[visibleEvents.length - 1] : null;
    return { currentTs, playing, speed, visibleEvents, currentEvent };
  }

  function notify() {
    const s = computeState();
    subs.forEach((fn) => fn(s));
  }

  function clamp(v: number) {
    return Math.max(0, Math.min(data.duration_ms, v));
  }

  return {
    data,
    getState: computeState,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    play() {
      playing = true;
      notify();
    },
    pause() {
      playing = false;
      notify();
    },
    toggle() {
      playing = !playing;
      notify();
    },
    seek(ts) {
      currentTs = clamp(ts);
      notify();
    },
    stepForward() {
      const next = data.events.find((e) => e.ts > currentTs);
      currentTs = next ? next.ts : data.duration_ms;
      notify();
    },
    stepBackward() {
      const prev = [...data.events].reverse().find((e) => e.ts < currentTs);
      currentTs = prev ? prev.ts : 0;
      notify();
    },
    setSpeed(s) {
      speed = s;
      notify();
    },
    tick(dtMs) {
      if (!playing) return;
      currentTs = clamp(currentTs + dtMs * speed);
      if (currentTs >= data.duration_ms) {
        currentTs = data.duration_ms;
        playing = false;
      }
      notify();
    },
    reset() {
      currentTs = 0;
      playing = false;
      speed = 1;
      notify();
    },
  };
}
