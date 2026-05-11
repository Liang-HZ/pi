import Link from "next/link";
import TopBar from "@/components/nav/TopBar";
import AuroraGradient from "@/components/visual/AuroraGradient";
import GradientText from "@/components/visual/GradientText";

export default function NotFound() {
  return (
    <>
      <TopBar />
      <main className="relative flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center overflow-hidden px-6 text-center">
        <AuroraGradient intensity="low" />
        <div className="relative z-10">
          <div className="mb-4 text-7xl font-bold font-display text-fg-3">404</div>
          <h1 className="mb-4 text-5xl font-bold font-display">
            <GradientText from="#a5b4fc" to="#22d3ee">Path not found</GradientText>
          </h1>
          <p className="mb-8 max-w-md text-lg text-fg-2">
            这条路径在地图里没找到。试试从首页或学习路径开始？
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/" className="rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-600">
              ← 回首页
            </Link>
            <Link href="/concepts" className="rounded-xl border border-surface-border bg-surface-1 px-5 py-2.5 text-sm font-medium hover:bg-surface-2">
              知识章节
            </Link>
            <Link href="/exercises" className="rounded-xl border border-surface-border bg-surface-1 px-5 py-2.5 text-sm font-medium hover:bg-surface-2">
              实操
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
