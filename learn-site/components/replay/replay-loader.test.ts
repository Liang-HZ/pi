import { describe, it, expect } from "vitest";
import { loadReplay, validateReplay } from "./replay-loader";
import path from "node:path";

const FIXTURE = path.resolve(__dirname, "..", "..", "replays", "test-fixture.replay.json");

describe("replay-loader", () => {
  it("loads a valid replay", async () => {
    const data = await loadReplay(FIXTURE);
    expect(data.name).toBe("test");
    expect(data.events).toHaveLength(3);
    expect(data.annotations).toHaveLength(1);
  });

  it("rejects invalid event type", () => {
    const bad = {
      name: "x",
      duration_ms: 100,
      events: [{ ts: 0, type: "wrong", payload: {} }],
      annotations: [],
    };
    expect(() => validateReplay(bad)).toThrow();
  });

  it("rejects negative ts", () => {
    const bad = {
      name: "x",
      duration_ms: 100,
      events: [{ ts: -1, type: "text", payload: { delta: "" } }],
    };
    expect(() => validateReplay(bad)).toThrow();
  });

  it("defaults annotations to empty array", () => {
    const data = validateReplay({
      name: "x",
      duration_ms: 100,
      events: [],
    });
    expect(data.annotations).toEqual([]);
  });
});
