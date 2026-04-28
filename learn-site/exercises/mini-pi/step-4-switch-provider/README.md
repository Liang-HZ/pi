# Step 4 — switch provider

**Code identical to step 3.** The whole point of this step is the README:
the same agent runs unchanged against any OpenAI-compatible endpoint
just by setting `OPENAI_BASE_URL` and `OPENAI_MODEL`.

## OpenAI (default)

```bash
export OPENAI_API_KEY=sk-...
export OPENAI_BASE_URL=https://api.openai.com/v1
export OPENAI_MODEL=gpt-4o-mini
npm start "List files, then read package.json"
```

## DeepSeek

```bash
export OPENAI_API_KEY=sk-...           # DeepSeek key
export OPENAI_BASE_URL=https://api.deepseek.com/v1
export OPENAI_MODEL=deepseek-chat       # or deepseek-reasoner
npm start "List files, then read package.json"
```

## Together AI

```bash
export OPENAI_API_KEY=...               # Together key
export OPENAI_BASE_URL=https://api.together.xyz/v1
export OPENAI_MODEL=meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo
npm start "List files, then read package.json"
```

## Ollama (local)

```bash
ollama pull qwen2.5-coder:7b
ollama serve  # in another terminal

export OPENAI_API_KEY=ollama            # value is ignored, but pi-ai requires the var to be set
export OPENAI_BASE_URL=http://localhost:11434/v1
export OPENAI_MODEL=qwen2.5-coder:7b
npm start "List files, then read package.json"
```

> Note: tool support varies by local model. Llama 3.1 / Qwen2.5-coder
> handle tools well; smaller models often emit invalid JSON.

## vLLM (self-hosted)

```bash
export OPENAI_API_KEY=dummy
export OPENAI_BASE_URL=http://your-vllm-host:8000/v1
export OPENAI_MODEL=meta-llama/Meta-Llama-3.1-8B-Instruct
npm start "List files"
```

If your vLLM server complains about `strict` in tool defs, that is the
exact case pi-ai's `compat.supportsStrictMode: false` flag exists for —
see `packages/ai/src/providers/openai-completions.ts:717-731` and the
quiz in §2.2 of the AI chapter.

## Why this works

The Model object we construct uses `api: "openai-completions"`.
pi-ai's `openai-completions` provider auto-detects compatibility flags
from the `baseUrl` (DeepSeek skips `store`, Ollama uses
`max_completion_tokens`, OpenRouter handles `cached_tokens`
differently, etc). For weird endpoints you can pass a `compat: {...}`
override on the Model. See the same file's `getCompat` (lines 860-881)
for the full set of knobs.
