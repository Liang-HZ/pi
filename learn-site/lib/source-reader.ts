import fs from "node:fs/promises";
import path from "node:path";

export interface ReadSourceOptions {
  file: string;
  lines: string;
  repoRoot: string;
}

export interface SourceSlice {
  code: string;
  startLine: number;
  endLine: number;
  lang: string;
  totalLines: number;
}

const EXT_TO_LANG: Record<string, string> = {
  ".ts": "typescript",
  ".tsx": "tsx",
  ".js": "javascript",
  ".jsx": "jsx",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".json": "json",
  ".md": "markdown",
  ".mdx": "mdx",
  ".css": "css",
  ".html": "html",
  ".sh": "bash",
  ".yml": "yaml",
  ".yaml": "yaml",
};

function parseLineRange(lines: string): { start: number; end: number } {
  const match = lines.match(/^(\d+)-(\d+)$/);
  if (!match) throw new Error(`Invalid line range: ${lines} (expected "N-M")`);
  const start = parseInt(match[1], 10);
  const end = parseInt(match[2], 10);
  if (start < 1 || end < start) throw new Error(`Invalid line range: ${lines}`);
  return { start, end };
}

export async function readSourceLines(opts: ReadSourceOptions): Promise<SourceSlice> {
  const { file, lines, repoRoot } = opts;
  const abs = path.resolve(repoRoot, file);
  const rel = path.relative(repoRoot, abs);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Path is outside repo: ${file}`);
  }

  let content: string;
  try {
    content = await fs.readFile(abs, "utf8");
  } catch (e) {
    throw new Error(`Source file not found: ${file}`);
  }

  const allLines = content.split("\n");
  const { start, end } = parseLineRange(lines);
  if (end > allLines.length) {
    throw new Error(`Lines ${lines} out of range (file has ${allLines.length} lines)`);
  }

  const code = allLines.slice(start - 1, end).join("\n");
  const ext = path.extname(file);
  const lang = EXT_TO_LANG[ext] ?? "text";

  return { code, startLine: start, endLine: end, lang, totalLines: allLines.length };
}
