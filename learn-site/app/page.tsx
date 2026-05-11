import path from "node:path";
import { loadReplay } from "@/components/replay/replay-loader";
import TopBar from "@/components/nav/TopBar";
import LandingHero from "@/components/hero/LandingHero";
import PathCard from "@/components/hero/PathCard";

export default async function Home() {
  const previewData = await loadReplay(
    path.resolve(process.cwd(), "replays", "01-anthropic-text-stream.replay.json")
  );

  return (
    <>
      <TopBar />
      <main id="main-content">
      <LandingHero previewData={previewData} />

      <section className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="mb-3 text-center text-4xl font-bold font-display">3 条学习路径</h2>
        <p className="mb-12 text-center text-fg-2">
          自上而下，从理论到二开到拼装，每条都独立可走。
        </p>
        <div className="grid gap-6 md:grid-cols-3">
          <PathCard
            href="/concepts"
            badge="01 · 看懂"
            title="读透 pi-mono"
            description="5 章端到端讲解 ai / agent / coding-agent / tui，每个概念锚到真实源码行。"
            meta="5 章 · ~3 小时"
            accentFrom="#6366f1"
            accentTo="#a855f7"
          />
          <PathCard
            href="/exercises/extend-pi/tool"
            badge="02 · 二开"
            title="给 pi-mono 加能力"
            description="注册 tool / hook / provider / sub-agent / memory / skill。每步都跑得通。"
            meta="7 步 · ~5 小时"
            accentFrom="#f59e0b"
            accentTo="#ef4444"
          />
          <PathCard
            href="/exercises/lego/ai-only"
            badge="03 · 拼积木"
            title="混搭 SDK"
            description="只用 pi-ai 加 LLM、用 pi-agent 搭垂直 agent、和 Vercel AI SDK / Google ADK 对比抽象。"
            meta="3 步 · ~2 小时"
            accentFrom="#06b6d4"
            accentTo="#10b981"
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="rounded-3xl border border-surface-border bg-surface-1 p-8 md:p-12">
          <h2 className="mb-3 text-3xl font-bold font-display">前置准备</h2>
          <p className="mb-4 text-fg-2">
            站点本身零依赖，所有交互都能离线体验。
            <strong className="text-fg-1"> 实操脚手架</strong>需要一份 OpenAI 兼容 API：
          </p>
          <ul className="mb-6 space-y-2 text-sm text-fg-2">
            <li>· 官方 OpenAI / deepseek / Moonshot / 阿里通义</li>
            <li>· 本地 Ollama (<code className="font-mono">http://localhost:11434/v1</code>)</li>
            <li>· vLLM / LiteLLM 代理</li>
          </ul>
          <pre className="overflow-x-auto rounded-lg bg-surface-0 p-4 text-xs font-mono text-fg-2">{`OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini`}</pre>
        </div>
      </section>

      </main>
      <footer className="border-t border-surface-border py-8 text-center text-sm text-fg-3">
        Built with ❤ from <a href="https://github.com/badlogic/pi-mono" className="underline">pi-mono</a>.
      </footer>
    </>
  );
}
