import { describe, it, expect } from "vitest";
import { readSourceLines } from "./source-reader";
import path from "node:path";

const REPO_ROOT = path.resolve(__dirname, "..", "..");

describe("readSourceLines", () => {
  it("reads a single line", async () => {
    const result = await readSourceLines({
      file: "packages/ai/package.json",
      lines: "1-1",
      repoRoot: REPO_ROOT,
    });
    expect(result.code).toBe("{");
    expect(result.startLine).toBe(1);
    expect(result.endLine).toBe(1);
    expect(result.lang).toBe("json");
  });

  it("reads a line range", async () => {
    const result = await readSourceLines({
      file: "packages/ai/package.json",
      lines: "1-3",
      repoRoot: REPO_ROOT,
    });
    expect(result.code.split("\n")).toHaveLength(3);
  });

  it("infers language from extension", async () => {
    const ts = await readSourceLines({
      file: "packages/ai/package.json",
      lines: "1-1",
      repoRoot: REPO_ROOT,
    });
    expect(ts.lang).toBe("json");
  });

  it("throws on missing file", async () => {
    await expect(
      readSourceLines({
        file: "packages/ai/does-not-exist.ts",
        lines: "1-1",
        repoRoot: REPO_ROOT,
      })
    ).rejects.toThrow(/not found/i);
  });

  it("throws on out-of-range lines", async () => {
    await expect(
      readSourceLines({
        file: "packages/ai/package.json",
        lines: "9999-99999",
        repoRoot: REPO_ROOT,
      })
    ).rejects.toThrow(/out of range/i);
  });

  it("rejects path traversal", async () => {
    await expect(
      readSourceLines({
        file: "../../etc/passwd",
        lines: "1-1",
        repoRoot: REPO_ROOT,
      })
    ).rejects.toThrow(/outside repo/i);
  });
});
