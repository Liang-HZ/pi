# packages/ai — Research Notes

Research target: `/Users/simplelife/learn_with_ai/pi-mono/packages/ai`. The package's job is to give every supported LLM (OpenAI, Anthropic, Google, Bedrock, ~20 providers in total) a single TypeScript surface: one `Context` type going in, one `AssistantMessage` coming out, one `AssistantMessageEventStream` for incremental updates. The four sub-chapters below break that surface down for teaching.

## §2.1 统一事件流

### Plain-English summary

Every provider in pi-ai ultimately calls `stream(model, context, options)` and gets back an `AssistantMessageEventStream`. That stream is an async iterable of `AssistantMessageEvent` values plus a `result()` promise that resolves to the final `AssistantMessage`. Internally it is an `EventStream<AssistantMessageEvent, AssistantMessage>` (utils/event-stream.ts) — a tiny queue/wait-list machine that buffers events, hands them to whichever consumer is `await`ing, and resolves `result()` when a terminal event arrives.

The event protocol is a 12-variant discriminated union grouped into 5 lifecycle phases: (1) `start` — once, with an empty `partial: AssistantMessage`; (2) text events — `text_start | text_delta | text_end` for visible model output; (3) thinking events — `thinking_start | thinking_delta | thinking_end` for reasoning blocks; (4) tool-call events — `toolcall_start | toolcall_delta | toolcall_end`, where every delta updates `partial.content[contentIndex].arguments` with a best-effort parse of the JSON-so-far; (5) terminal — exactly one of `done` (carries `reason: "stop" | "length" | "toolUse"` and the final `message`) or `error` (carries `reason: "aborted" | "error"` and an `AssistantMessage` with partial content + `errorMessage`). The contract in `types.ts` is explicit: once `stream()` is invoked, runtime failures must be encoded inside the stream — they are never thrown to the caller. That single rule is what makes `complete()` (which is just `stream().result()`) safe to `await` without try/catch around startup errors.

### SourceLink targets
1. file: packages/ai/src/types.ts | lines: 229-249 | caption: "the AssistantMessageEvent discriminated union and its 'start, then partial updates, then done|error' contract"
2. file: packages/ai/src/types.ts | lines: 190-201 | caption: "the AssistantMessage shape that every event's `partial` field points at"
3. file: packages/ai/src/utils/event-stream.ts | lines: 4-82 | caption: "EventStream queue + AssistantMessageEventStream subclass — what 'done' and 'error' do to result()"
4. file: packages/ai/src/stream.ts | lines: 25-59 | caption: "stream() / complete() / streamSimple() — the public entry points that fan out to providers"
5. file: packages/ai/src/types.ts | lines: 119-129 | caption: "StreamFunction contract: errors must be encoded in the stream, not thrown"

### Mermaid diagram

```mermaid
sequenceDiagram
  participant U as Caller
  participant S as stream()
  participant P as Provider (e.g. Anthropic)
  participant ES as AssistantMessageEventStream

  U->>S: stream(model, context, options)
  S->>P: streamAnthropic(model, context, options)
  P->>ES: push start (empty AssistantMessage)
  ES-->>U: event start
  loop content blocks
    P->>ES: push text_start / thinking_start / toolcall_start
    ES-->>U: event *_start
    P->>ES: push *_delta (partial.content updated in place)
    ES-->>U: event *_delta
    P->>ES: push *_end
    ES-->>U: event *_end
  end
  alt success
    P->>ES: push done with final message
    ES-->>U: event done
  else error or abort
    P->>ES: push error with partial AssistantMessage + errorMessage
    ES-->>U: event error
  end
  U->>ES: await stream.result()
  ES-->>U: final AssistantMessage
```

