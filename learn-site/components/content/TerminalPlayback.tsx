export interface TerminalPlaybackProps {
  command: string;
  output: string;
  exitCode?: number;
}

export default function TerminalPlayback({ command, output, exitCode = 0 }: TerminalPlaybackProps) {
  return (
    <figure
      role="img"
      aria-label={`terminal output: ${command}`}
      className="my-6 overflow-hidden rounded-2xl border border-surface-border bg-surface-0"
    >
      <figcaption className="flex items-center justify-between border-b border-surface-border bg-surface-1 px-4 py-2 text-xs font-mono">
        <span className="text-fg-3">terminal</span>
        <span className={exitCode === 0 ? "text-event-stop" : "text-red-400"}>exit {exitCode}</span>
      </figcaption>
      <div className="p-4 text-xs font-mono">
        <div className="mb-2 text-brand-400">$ {command}</div>
        <pre className="whitespace-pre-wrap text-fg-2">{output}</pre>
      </div>
    </figure>
  );
}
