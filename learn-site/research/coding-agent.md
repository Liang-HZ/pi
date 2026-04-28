# packages/coding-agent — Research Notes

> Source: `/Users/simplelife/learn_with_ai/pi-mono/packages/coding-agent`. All
> line ranges below are taken from the current tree on the `learn-site` branch
> snapshot (verified via Read at write time).

---

## §4.1 内置工具集

### Plain-English summary

`coding-agent` ships seven built-in tools that the LLM can call. Each one is
defined as a `ToolDefinition` (the same shape extensions use), so the built-ins
double as the canonical reference implementation for custom tools. The tools
fall into two families:

- **Coding tools** (mutate the workspace): `read`, `bash`, `edit`, `write` —
  these are the default active set.
- **Read-only tools** (workspace exploration): `read`, `grep`, `find`, `ls`.

Selectable via `--tools read,grep,bash`, removed entirely with `--no-tools`,
or filtered at runtime via `pi.setActiveTools([...])`. Every tool is built
once with a `cwd` (via `createXxxToolDefinition(cwd)`), then frozen as the
process-wide default in `read.ts:268-269`, `bash.ts`, etc. The
`packages/coding-agent/src/core/tools/index.ts` barrel exposes both the
ready-built singletons (`readTool`, `bashTool`, …) and the factories for
SDK consumers who need a different `cwd`.

Important per-tool details:

- **`read`** — text + image, line-aware (offset/limit), uses `truncateHead`
  with 50KB / 2000-line limits, returns continuation hints when truncated.
- **`bash`** — streams stdout/stderr, supports `commandPrefix` and
  `spawnHook` (the latter rewrites command/cwd/env right before `spawn`),
  cancels via `killProcessTree`, persists oversized output to a temp file.
- **`grep`/`find`/`ls`** — lean on ripgrep / fd; respect `.gitignore` and
  match the prompt-system contract that they are preferred over `bash` for
  exploration (see `system-prompt.ts:108-112`).
- **`edit`/`write`** — both go through `withFileMutationQueue()` so that
  parallel tool calls on the same file serialize on `realpath()` of the
  target (see `tools/index.ts:24` for the export, and the contract in
  `extensions.md:1464-1492`).

Custom and built-in tools are unified by `wrapToolDefinition()` /
`createToolDefinitionFromAgentTool()` in
`tools/tool-definition-wrapper.ts`, so renderers, schemas, and execute
signatures all share one type.

### SourceLink targets (3 representative tool implementations)

| File (relative) | Lines | Why it's representative |
|---|---|---|
| `packages/coding-agent/src/core/tools/read.ts` | 17-46 (schema + ops), 114-269 (factory + render slots) | The simplest "read-only file" tool — schema, pluggable `ReadOperations`, truncation, dual `renderCall`/`renderResult`. |
| `packages/coding-agent/src/core/tools/bash.ts` | 27-128 (schema + `createLocalBashOperations`), 130-150 (`spawnHook`), 262-441 (factory) | Shows the `BashOperations` injection point AND the `spawnHook` extension hook — the most extensible built-in. |
| `packages/coding-agent/src/core/tools/grep.ts` | 23-65 (schema + ops), 1-375 (full file) | Read-only exploration tool that delegates to ripgrep via `ensureTool()` and returns `GrepToolDetails`. |

### Mermaid diagram (one tool's request → result flow — `read`)

```mermaid
sequenceDiagram
    participant LLM
    participant Agent as Agent (pi-agent-core)
    participant Wrap as wrapToolDefinition
    participant Tool as readTool.execute()
    participant FS as ReadOperations (fs by default)
    participant Ext as ExtensionRunner

    LLM->>Agent: toolCall { name: "read", input: { path, offset } }
    Agent->>Ext: emit tool_execution_start
    Agent->>Ext: emit tool_call (extensions can block / mutate input)
    Ext-->>Agent: { block?: boolean }
    Agent->>Wrap: invoke wrapped tool
    Wrap->>Tool: execute(toolCallId, params, signal, onUpdate, ctx)
    Tool->>FS: ops.access(absolutePath)
    Tool->>FS: ops.readFile(absolutePath)
    FS-->>Tool: Buffer
    Tool->>Tool: truncateHead() + format details
    Tool-->>Wrap: { content, details: { truncation } }
    Wrap-->>Agent: AgentToolResult
    Agent->>Ext: emit tool_result (extensions can patch)
    Ext-->>Agent: { content?, details?, isError? }
    Agent->>Ext: emit tool_execution_end
    Agent-->>LLM: toolResult message
```

