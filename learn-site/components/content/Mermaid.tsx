"use client";
import { useEffect, useRef, useState } from "react";

export interface MermaidProps {
  chart: string;
  caption?: string;
}

let idCounter = 0;

export default function Mermaid({ chart, caption }: MermaidProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>("");
  const [id] = useState(() => `mermaid-${++idCounter}`);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mermaid = (await import("mermaid")).default;
      mermaid.initialize({
        startOnLoad: false,
        theme: "dark",
        themeVariables: {
          background: "#0a0a0f",
          primaryColor: "#1a1a25",
          primaryBorderColor: "#6366f1",
          primaryTextColor: "#f5f5fa",
          lineColor: "#7a7a8c",
          secondaryColor: "#252535",
          tertiaryColor: "#11111a",
          fontFamily: "var(--font-mono)",
        },
        securityLevel: "loose",
      });
      try {
        const { svg: rendered } = await mermaid.render(id, chart);
        if (!cancelled) setSvg(rendered);
      } catch (e) {
        if (!cancelled) setSvg(`<pre class="text-red-400">Mermaid render error: ${(e as Error).message}</pre>`);
      }
    })();
    return () => { cancelled = true; };
  }, [chart, id]);

  return (
    <figure className="my-8 overflow-x-auto rounded-2xl border border-surface-border bg-surface-1 p-6">
      <div
        ref={ref}
        role="img"
        aria-label={caption ?? "diagram"}
        className="flex justify-center"
        dangerouslySetInnerHTML={{ __html: svg || '<div class="text-fg-3 text-sm">Loading diagram…</div>' }}
      />
      {caption ? <figcaption className="mt-4 text-center text-xs text-fg-3">{caption}</figcaption> : null}
    </figure>
  );
}
