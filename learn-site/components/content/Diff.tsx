"use client";
import { useState } from "react";

export interface DiffProps {
  before?: string;
  after: string;
  filename?: string;
  lang?: string;
}

export default function Diff({ before, after, filename, lang = "ts" }: DiffProps) {
  const [view, setView] = useState<"after" | "split">(before ? "split" : "after");
  return (
    <figure className="my-6 overflow-hidden rounded-2xl border border-surface-border bg-surface-1">
      <figcaption className="flex items-center justify-between border-b border-surface-border bg-surface-2 px-4 py-2 text-xs font-mono">
        <span className="text-fg-2">
          {filename ?? "diff"}
          <span className="ml-2 rounded bg-surface-3 px-2 py-0.5 text-fg-3">{lang}</span>
        </span>
        {before ? (
          <div className="flex gap-1">
            <button
              onClick={() => setView("split")}
              className={`rounded px-2 py-0.5 ${view === "split" ? "bg-brand-500 text-white" : "text-fg-3 hover:bg-surface-3"}`}
            >
              split
            </button>
            <button
              onClick={() => setView("after")}
              className={`rounded px-2 py-0.5 ${view === "after" ? "bg-brand-500 text-white" : "text-fg-3 hover:bg-surface-3"}`}
            >
              after only
            </button>
          </div>
        ) : null}
      </figcaption>
      {view === "split" && before ? (
        <div className="grid grid-cols-2 divide-x divide-surface-border">
          <pre className="overflow-x-auto p-4 text-xs font-mono text-fg-2"><code className="text-red-300">{before}</code></pre>
          <pre className="overflow-x-auto p-4 text-xs font-mono text-fg-2"><code className="text-green-300">{after}</code></pre>
        </div>
      ) : (
        <pre className="overflow-x-auto p-4 text-xs font-mono text-fg-1"><code>{after}</code></pre>
      )}
    </figure>
  );
}