### Quiz question
Q: A caller iterates an `AssistantMessageEventStream` and the network drops mid-response. What do they observe?
- A) The for-await loop throws and `result()` rejects (correct: false)
- B) The stream emits a final `error` event whose `error` field is an `AssistantMessage` with `stopReason: "error"` and any partial content, then `result()` resolves to that same message (correct: true) — explanation: the StreamFunction contract in `types.ts` (lines 119-129) says runtime failures must be encoded in the stream, and `AssistantMessageEventStream` extracts the `error.error` payload as the final result (utils/event-stream.ts:71-82). This is what lets aborted messages be appended to context and continued in a follow-up call.
- C) The stream emits `done` with `stopReason: "error"` and no `error` event is ever sent (correct: false)

## §2.2 Provider 适配

### Plain-English summary

A "provider" in pi-ai is a (provider-name, API-shape) pair. The `KnownProvider` union has ~24 entries (anthropic, openai, google, xai, groq, github-copilot, …) but they all flatten onto 10 `KnownApi` values like `anthropic-messages`, `openai-completions`, `openai-responses`, `google-generative-ai`, `bedrock-converse-stream`. The `Model<TApi>` carries an `api` field; `stream()` looks that up in the API registry and dispatches to the matching `StreamFunction`. Most OpenAI-compatible vendors (xAI, Groq, Cerebras, DeepSeek, OpenRouter, Ollama, …) reuse the single `openai-completions` implementation and differ only in `compat` flags (`supportsStore`, `supportsDeveloperRole`, `thinkingFormat`, etc.) auto-detected from `baseUrl`.

Each provider file (e.g. `providers/anthropic.ts`, `providers/openai-completions.ts`) exports `stream<Provider>` plus a `streamSimple<Provider>` variant that maps the unified `reasoning: 'minimal' | 'low' | 'medium' | 'high' | 'xhigh'` knob to provider-specific options (Anthropic budget tokens or adaptive effort; OpenAI `reasoning_effort`). All providers share the same five jobs: build the SDK client (with provider-specific auth: API key, OAuth bearer, AWS SigV4, ADC), translate the unified `Context.messages` into the provider's wire format via `convertMessages`, translate `Context.tools` via `convertTools`, iterate the SDK's stream and re-emit our 12-variant event protocol, and finally compute `Usage` + `cost` via `calculateCost(model, usage)`. Registration is lazy: `register-builtins.ts` wraps each provider import in a `createLazyStream` so loading `@mariozechner/pi-ai` doesn't pull in `@anthropic-ai/sdk`, `openai`, `@google/generative-ai`, and AWS SDKs at once.

### SourceLink targets
1. file: packages/ai/src/types.ts | lines: 5-43 | caption: "KnownApi + KnownProvider unions — the closed sets every provider must map onto"
2. file: packages/ai/src/types.ts | lines: 316-339 | caption: "Model<TApi> with conditional `compat` typed to the API"
3. file: packages/ai/src/providers/register-builtins.ts | lines: 168-210 | caption: "createLazyStream / createLazySimpleStream — lazy import wrappers that forward to AssistantMessageEventStream"
4. file: packages/ai/src/providers/register-builtins.ts | lines: 366-426 | caption: "registerBuiltInApiProviders() wires every KnownApi to its lazy stream/streamSimple pair"
5. file: packages/ai/src/providers/anthropic.ts | lines: 199-441 | caption: "streamAnthropic: the canonical provider implementation (build params, iterate SDK stream, emit protocol events)"
6. file: packages/ai/src/providers/openai-completions.ts | lines: 60-304 | caption: "streamOpenAICompletions: same shape, different SDK — 20+ providers ride this implementation via compat flags"
7. file: packages/ai/src/env-api-keys.ts | lines: 63-133 | caption: "getEnvApiKey: per-provider env-var lookup with OAuth/ADC special cases (Anthropic, Vertex, Bedrock, Copilot)"

### Mermaid diagram