### Quiz question

**Q.** A custom tool registered via `pi.registerTool` writes to the same file as
the built-in `edit` tool inside one assistant turn. With pi's default parallel
tool execution mode, what concrete failure can occur if your tool does NOT call
`withFileMutationQueue()`, and which path do you pass to it?

<details><summary>Answer</summary>

Both tools may read the original file contents in parallel, compute different
updates, and write them sequentially — the second write overwrites the first
and one set of changes is lost. You must pass the **resolved absolute path of
the target file**, not the raw user argument; for existing files the helper
canonicalises through `realpath()` so symlink aliases share the same queue
(see `extensions.md:1464-1492`).

</details>

---

## §4.2 Session 管理

### Plain-English summary

Sessions are append-only JSONL files stored under
`~/.pi/agent/sessions/--<cwd-with-/-replaced>--/<timestamp>_<uuid>.jsonl`.
`SessionManager` owns the entry tree (v3 format adds `id`/`parentId` for in-place
branching), the leaf pointer, and the on-disk JSONL writer. Entries are typed:
`message`, `custom`, `customMessage`, `compaction`, `branchSummary`,
`session_info`, `model_change`, `thinking_level_change`, `label`. `AgentSession`
subscribes to the underlying `Agent` (from `pi-agent-core`) and persists each
event by appending to the manager.

Three things matter for the chapter:

1. **Resume / continue / fork.** `main.ts:213-284` (`createSessionManager`)
   resolves `--session`, `--resume`, `--continue`, `--fork`, `--no-session`
   into a `SessionManager` (file, in-memory, or forked). `SessionManager.list`
   / `listAll` enumerate sessions per-project and globally.
2. **Compaction.** When `contextTokens > contextWindow - reserveTokens`
   (default 16384), pi walks back until `keepRecentTokens` (default 20k) is
   covered, asks the LLM for a structured summary, and writes a
   `CompactionEntry` with `firstKeptEntryId`. Subsequent loads splice the
   summary in place of the discarded prefix. Extensions can replace this via
   `session_before_compact` returning `{ compaction: { summary, ... } }`.
3. **Tree navigation (`/tree`, `/fork`).** Each entry has a parent;
   `appendCustomEntry` etc. always create a child of the current leaf and
   advance it. Branch summaries are written via `BranchSummaryEntry` so
   abandoned branches keep a recoverable summary.

The "session persistence" extension point flows through `pi.appendEntry()` →
runner action `appendEntry` → `SessionManager.appendCustomEntry` (line 892).
Custom entries do NOT participate in LLM context — they are pure extension
state.

### SourceLink targets (3 targets)

| File | Lines | Purpose |
|---|---|---|
| `packages/coding-agent/src/core/session-manager.ts` | 816-916 (`_appendEntry`, `appendMessage`, `appendCustomEntry`, `appendSessionInfo`) | The append API every other layer funnels into. |
| `packages/coding-agent/src/main.ts` | 213-284 (`createSessionManager`) | The full set of `--session/--resume/--continue/--fork/--no-session` resolution rules. |
| `packages/coding-agent/src/core/agent-session.ts` | 232-356 (constructor + boot) and 2151-2152 (binding `appendEntry` to `appendCustomEntry`) | Where the `Agent` is wired to the `SessionManager` and extension actions are bound. |

### Mermaid diagram (session lifecycle)

```mermaid
stateDiagram-v2
    [*] --> Resolved: parseArgs
    Resolved --> Created: SessionManager.create(cwd)
    Resolved --> Opened: --session / --resume / --continue
    Resolved --> Forked: --fork
    Resolved --> Ephemeral: --no-session

    Created --> Active
    Opened --> Active
    Forked --> Active
    Ephemeral --> Active

    Active --> Active: appendMessage / appendCustomEntry / appendCustomMessageEntry
    Active --> Compacting: contextTokens > contextWindow - reserveTokens
    Compacting --> Active: write CompactionEntry, splice summary
    Active --> Branched: /tree navigation (BranchSummaryEntry)
    Branched --> Active
    Active --> Switched: /new or /resume
    Switched --> Active: emit session_shutdown then session_start
    Active --> [*]: Ctrl+C / Ctrl+D (session_shutdown)
```

