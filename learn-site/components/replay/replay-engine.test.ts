import { describe, it, expect, vi } from "vitest";
import { createReplayEngine } from "./replay-engine";
import type { ReplayData } from "./replay-types";

const data: ReplayData = {
  name: "x",
  duration_ms: 5000,
  events: [
    { ts: 0, type: "text", payload: { delta: "Hello" } },
    { ts: 1000, type: "tool_call", payload: { id: "t1", name: "read", args: {} } },
    { ts: 3000, type: "tool_result", payload: { id: "t1", result: "ok" } },
  ],
  annotations: [],
};

describe("createReplayEngine", () => {
  it("starts in paused state at ts 0", () => {
    const e = createReplayEngine(data);
    expect(e.getState().playing).toBe(false);
    expect(e.getState().currentTs).toBe(0);
    expect(e.getState().visibleEvents).toHaveLength(1);
  });

  it("seek updates currentTs and visible events", () => {
    const e = createReplayEngine(data);
    e.seek(2000);
    expect(e.getState().currentTs).toBe(2000);
    expect(e.getState().visibleEvents).toHaveLength(2);
  });

  it("stepForward advances to next event ts", () => {
    const e = createReplayEngine(data);
    e.stepForward();
    expect(e.getState().currentTs).toBe(1000);
    e.stepForward();
    expect(e.getState().currentTs).toBe(3000);
    e.stepForward();
    expect(e.getState().currentTs).toBe(5000);
  });

  it("stepBackward goes to previous event", () => {
    const e = createReplayEngine(data);
    e.seek(3000);
    e.stepBackward();
    expect(e.getState().currentTs).toBe(1000);
  });

  it("setSpeed multiplier affects tick advancement", () => {
    const e = createReplayEngine(data);
    e.setSpeed(2);
    e.play();
    e.tick(500);
    expect(e.getState().currentTs).toBe(1000);
  });

  it("tick is a no-op when paused", () => {
    const e = createReplayEngine(data);
    e.tick(500);
    expect(e.getState().currentTs).toBe(0);
  });

  it("play/pause toggle", () => {
    const e = createReplayEngine(data);
    e.play();
    expect(e.getState().playing).toBe(true);
    e.pause();
    expect(e.getState().playing).toBe(false);
  });

  it("auto-pauses at duration_ms", () => {
    const e = createReplayEngine(data);
    e.play();
    e.tick(10000);
    const s = e.getState();
    expect(s.playing).toBe(false);
    expect(s.currentTs).toBe(5000);
  });

  it("subscribers fire on state change", () => {
    const e = createReplayEngine(data);
    const fn = vi.fn();
    const unsub = e.subscribe(fn);
    e.seek(1000);
    expect(fn).toHaveBeenCalled();
    unsub();
  });
});
