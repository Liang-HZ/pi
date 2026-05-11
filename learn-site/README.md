# pi-mono Lab

> 一个 C 端营销风格的本地学习站，把 [pi-mono](https://github.com/badlogic/pi-mono) 的 agent 主线（`packages/ai` + `agent` + `coding-agent` + `tui`）拆成可点击、可回放、可上手二开的交互式课程。

读完站点你应该能：
1. 看着 pi-mono 的源码不再迷路
2. 给真 pi 加自己的 tool / hook / provider / sub-agent / memory / skill
3. 知道什么时候用 pi、什么时候该用别的 SDK

## 跑起来

```bash
cd learn-site
npm install
npm run dev      # http://localhost:3000
```

生产产物：

```bash
npm run build    # 输出到 out/
npx serve out -p 3000
```

站点本身**零依赖运行**——所有动效、源码走读、事件回放都是纯静态。

## 实操脚手架要什么

`/exercises/*` 里每一步都有一个可独立运行的 npm 项目（在 `learn-site/exercises/` 下，不被 Next.js 渲染）。要跑实操代码，需要一份 OpenAI 兼容 API：

```bash
cp .env.example .env
# 编辑 .env：
#   OPENAI_API_KEY=sk-...
#   OPENAI_BASE_URL=https://api.openai.com/v1
#   OPENAI_MODEL=gpt-4o-mini
```

兼容：官方 OpenAI / deepseek / 月之暗面 / 阿里通义 / Ollama（`http://localhost:11434/v1`） / vLLM / LiteLLM 代理等。

## 学习地图

| 区域 | 路径 | 内容 |
|---|---|---|
| **落地页** | `/` | hero + 自动播放 event replay + 3 张学习路径卡片 + 前置准备 |
| **概念章节** | `/concepts` | §1 总览 / §2 ai (4) / §3 agent (3) / §4 coding-agent (4) / §5 tui (3) + 扩展点速查 |
| **实操 1 · mini-pi** | `/exercises/mini-pi/step-1..7` | 从 streaming 一路堆到 sandbox + task + TUI，~300 行收尾 |
| **实操 2 · extend-pi** | `/exercises/extend-pi/{tool,pre-hook,post-hook,provider,sub-agent,memory,skill}` | 给真 pi 加 7 种能力 |
| **实操 3 · lego** | `/exercises/lego/{ai-only,vertical-agent,sdk-compare}` | pi 模块独立 / 垂直 agent / 与 Vercel AI SDK + Google ADK 三栈对比 |
| **Playground** | `/playground` | 独立的视频级 event replay 播放器 |

## 技术栈

- Next.js 15 App Router (static export)
- React 19, TypeScript
- Tailwind CSS v4 + 自定义 theme tokens
- MDX (`next-mdx-remote` + Shiki 代码高亮)
- framer-motion + mermaid + zod
- vitest for pure-logic TDD（25 tests）

## 目录结构

```
learn-site/
├── app/                    # Next.js routes
│   ├── page.tsx            # landing
│   ├── concepts/           # 16 concept pages (4 dynamic + overview + ext-points + index)
│   ├── exercises/          # 17 exercise pages (3 dynamic + index)
│   ├── playground/         # event replay tool
│   └── not-found.tsx
├── components/
│   ├── content/            # Diff, Quiz, Mermaid, TerminalPlayback, ExtensionPointCard, ChapterLayout, ExerciseLayout, ReadingProgress
│   ├── hero/               # LandingHero, ChapterHero, PathCard
│   ├── nav/                # TopBar, Sidebar, TOC, ThemeToggle + nav configs
│   ├── replay/             # MainStage, Timeline, Controls, AnnotationLayer, EventReplay + engine + zod schema
│   ├── source-link/        # SourceLink (build-time read of ../packages source)
│   └── visual/             # AuroraGradient, GradientText, ConceptCard
├── content/                # MDX source
│   ├── concepts/           # 17 chapter MDX files
│   └── exercises/          # 17 step guide MDX files
├── exercises/              # runnable npm scaffolds (NOT rendered by Next.js)
│   ├── _shared/env.ts      # OpenAI-compat env loader
│   ├── mini-pi/step-{1..7}-*/
│   ├── extend-pi/{tool,pre-hook,post-hook,provider,sub-agent,memory,skill}/
│   └── lego/{ai-only,vertical-agent,sdk-compare}/
├── lib/
│   ├── source-reader.ts    # build-time reader for ../packages/*
│   ├── mdx.ts              # MDX compiler wrapper (blockJS: false)
│   ├── toc.ts              # H2/H3 → TOC extraction
│   └── {concept,exercise}-page.tsx  # shared MDX page renderers
├── replays/                # 5 hand-crafted event replay JSON files
└── research/               # internal research notes for each package (drove content writing)
```

## 验证

```bash
npx vitest run     # 25 tests
npx tsc --noEmit   # clean
npm run build      # 40 static pages
```

## License

MIT，跟 pi-mono 一致。基于 [badlogic/pi-mono](https://github.com/badlogic/pi-mono)。