### Quiz question

**Q.** You write an extension that maintains a counter incremented on each
`tool_call`. You persist it via `pi.appendEntry("my-counter", { n })` so it
survives `/resume`. Inside `session_start`, how do you reconstruct the latest
value, and which method do you NOT use to read entries?

<details><summary>Answer</summary>

Iterate `ctx.sessionManager.getBranch()` (the current branch only, so forks
don't double-count) and look for entries whose `type === "custom"` and
`customType === "my-counter"`, taking the last match's `data.n`. Do **not**
use `getEntries()` for state reconstruction — that returns every entry across
all branches, which gives you stale values from abandoned forks. The pattern
is illustrated in `extensions.md:1429-1438`.

</details>

---

## §4.3 扩展点全图

### Plain-English summary

Extensions are TypeScript modules exporting a default function that receives
an `ExtensionAPI` object. There are three independent registration surfaces
plus a shared event bus, and the spectrum below maps the full extensibility
surface (each link refers to the canonical example):

- **Lifecycle hooks** — `pi.on("event", ...)` covers ~30 events in five
  groups: resource (`resources_discover`), session (`session_start`,
  `session_before_*`, `session_compact`, `session_shutdown`), agent
  (`before_agent_start`, `agent_start/end`, `turn_start/end`,
  `message_*`, `tool_execution_*`, `context`, `before_provider_request`),
  tool (`tool_call`, `tool_result`), and user (`user_bash`, `input`,
  `model_select`).
- **Capability registration** — `registerTool`, `registerCommand`,
  `registerShortcut`, `registerFlag`, `registerMessageRenderer`,
  `registerProvider`/`unregisterProvider`.
- **Stateful actions** — `sendMessage`, `sendUserMessage`, `appendEntry`,
  `setSessionName`, `setLabel`, `setActiveTools`, `setModel`,
  `setThinkingLevel`, plus the shared `pi.events` bus for inter-extension
  comms.
- **UI surface** (`ctx.ui`) — `select`, `confirm`, `input`, `editor`,
  `notify`, `setStatus`, `setWidget`, `setFooter`, `setHeader`, `setTitle`,
  `setEditorComponent`, `custom()` (with optional overlay), theming.

Discovery is layered: `~/.pi/agent/extensions/` (global) → `.pi/extensions/`
(project) → settings `extensions[]` → CLI `-e <path>`. Single `.ts`,
directory with `index.ts`, or directory with `package.json` declaring
`"pi": { "extensions": [...] }` — see `loader.ts:399-506`. Loading uses
`@mariozechner/jiti`, with bundled virtual modules in Bun-compiled binaries.

The lifecycle is enforced by a tiny state machine inside `runner.ts`:
`createExtensionRuntime()` produces a runtime where action methods throw;
`bindCore()` swaps in real implementations once `AgentSession` is ready;
`bindCommandContext()` wires `waitForIdle/newSession/fork/...` for command
handlers only (events handlers can deadlock on those). Provider registrations
issued during the factory are queued and flushed during `bindCore()`; calls
made later take effect immediately.

(See the **Extension Points Reference** below for one runnable example per
extension point.)

### SourceLink targets (3 targets)

| File | Lines | Purpose |
|---|---|---|
| `packages/coding-agent/src/core/extensions/types.ts` | 985-1211 (`ExtensionAPI` interface) and 859-879 (`ExtensionEvent` union) | The complete API surface in one place. |
| `packages/coding-agent/src/core/extensions/loader.ts` | 120-154 (`createExtensionRuntime`), 161-303 (`createExtensionAPI`), 511-557 (`discoverAndLoadExtensions`) | How factories are sandboxed, registered, and discovered. |
| `packages/coding-agent/src/core/extensions/runner.ts` | 202-313 (`ExtensionRunner` ctor + `bindCore`) | Where queued provider registrations flush and event-emission methods are bound. |

### Mermaid diagram (extension lifecycle)

```mermaid
sequenceDiagram
    participant CLI as main.ts
    participant Loader as loader.ts
    participant Factory as your factory()
    participant Runner as ExtensionRunner
    participant Sess as AgentSession

    CLI->>Loader: discoverAndLoadExtensions(paths, cwd)
    Loader->>Loader: createExtensionRuntime() (action stubs throw)
    loop per extension path
        Loader->>Loader: jiti.import(path)
        Loader->>Factory: factory(api)
        Factory->>Loader: pi.on / pi.registerTool / pi.registerCommand / pi.registerProvider (queued)
    end
    Loader-->>CLI: { extensions, runtime, errors }
    CLI->>Runner: new ExtensionRunner(extensions, runtime, ...)
    CLI->>Sess: createAgentSession(...)
    Sess->>Runner: bindCore(actions, contextActions, providerActions)
    Runner->>Runner: flush pendingProviderRegistrations into ModelRegistry
    Runner->>Runner: replace runtime.* stubs with real handlers
    CLI->>Runner: bindCommandContext(...) (interactive only)
    Runner->>Runner: setUIContext(...) (interactive/RPC)

    Note over Runner: ready — events flow

    Sess->>Runner: emit session_start
    Sess->>Runner: emit before_agent_start, tool_call, ...
    CLI->>Runner: emit session_shutdown on exit
```

### Quiz question

**Q.** Inside an event handler, you call `pi.registerProvider("acme", {...})`.
Does the new provider become available in the same session, or do you need
`/reload`? What about calling it inside the top-level factory function?

<details><summary>Answer</summary>

Same session, no reload — once the runner has called `bindCore()`,
`runtime.registerProvider` is rewritten to call `ModelRegistry.registerProvider`
directly (`runner.ts:299-305`). Calls inside the factory run *before*
`bindCore()`, so they are pushed onto `pendingProviderRegistrations` and only
flushed later (`runner.ts:278-295`). Both paths end up active in the current
session — but the timing differs. `extensions.md:1340-1391` documents this.

</details>

---

## §4.4 CLI 启动链路

### Plain-English summary

`packages/coding-agent/src/cli.ts` is a one-liner that calls
`main(process.argv.slice(2))`. The real boot sequence lives in
`src/main.ts:421-729`:

1. **Pre-flight & flags.** `parseArgs(args)` (in `cli/args.ts:58-187`) walks
   `argv` once, building a typed `Args` plus an `unknownFlags` map for
   extension-registered flags. Unknown long flags consume the next arg unless
   it starts with `-` or `@`.
2. **Mode resolution.** `resolveAppMode(parsed, stdin.isTTY)` picks
   `interactive | print | json | rpc`. Piped stdin demotes `interactive` to
   `print`. `--mode rpc` and `--mode json` are explicit.
3. **Migrations + settings.** `runMigrations(cwd)` (auth, paths) plus
   `SettingsManager.create(cwd, agentDir)` for project-local + global merged
   settings.
4. **Session.** `createSessionManager(parsed, cwd, sessionDir, settings)`
   returns the right `SessionManager` for the flag combo. If a `--session`
   from a different project is selected interactively, the user is prompted to
   fork.
5. **Runtime factory.** `createAgentSessionRuntime(createRuntime, ...)` wraps
   `createAgentSessionFromServices` and `createAgentSessionServices` (the
   latter loads extensions, skills, prompt templates, themes via
   `DefaultResourceLoader`). Extension flag values are seeded from
   `parsed.unknownFlags`.
6. **Model resolution.** `buildSessionOptions(parsed, scopedModels, ...)`
   picks the model from CLI, scoped models, or the saved default; supports
   `--model openai/gpt-4o:high` (provider/id:thinking shorthand).
7. **Mode dispatch.** RPC → `runRpcMode(runtime)`. Interactive →
   `new InteractiveMode(runtime, ...).run()`. Print/JSON →
   `runPrintMode(runtime, ...)`.

The CLI also handles `--version`, `--export <session>`, `--list-models`,
`--help`, and short-circuit subcommands `pi install/remove/update/list/config`
(via `handlePackageCommand` and `handleConfigCommand`) before parsing.

### SourceLink targets (3 targets, traced from main.ts)

| File | Lines | Purpose |
|---|---|---|
| `packages/coding-agent/src/main.ts` | 421-729 (`main`) | Top-level boot — every other piece is reachable from here. |
| `packages/coding-agent/src/cli/args.ts` | 58-187 (`parseArgs`) | Argv → typed `Args` including extension `unknownFlags`. |
| `packages/coding-agent/src/core/sdk.ts` | 169-364 (`createAgentSession`) | Library surface used by `main.ts` and SDK consumers — model fallback, system prompt construction, `Agent` instantiation. |

### Mermaid diagram (boot sequence)

```mermaid
flowchart TD
    A[cli.ts] --> B[main.ts: main argv]
    B --> C[handlePackageCommand?]
    C -->|yes| Z1[exit]
    C -->|no| D[parseArgs args -> Args]
    D --> E[resolveAppMode parsed,isTTY]
    E --> F[runMigrations cwd]
    F --> G[SettingsManager.create cwd, agentDir]
    G --> H[createSessionManager parsed,...]
    H --> I[createAgentSessionRuntime via createRuntime factory]
    I --> I1[createAgentSessionServices: load extensions / skills / themes]
    I1 --> I2[buildSessionOptions: pick model + thinking + tools]
    I2 --> I3[createAgentSessionFromServices: new Agent + AgentSession]
    I3 --> I4[runner.bindCore + flush pendingProviderRegistrations]
    I --> J{appMode}
    J -->|rpc| K1[runRpcMode runtime]
    J -->|interactive| K2[InteractiveMode.run]
    J -->|print or json| K3[runPrintMode runtime, mode]
```

### Quiz question

**Q.** A user runs `pi --plan -p "draft a README"` where `--plan` is a flag
registered by an extension via `pi.registerFlag("plan", { type: "boolean" })`.
At which point in `main.ts` does the flag value reach the extension, and what
does the extension call to read it?

<details><summary>Answer</summary>

`parseArgs` does NOT know about extension flags — anything starting with `--`
that isn't a built-in goes into `result.unknownFlags` (`args.ts:165-178`).
`main.ts` passes that map as `extensionFlagValues: parsed.unknownFlags` into
`createAgentSessionServices` (line 526), which seeds the extension runtime's
`flagValues`. Inside the extension, you read it with `pi.getFlag("--plan")`
or `pi.getFlag("plan")` — the runtime answers `undefined` if the extension
itself didn't register it (defensive lookup). See `loader.ts:201-219` for
`registerFlag`/`getFlag` and `extensions.md:1255-1270`.

</details>

---

# Extension Points Reference

Each entry below is verified against the current source tree. Examples are
written so they will run as-is when saved as a single `.ts` file under
`~/.pi/agent/extensions/` (or passed to `pi -e ./file.ts`).

## 1. 自定义 tool — `pi.registerTool()`

- **api**: `pi.registerTool(definition: ToolDefinition)`
- **description**: Registers an LLM-callable tool with TypeBox-validated
  parameters; the tool can stream partial results, render its call/result
  rows, and is hot-reloaded into the active tool list automatically.
- **sourceFile**: `packages/coding-agent/src/core/extensions/types.ts`
- **sourceLines**: 369-405 (`ToolDefinition`), 1033-1035 (`registerTool`
  signature on `ExtensionAPI`); registration impl at
  `packages/coding-agent/src/core/extensions/loader.ts:175-181`.
- **exerciseHref**: `/exercises/extend-pi/tool`
- **example**:

```typescript
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "uppercase",
    label: "Uppercase",
    description: "Return the input string uppercased.",
    parameters: Type.Object({ text: Type.String() }),
    async execute(_id, { text }) {
      return { content: [{ type: "text", text: text.toUpperCase() }], details: {} };
    },
  });
}
```

## 2. pre-event hook (`tool_call` and friends)

- **api**: `pi.on("tool_call", handler)` (also `before_agent_start`,
  `session_before_*`, `before_provider_request`, `input`)
- **description**: Fires before the action it gates. `tool_call` can mutate
  `event.input` in place to patch arguments, or return `{ block: true,
  reason }` to abort execution.
- **sourceFile**: `packages/coding-agent/src/core/extensions/types.ts`
- **sourceLines**: 680-739 (typed `ToolCallEvent`), 891-895
  (`ToolCallEventResult`), 1023 (`on("tool_call", ...)` overload).
- **exerciseHref**: `/exercises/extend-pi/pre-hook`
- **example**:

```typescript
import { type ExtensionAPI, isToolCallEventType } from "@mariozechner/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event, ctx) => {
    if (isToolCallEventType("bash", event) && /\brm\s+-rf\b/.test(event.input.command)) {
      const ok = await ctx.ui.confirm("Dangerous", `Allow: ${event.input.command}?`);
      if (!ok) return { block: true, reason: "rejected by permission gate" };
    }
  });
}
```

## 3. post-event hook (`tool_result`)

- **api**: `pi.on("tool_result", handler)` (also `agent_end`, `turn_end`,
  `message_end`, `tool_execution_end`, `session_compact`)
- **description**: Fires after the action. `tool_result` handlers chain like
  middleware — each one sees the previous handler's patched value and can
  return `{ content?, details?, isError? }` to amend it.
- **sourceFile**: `packages/coding-agent/src/core/extensions/types.ts`
- **sourceLines**: 741-798 (typed `ToolResultEvent`), 905-909
  (`ToolResultEventResult`), 1024 (`on("tool_result", ...)`).
- **exerciseHref**: `/exercises/extend-pi/post-hook`
- **example**:

```typescript
import { type ExtensionAPI, isBashToolResult } from "@mariozechner/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.on("tool_result", async (event) => {
    if (!isBashToolResult(event)) return;
    const stamp = new Date().toISOString();
    const patched = event.content.map((c) =>
      c.type === "text" ? { ...c, text: `[${stamp}]\n${c.text}` } : c,
    );
    return { content: patched };
  });
}
```

## 4. 自定义 slash command — `pi.registerCommand()`

- **api**: `pi.registerCommand(name, { description?, handler,
  getArgumentCompletions? })`
- **description**: Registers a `/name` command. The handler receives an
  `ExtensionCommandContext` (super-set of `ExtensionContext`) with
  `waitForIdle`, `newSession`, `fork`, `navigateTree`, `switchSession`,
  `reload` — only safe in user-initiated commands, not events.
- **sourceFile**: `packages/coding-agent/src/core/extensions/types.ts`
- **sourceLines**: 963-973 (`RegisteredCommand`), 1042 (`registerCommand`
  on `ExtensionAPI`); registration impl at `loader.ts:183-189`.
- **exerciseHref**: `/exercises/extend-pi/command`
- **example**:

```typescript
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.registerCommand("stats", {
    description: "Show entry count for the current session",
    handler: async (_args, ctx) => {
      const n = ctx.sessionManager.getEntries().length;
      ctx.ui.notify(`Session has ${n} entries`, "info");
    },
  });
}
```

## 5. 自定义 TUI 组件 — `ctx.ui.custom()`

- **api**: `ctx.ui.custom<T>(factory, { overlay?, overlayOptions?, onHandle?
  })` returns `Promise<T>`.
- **description**: Temporarily replaces the editor (or floats above it as an
  overlay) with a `Component` of yours; close via the injected `done(value)`
  callback. Receives the live `tui`, `theme`, and `KeybindingsManager`.
- **sourceFile**: `packages/coding-agent/src/core/extensions/types.ts`
- **sourceLines**: 159-174 (`custom()` signature on `ExtensionUIContext`).
- **exerciseHref**: `/exercises/extend-pi/tui-component`
- **example**:

```typescript
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Text } from "@mariozechner/pi-tui";

export default function (pi: ExtensionAPI) {
  pi.registerCommand("ask-yn", {
    description: "Ask y/n with a custom component",
    handler: async (_args, ctx) => {
      const answer = await ctx.ui.custom<boolean>((_tui, theme, _kb, done) => {
        const t = new Text(theme.fg("accent", "Press y or n…"), 1, 1);
        t.onKey = (k) => { if (k === "y") done(true); if (k === "n") done(false); return true; };
        return t;
      });
      ctx.ui.notify(`You said ${answer ? "yes" : "no"}`, "info");
    },
  });
}
```

## 6. 自定义 tool 渲染 (`renderCall` / `renderResult`)

- **api**: Optional `renderCall` and `renderResult` slots on
  `ToolDefinition`; the override mechanism also applies when overriding
  built-in tools (each slot is independently inheritable).
- **description**: Returns a `Component` that the TUI mounts inside a
  `Box`; receives `args`/`result`, `theme`, and a `ToolRenderContext`
  (state, `lastComponent`, `invalidate()`, ids, expand state).
- **sourceFile**: `packages/coding-agent/src/core/extensions/types.ts`
- **sourceLines**: 338-364 (`ToolRenderContext`), 396-405 (`renderCall` /
  `renderResult` on `ToolDefinition`).
- **exerciseHref**: `/exercises/extend-pi/tool-render`
- **example**:

```typescript
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Text } from "@mariozechner/pi-tui";
import { Type } from "@sinclair/typebox";

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "ping",
    label: "Ping",
    description: "Returns pong with a custom green tick.",
    parameters: Type.Object({}),
    async execute() { return { content: [{ type: "text", text: "pong" }], details: {} }; },
    renderCall(_args, theme) { return new Text(theme.fg("toolTitle", "ping"), 0, 0); },
    renderResult(_r, _opts, theme) { return new Text(theme.fg("success", "✓ pong"), 0, 0); },
  });
}
```

## 7. Session 持久化 — `pi.appendEntry()`

- **api**: `pi.appendEntry<T>(customType: string, data?: T)`
- **description**: Writes a typed `CustomEntry` to the session JSONL. NOT
  visible to the LLM; reconstruct on `session_start` by walking
  `ctx.sessionManager.getBranch()`.
- **sourceFile**: `packages/coding-agent/src/core/extensions/types.ts`
- **sourceLines**: 1093 (`appendEntry` on `ExtensionAPI`); runtime binding
  at `packages/coding-agent/src/core/agent-session.ts:2151-2153`; storage
  impl at `packages/coding-agent/src/core/session-manager.ts:892-903`.
- **exerciseHref**: `/exercises/extend-pi/session-state`
- **example**:

```typescript
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  let count = 0;
  pi.on("session_start", (_e, ctx) => {
    count = 0;
    for (const entry of ctx.sessionManager.getBranch()) {
      if (entry.type === "custom" && entry.customType === "tool-counter") {
        count = (entry.data as { n: number }).n;
      }
    }
  });
  pi.on("tool_call", () => {
    count += 1;
    pi.appendEntry("tool-counter", { n: count });
  });
}
```

## 8. 自定义 provider — `pi.registerProvider()`

- **api**: `pi.registerProvider(name, config: ProviderConfig)` /
  `pi.unregisterProvider(name)`
- **description**: Adds, overrides, or proxies a model provider. Supports
  custom `baseUrl`, `headers`, `models[]`, `oauth` block (for `/login`),
  and `streamSimple` for non-standard wire protocols. Calls during the
  factory are queued and flushed at `bindCore()`; later calls take effect
  immediately without `/reload`.
- **sourceFile**: `packages/coding-agent/src/core/extensions/types.ts`
- **sourceLines**: 1192-1207 (`registerProvider` / `unregisterProvider`),
  1218-1270 (`ProviderConfig`, `ProviderModelConfig`); flush logic at
  `packages/coding-agent/src/core/extensions/runner.ts:278-313`.
- **exerciseHref**: `/exercises/extend-pi/provider`
- **example**:

```typescript
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.registerProvider("acme-proxy", {
    baseUrl: "https://proxy.acme.test/v1",
    apiKey: "ACME_PROXY_API_KEY",
    api: "anthropic-messages",
    models: [{
      id: "claude-sonnet-4-20250514",
      name: "Claude 4 Sonnet (acme proxy)",
      reasoning: false,
      input: ["text", "image"],
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      contextWindow: 200_000,
      maxTokens: 16_384,
    }],
  });
}
```

## 9. 自定义 sub-agent (custom tool that spawns `pi`)

- **api**: `pi.registerTool(...)` whose `execute` shells out to a child `pi`
  process (typically with `--mode json`) and parses the structured output;
  there is no first-class "sub-agent" registration API — this is a pattern.
- **description**: Each invocation spawns an isolated agent with its own
  context window, tools, and system prompt. The reference implementation
  is `examples/extensions/subagent/index.ts`, which supports single,
  parallel, and chained sub-agent invocations and parses JSON-mode events.
- **sourceFile**:
  `packages/coding-agent/examples/extensions/subagent/index.ts`
- **sourceLines**: 1-211 (tool registration, JSON-mode spawn, output
  parsing — file is ~600 lines total). The spawn pattern lives around
  line 211 (`fs.promises.mkdtemp(... "pi-subagent-")`).
- **exerciseHref**: `/exercises/extend-pi/subagent`
- **example**:

```typescript
import { spawn } from "node:child_process";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "subagent",
    label: "Sub-agent",
    description: "Run a child pi agent with an isolated context window.",
    parameters: Type.Object({ task: Type.String() }),
    async execute(_id, { task }, signal) {
      const child = spawn("pi", ["--mode", "json", "-p", task], { signal });
      let out = "";
      for await (const chunk of child.stdout) out += chunk.toString();
      return { content: [{ type: "text", text: out.trim() }], details: {} };
    },
  });
}
```

## 10. memory 系统 (project-context files)

- **api**: Implicit — pi auto-loads `AGENTS.md` (preferred) or `CLAUDE.md`
  walking up from `cwd` to the git root, plus a global
  `~/.pi/agent/AGENTS.md`. Extensions add to it via the
  `before_agent_start` event's `systemPrompt` return field, or via
  `resources_discover` returning extra prompt paths.
- **description**: The loaded files are appended to the system prompt
  under a `# Project Context` heading. There is no `pi.memory.*` API —
  memory IS the AGENTS.md walk plus `before_agent_start` mutation.
- **sourceFile**: `packages/coding-agent/src/core/resource-loader.ts`
- **sourceLines**: 59 (candidates list `["AGENTS.md", "CLAUDE.md"]`),
  76-112 (`loadProjectContextFiles`), 451 (`agentsFiles` aggregation);
  rendering at
  `packages/coding-agent/src/core/system-prompt.ts:149-156`.
- **exerciseHref**: `/exercises/extend-pi/memory`
- **example**:

```typescript
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.on("before_agent_start", async (event, ctx) => {
    try {
      const extra = await readFile(join(ctx.cwd, ".pi", "MEMORY.md"), "utf8");
      return { systemPrompt: `${event.systemPrompt}\n\n# Local Memory\n\n${extra}` };
    } catch { return; }
  });
}
```

## 11. skill 包 (agentskills.io 规范)

- **api**: No code call required — drop a directory under
  `~/.pi/agent/skills/`, `~/.agents/skills/`, `.pi/skills/`, or
  `.agents/skills/` containing `SKILL.md` (with YAML frontmatter
  `name` + `description`). Pi includes the description in the system
  prompt and exposes `/skill:<name>` to force-load.
- **description**: Implements the [Agent Skills standard](https://agentskills.io/specification);
  validation warns about non-spec names but still loads.
  `disable-model-invocation: true` hides the skill from the prompt
  (only `/skill:` invocation works).
- **sourceFile**: `packages/coding-agent/src/core/skills.ts`
- **sourceLines**: 67-86 (types), 92-131 (`validateName` /
  `validateDescription`), 172-279 (`loadSkillsFromDir`), 339-... (
  `formatSkillsForPrompt`).
- **exerciseHref**: `/exercises/extend-pi/skill`
- **example** (file tree, since the unit is a directory not TypeScript):

```
~/.pi/agent/skills/git-cleanup/
└── SKILL.md
```

`SKILL.md` content (TypeScript not required, but YAML-fronted markdown is
the unit of code):

```markdown
---
name: git-cleanup
description: Stash local changes, prune merged branches, and report repository status.
---

# Git Cleanup

1. Run `git status --short` and report dirty files.
2. Stash with message "skill:git-cleanup".
3. Run `git fetch --prune` and list merged branches.
4. Ask the user before deleting any branch.
```
