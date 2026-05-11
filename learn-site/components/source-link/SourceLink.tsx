import path from "node:path";
import { readSourceLines } from "@/lib/source-reader";
import { getHighlighter } from "./highlight";

const REPO_ROOT = path.resolve(process.cwd(), "..");

export interface SourceLinkProps {
  file: string;
  lines: string;
  caption?: string;
}

export default async function SourceLink({ file, lines, caption }: SourceLinkProps) {
  const slice = await readSourceLines({ file, lines, repoRoot: REPO_ROOT });
  const highlighter = await getHighlighter();
  const html = highlighter.codeToHtml(slice.code, {
    lang: slice.lang,
    theme: "github-dark-default",
    transformers: [
      {
        line(node, line) {
          node.properties["data-line"] = String(slice.startLine + line - 1);
        },
      },
    ],
  });

  return (
    <figure className="my-6 overflow-hidden rounded-2xl border border-surface-border bg-surface-1">
      <figcaption className="flex items-center justify-between border-b border-surface-border bg-surface-2 px-4 py-2 text-xs font-mono">
        <span className="text-fg-2">
          <code>{file}</code>
          <span className="ml-2 rounded bg-surface-3 px-2 py-0.5 text-fg-3">
            L{slice.startLine}–{slice.endLine}
          </span>
        </span>
        {caption ? <span className="text-fg-3 italic">{caption}</span> : null}
      </figcaption>
      <div
        role="region"
        aria-label={`source ${file}:${slice.startLine}-${slice.endLine}`}
        className="overflow-x-auto p-4 text-sm"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </figure>
  );
}
