# lego/ai-only — Express + pi-ai

A 80-line Express server that exposes `POST /chat` as an SSE stream, powered
entirely by `@mariozechner/pi-ai`'s `streamSimple()`. **No agent loop, no tools,
no state.** This demo shows that pi-ai is a useful provider abstraction on its
own — you don't have to buy into pi-agent or pi-coding-agent to get value.

## Why this is worth showing

The whole `index.ts` is one event-stream forward. Swap

```ts
const model = getModel("anthropic", "claude-3-5-haiku-20241022");
```

with

```ts
const model = getModel("openai", "gpt-4o-mini");
// or
const model = getModel("google", "gemini-2.5-flash");
```

…and **nothing else** in the file changes. pi-ai handles the SDK selection,
auth lookup, message format conversion, and unified event protocol.

## Run

```bash
npm install
export ANTHROPIC_API_KEY=sk-ant-...     # or OPENAI_API_KEY, GEMINI_API_KEY, etc.
npm start
```

## Sample request

```bash
curl -N -X POST http://localhost:3001/chat \
  -H "content-type: application/json" \
  -d '{"prompt":"In one sentence, what is an event stream?"}'
```

Output (SSE):

```
event: delta
data: {"text":"An "}

event: delta
data: {"text":"event stream "}

event: delta
data: {"text":"is a sequence..."}

event: done
data: {"reason":"stop","usage":{"input":18,"output":24,...,"cost":{"total":0.00012}}}
```

## What to look for

1. **`streamSimple` returns an `AssistantMessageEventStream`** — an async
   iterable that also has a `.result()` promise. You can `for await` it for
   incremental UI, or `await s.result()` for the final assistant message.
2. **Errors stay inside the stream.** Network drops emit an `error` event with
   `event.reason: "aborted" | "error"` and partial content. The outer `try/catch`
   only catches synchronous setup failures (missing API key, unknown model).
3. **One model, many providers.** `getModel("provider", "id")` is fully
   typed — your IDE auto-completes both arguments. The `model.api` field
   (`anthropic-messages`, `openai-completions`, …) drives dispatch.
4. **AbortController plumbing.** `req.on("close")` aborts the pi-ai stream when
   the HTTP client disconnects, so we don't burn tokens after the user goes away.

## Where this would lose

- **Tool calling.** `streamSimple` happily emits `toolcall_*` events, but you'd
  have to write the loop, validate args with `validateToolCall`, push
  `toolResult` messages back into context, and re-stream. That's 200+ lines of
  boilerplate — exactly what `pi-agent` exists to skip. See the next demo.
- **Conversation memory.** Each request starts fresh. Persisting `Context` is
  on you (it's just JSON; see [Context Serialization](../../../packages/ai/README.md#context-serialization)).
