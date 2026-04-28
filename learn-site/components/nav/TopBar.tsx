import Link from "next/link";
import ThemeToggle from "./ThemeToggle";

export default function TopBar() {
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-surface-border bg-surface-0/80 px-6 backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold font-display">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-cyan-500 font-bold text-white">
            π
          </span>
          pi-mono Lab
        </Link>
      </div>
      <nav className="flex items-center gap-2 text-sm">
        <Link href="/concepts" className="rounded-lg px-3 py-1.5 hover:bg-surface-1">
          Concepts
        </Link>
        <Link href="/exercises" className="rounded-lg px-3 py-1.5 hover:bg-surface-1">
          Exercises
        </Link>
        <Link href="/playground" className="rounded-lg px-3 py-1.5 hover:bg-surface-1">
          Playground
        </Link>
        <ThemeToggle />
      </nav>
    </header>
  );
}
