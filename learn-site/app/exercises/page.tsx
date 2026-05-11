import Link from "next/link";
import TopBar from "@/components/nav/TopBar";

export default function ExercisesIndex() {
  return (
    <>
      <TopBar />
      <main id="main-content" className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="mb-3 text-5xl font-bold font-display">3 条实操路径</h1>
        <p className="mb-12 max-w-2xl text-lg text-fg-2">
          每条独立可走。需要一份 OpenAI 兼容 API 才能跑代码 —— 看 <Link href="/" className="text-brand-400 underline">前置准备</Link>。
        </p>
        <div className="space-y-6">
          <Link href="/exercises/mini-pi/step-1" className="block rounded-2xl border border-surface-border bg-surface-1 p-6 hover:bg-surface-2 hover:border-brand-500/40">
            <div className="mb-2 text-xs font-mono uppercase tracking-wider text-brand-400">实操 1</div>
            <h2 className="mb-2 text-2xl font-bold font-display">手搓 mini-pi</h2>
            <p className="text-fg-2">7 步，从 streaming 一路堆到 sandbox + task + TUI。约 300 行收尾。</p>
          </Link>
          <Link href="/exercises/extend-pi/tool" className="block rounded-2xl border border-surface-border bg-surface-1 p-6 hover:bg-surface-2 hover:border-brand-500/40">
            <div className="mb-2 text-xs font-mono uppercase tracking-wider text-event-tool">实操 2</div>
            <h2 className="mb-2 text-2xl font-bold font-display">基于 pi-mono 二开</h2>
            <p className="text-fg-2">注册 tool / hook / provider / sub-agent / memory / skill —— 给真 pi 加能力。</p>
          </Link>
          <Link href="/exercises/lego/ai-only" className="block rounded-2xl border border-surface-border bg-surface-1 p-6 hover:bg-surface-2 hover:border-brand-500/40">
            <div className="mb-2 text-xs font-mono uppercase tracking-wider text-event-stop">实操 3</div>
            <h2 className="mb-2 text-2xl font-bold font-display">混搭 SDK</h2>
            <p className="text-fg-2">只用 pi-ai、用 pi-agent 搭垂直 agent、和 Vercel AI SDK / Google ADK 三栈对比。</p>
          </Link>
        </div>
      </main>
    </>
  );
}
