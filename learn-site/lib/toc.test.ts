import { describe, it, expect } from "vitest";
import { extractToc, slugify } from "./toc";

describe("slugify", () => {
  it("lowercases and dashes", () => {
    expect(slugify("Hello World")).toBe("hello-world");
  });
  it("handles Chinese", () => {
    expect(slugify("一次完整 turn")).toMatch(/turn/);
  });
  it("strips punctuation", () => {
    expect(slugify("API: stream() vs streamSimple()")).toBe("api-stream-vs-streamsimple");
  });
});

describe("extractToc", () => {
  it("extracts h2 and h3 from markdown", () => {
    const md = `# title\n\n## A\n\ntext\n\n### B\n\n## C\n`;
    const items = extractToc(md);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ text: "A", level: 2, id: "a" });
    expect(items[1]).toMatchObject({ text: "B", level: 3, id: "b" });
    expect(items[2]).toMatchObject({ text: "C", level: 2, id: "c" });
  });

  it("ignores h1", () => {
    expect(extractToc(`# only h1`)).toEqual([]);
  });

  it("handles fenced code blocks (no false hits)", () => {
    const md = "## Real\n\n```ts\n## not heading\n```\n\n## Real 2\n";
    const items = extractToc(md);
    expect(items.map(i => i.text)).toEqual(["Real", "Real 2"]);
  });
});