```mermaid
flowchart TD
  A["stream(model, context, options)"] --> B{model.api}
  B -->|anthropic-messages| C[streamAnthropic lazy]
  B -->|openai-completions| D[streamOpenAICompletions lazy]
  B -->|openai-responses| E[streamOpenAIResponses lazy]
  B -->|google-generative-ai| F[streamGoogle lazy]
  B -->|bedrock-converse-stream| G[streamBedrock lazy]
  C --> H[import providers/anthropic.js]
  D --> I[import providers/openai-completions.js]
  H --> J[Anthropic SDK]
  I --> K[OpenAI SDK]
  J --> L[AssistantMessageEventStream]
  K --> L
  F --> L
  G --> L
  L --> M[caller iterates events]
```

### Quiz question
Q: You construct a custom `Model<'openai-completions'>` pointing `baseUrl` at a self-hosted vLLM server. Reasoning works but tool calls fail with "unknown field: strict". What is the right fix?
- A) Switch the model's `api` to `anthropic-messages` (correct: false)
- B) Set `compat.supportsStrictMode: false` on the model so `convertTools` omits the `strict` field (correct: true) — explanation: `openai-completions.ts` `convertTools` (lines 717-731) only emits `strict` when `compat.supportsStrictMode !== false`, and `getCompat` (lines 860-881) merges your overrides over the URL-detected defaults. This is the textbook use of the per-model compat escape hatch.
- C) Set `OPENAI_API_KEY=dummy` and call `streamSimple` instead of `stream` (correct: false)

## §2.3 工具调用规范化

### Plain-English summary

In pi-ai a tool is a `{ name, description, parameters: TSchema }` (TypeBox), and a tool *call* is a `ToolCall` content block with `{ id, name, arguments: Record<string, any> }`. Because TypeBox schemas are themselves valid JSON Schema, `convertTools` in every provider just hands the schema through with a thin shape-shift: Anthropic wraps it as `{ name, description, input_schema: { type: 'object', properties, required } }` (anthropic.ts:867-883); OpenAI Completions wraps it as `{ type: 'function', function: { name, description, parameters, strict } }` (openai-completions.ts:717-731). The unified shape never changes.

During streaming, providers ship tool arguments as JSON fragments. Anthropic emits `input_json_delta` events, OpenAI Completions emits `tool_calls[i].function.arguments` chunks. Both providers append the fragment to a `partialJson`/`partialArgs` buffer and call `parseStreamingJson(buffer)` on every delta — that helper (utils/json-parse.ts) tries `JSON.parse` first, falls back to `partial-json` for incomplete input, and guarantees an object (never `undefined`). The result is written back to `block.arguments` so consumers reading `event.partial.content[event.contentIndex].arguments` always see the best parse so far. The Google provider is documented as the one exception: it emits a single `toolcall_delta` with the complete arguments. After the stream ends, callers using `stream()`/`complete()` (not `agentLoop`) should run `validateToolCall(tools, toolCall)` from utils/validation.ts — it finds the tool by name and runs AJV against the TypeBox schema with `coerceTypes: true`, returning the (possibly coerced) args or throwing a multi-line error suitable to feed back to the model as a `toolResult` with `isError: true`. Validation is silently disabled in CSP-restricted browser-extension environments where AJV cannot codegen.

### SourceLink targets
1. file: packages/ai/src/types.ts | lines: 159-165 | caption: "ToolCall content block — id, name, arguments, optional thoughtSignature"
2. file: packages/ai/src/types.ts | lines: 215-227 | caption: "Tool<TParameters extends TSchema> and Context.tools"
3. file: packages/ai/src/providers/anthropic.ts | lines: 345-394 | caption: "Anthropic streaming: input_json_delta -> partialJson += delta -> parseStreamingJson, then toolcall_end carries the final ToolCall"
4. file: packages/ai/src/providers/openai-completions.ts | lines: 223-259 | caption: "OpenAI Completions: identical pattern with partialArgs and parseStreamingJson on each delta"
5. file: packages/ai/src/providers/anthropic.ts | lines: 867-883 | caption: "convertTools for Anthropic: TypeBox schema -> input_schema"
6. file: packages/ai/src/providers/openai-completions.ts | lines: 717-731 | caption: "convertTools for OpenAI Completions: TypeBox schema -> function.parameters with strict flag"
7. file: packages/ai/src/utils/validation.ts | lines: 49-93 | caption: "validateToolCall: AJV-compiled TypeBox schema with coerceTypes; throws formatted multi-line error on invalid args"
8. file: packages/ai/src/utils/json-parse.ts | lines: 10-28 | caption: "parseStreamingJson: JSON.parse, fall back to partial-json, always return an object"

