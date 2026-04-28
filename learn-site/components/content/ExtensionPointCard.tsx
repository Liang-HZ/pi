import Link from "next/link";
import SourceLink from "../source-link/SourceLink";

export interface ExtensionPointCardProps {
  name: string;
  api: string;
  oneLine: string;
  sourceFile: string;
  sourceLines: string;
  exerciseHref?: string;
  example: string;
}

export default function ExtensionPointCard({ name, api, oneLine, sourceFile, sourceLines, exerciseHref, example }: ExtensionPointCardProps) {
  return (
    <section className="my-10 rounded-3xl border border-surface-border bg-surface-1 p-7">
      <div className="mb-2 flex flex-wrap items-baseline gap-3">
        <h3 className="text-2xl font-bold font-display">{name}</h3>
        <code className="rounded bg-surface-2 px-2 py-0.5 text-sm font-mono text-brand-400">{api}</code>
      </div>
      <p className="mb-4 text-fg-2">{oneLine}</p>
      <div className="mb-4 rounded-lg border border-surface-border bg-surface-0 p-4">
        <div className="mb-2 text-xs font-mono uppercase tracking-wider text-fg-3">Minimal example</div>
        <pre className="overflow-x-auto text-xs font-mono text-fg-1"><code>{example}</code></pre>
      </div>
      <SourceLink file={sourceFile} lines={sourceLines} caption="pi-mono reference impl" />
      {exerciseHref ? (
        <div className="mt-4">
          <Link href={exerciseHref} className="text-sm font-semibold text-brand-400 hover:text-brand-300 hover:underline">
            → 实操：{name} →
          </Link>
        </div>
      ) : null}
    </section>
  );
}
