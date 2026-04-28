# lego/sdk-compare — Same task, three SDKs

Three sub-folders, each with its own `package.json` and `index.ts`, all doing
**the exact same task**:

> Read `README.md` from cwd, summarize it in 2 sentences.

Each implementation defines a tool `read_readme` and lets the LLM call it.

| Folder | SDK | Lines |
|--------|-----|-------|
| `pi-impl/`     | `@mariozechner/pi-ai` + `@mariozechner/pi-agent-core` | ~50 |
| `vercel-impl/` | `ai` (Vercel AI SDK) — generateText + tools | ~50 |
| `google-impl/` | `@google/generative-ai` — Gemini-native function calling | ~50 |

## Why this comparison?

You're picking an SDK in 2026. The question isn't "which is best" — it's
"what does each one give you, and at what cost?". By implementing the *exact
same task* in all three, the tradeoffs become concrete:

- **pi-impl**: provider-neutral. Same code runs against 20+ LLMs.
- **vercel-impl**: ergonomic. `generateText({ tools })` does the loop for
  you, but you're tied to Vercel's surface and runtime.
- **google-impl**: Gemini-native. Maximum quality on Gemini, zero portability.

## Run each one

Each folder has its own `npm install` and run command — they don't share a
`node_modules`.

### pi-impl

```bash
cd pi-impl
npm install
export ANTHROPIC_API_KEY=sk-ant-...   # or any pi-ai supported provider
npm start
```

### vercel-impl

```bash
cd vercel-impl
npm install
export OPENAI_API_KEY=sk-...
# Optional — point at any OpenAI-compatible endpoint:
# export OPENAI_BASE_URL=https://api.together.xyz/v1
npm start
```

If you want to use Anthropic / Google / etc. with the Vercel SDK, you'd add
`@ai-sdk/anthropic` etc. — different package per provider. We keep this demo
pinned to OpenAI(-compat) on purpose, to show the cost.

### google-impl

```bash
cd google-impl
npm install
export GEMINI_API_KEY=...
npm start
```

This uses the Gemini-native API. To target an OpenAI-compatible endpoint
instead, switch to `openai` SDK with `OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/`
— but then you lose Gemini's native multimodal / thinking features.

## What to look for

After running all three, compare:

1. **Lines of glue code.** All three are ~50 lines. The "magic" is in the SDK.
2. **Streaming model.** pi: 12-event protocol. Vercel: text-only callback +
   `onStepFinish`. Google: stream of `Candidates`, you assemble.
3. **Tool dispatch.** pi: you push toolResult, agent-core re-streams. Vercel:
   `tools: { ... }` map, SDK auto-loops. Google: you check
   `functionCalls`, build a `FunctionResponse` part, send a follow-up turn.
4. **Errors.** pi: `error` event in the stream. Vercel: `try/catch` + tool
   `execute` may throw (retried via `maxSteps`). Google: try/catch + manual
   retries.

The MDX guide at `/exercises/lego/sdk-compare` has the full comparison table
and a "when to pick what" section.