### Mermaid diagram

```mermaid
flowchart LR
  A[Tool with TypeBox parameters] --> B{provider convertTools}
  B -->|anthropic| C["{ name, description, input_schema }"]
  B -->|openai-completions| D["{ type: function, function: { name, description, parameters, strict } }"]
  C --> E[Provider SDK]
  D --> E
  E --> F[stream of arguments fragments]
  F --> G["partialJson += delta"]
  G --> H["block.arguments = parseStreamingJson(partialJson)"]
  H --> I[event toolcall_delta carries partial parse]
  I --> J{stream end?}
  J -->|yes| K["toolcall_end with final ToolCall"]
  K --> L[caller runs validateToolCall]
  L -->|valid| M[execute tool -> push toolResult]
  L -->|invalid| N["push toolResult with isError: true so model retries"]
```

### Quiz question
Q: Mid-stream you read `event.partial.content[event.contentIndex].arguments` during a `toolcall_delta` and see `{ path: '/tmp/foo' }`. What is guaranteed about `arguments`?
- A) It is the fully validated object — schema-checked against the tool's TypeBox parameters (correct: false)
- B) It is the best-effort parse of the JSON received so far; fields may be missing or truncated, but `arguments` is always an object (never undefined), and AJV validation only happens if you call `validateToolCall` after `toolcall_end` (correct: true) — explanation: see `parseStreamingJson` (utils/json-parse.ts:10-28) which always returns `{}` on parse failure, and the streaming loop in providers/anthropic.ts:345-357 which calls it on every delta. AJV is only invoked from `validateToolCall` (utils/validation.ts:49-93), which callers must run themselves outside `agentLoop`.
- C) It is `undefined` until `toolcall_end` fires (correct: false)

## §2.4 Token / 上下文窗口

### Plain-English summary

Every model carries `contextWindow` and `maxTokens` (types.ts:316-339). `contextWindow` is the total input+output budget the provider enforces; `maxTokens` is the per-response output cap. Anthropic's `buildParams` defaults `max_tokens` to `(model.maxTokens / 3) | 0` when the caller doesn't pass one (anthropic.ts:617). Providers report token usage via the `Usage` shape (types.ts:167-180): `input`, `output`, `cacheRead`, `cacheWrite`, `totalTokens`, plus a `cost` sub-object in dollars. Anthropic captures usage from both `message_start` and `message_delta` events (anthropic.ts:267-277, 401-417), normalizes nulls (proxies sometimes omit fields), and computes `totalTokens = input + output + cacheRead + cacheWrite` itself because the Anthropic API does not return a total. OpenAI Completions does similar normalization in `parseChunkUsage` (openai-completions.ts:733-769), explicitly handling the OpenRouter quirk where `cached_tokens` includes both reads and writes. Cost is then `calculateCost(model, usage)` in models.ts:39-46 — a straight `model.cost.X / 1_000_000 * usage.X` per category.

Going *over* the window is detected with `isContextOverflow(message, contextWindow?)` in utils/overflow.ts. It checks two cases. (1) Error-string overflow: roughly 19 regexes match each provider's error text — Anthropic's "prompt is too long", OpenAI's "exceeds the context window", Google's "input token count … exceeds the maximum", Cerebras's bare "400 (no body)", Ollama's "exceeded max context length", etc. (2) Silent overflow (z.ai's case): the request returned `stopReason: "stop"` but `usage.input + usage.cacheRead > contextWindow`. A `NON_OVERFLOW_PATTERNS` allowlist excludes throttling/rate-limit errors that would otherwise match (e.g. Bedrock's "ThrottlingException: Too many tokens"). Cache retention is its own knob: `cacheRetention: 'none' | 'short' | 'long'` on `StreamOptions`. Anthropic maps `'long'` to a 1-hour ephemeral TTL when `baseUrl` is `api.anthropic.com` (anthropic.ts:49-62), and `PI_CACHE_RETENTION=long` is the legacy env-var override.

### SourceLink targets
1. file: packages/ai/src/types.ts | lines: 167-180 | caption: "Usage interface: input/output/cacheRead/cacheWrite/totalTokens + per-category cost in USD"
2. file: packages/ai/src/types.ts | lines: 316-339 | caption: "Model.contextWindow and Model.maxTokens"
3. file: packages/ai/src/models.ts | lines: 39-46 | caption: "calculateCost: per-category $/million * tokens, summed into usage.cost.total"
4. file: packages/ai/src/providers/anthropic.ts | lines: 265-277 | caption: "Anthropic seeds usage from message_start so partial usage is captured even on early abort"
5. file: packages/ai/src/providers/anthropic.ts | lines: 396-418 | caption: "message_delta: null-safe usage updates and totalTokens recomputation"
6. file: packages/ai/src/providers/openai-completions.ts | lines: 733-769 | caption: "parseChunkUsage normalization: subtract cacheWrite from cacheRead to fix OpenRouter double-counting"
7. file: packages/ai/src/utils/overflow.ts | lines: 28-49 | caption: "OVERFLOW_PATTERNS: ~19 regexes covering provider-specific overflow error messages"
8. file: packages/ai/src/utils/overflow.ts | lines: 112-131 | caption: "isContextOverflow: error-string match OR silent overflow via usage.input + cacheRead > contextWindow"
9. file: packages/ai/src/providers/anthropic.ts | lines: 39-62 | caption: "Cache retention resolution: 'long' -> ttl '1h' on api.anthropic.com only; PI_CACHE_RETENTION env fallback"

### Mermaid diagram

```mermaid
flowchart TD
  A[Provider stream chunk with usage payload] --> B{provider parser}
  B -->|anthropic message_start| C["seed usage.input/output/cacheRead/cacheWrite"]
  B -->|anthropic message_delta| D["null-safe update of usage fields"]
  B -->|openai-completions| E["parseChunkUsage: subtract cacheWrite from reportedCachedTokens"]
  C --> F["totalTokens = input + output + cacheRead + cacheWrite"]
  D --> F
  E --> F
  F --> G["calculateCost: cost.X = model.cost.X / 1e6 * usage.X"]
  G --> H[AssistantMessage.usage attached to final message]
  H --> I{caller checks}
  I -->|stopReason error + matches pattern| J[isContextOverflow returns true]
  I -->|stopReason stop but input + cacheRead exceeds contextWindow| K[silent overflow detected via z.ai branch]
  I -->|else| L[normal completion]
```

### Quiz question
Q: A request to a z.ai-hosted model returns `stopReason: 'stop'` and content, but `usage.input` is 250000 against a `contextWindow` of 200000. Will `isContextOverflow(message, 200000)` return true?
- A) No — overflow is only detected from error messages, and this request succeeded (correct: false)
- B) Yes — the silent-overflow branch (utils/overflow.ts:122-128) checks `stopReason === 'stop'` AND `usage.input + usage.cacheRead > contextWindow`, which is exactly z.ai's documented behavior of accepting overflow without erroring (correct: true) — explanation: this is why `isContextOverflow` takes an optional `contextWindow` parameter at all; without it, only the regex branch runs and z.ai overflow goes undetected. The function combines both branches with an OR.
- C) Yes — the regex `exceeds the context window` matches because the runtime knows the input was 250000 (correct: false)
