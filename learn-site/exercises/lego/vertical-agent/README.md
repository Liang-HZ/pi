# lego/vertical-agent — Notes agent on pi-agent-core

A standalone "notes" agent built on `@mariozechner/pi-agent-core` with three
custom tools and a single `notes.json` file as storage. **No coding-agent, no
filesystem tools, no shell.** This shows that pi-coding-agent is just one
*vertical* on top of pi-agent-core — you can build sales / research / support /
knowledge-base agents the same way.

## Tools

| Tool | Args | Effect |
|------|------|--------|
| `note_create` | `title`, `body` | Append a note, return its id |
| `note_search` | `query` | Substring search across title + body |
| `note_link`   | `fromId`, `toId` | Bidirectional link |

## Run

```bash
npm install
export ANTHROPIC_API_KEY=sk-ant-...   # or any provider pi-ai supports
npm start "Make a note titled 'design ideas' with body 'event-driven UI'"
npm start "Find my notes about UI"
npm start "Link notes 1 and 2"
```

## Sample interactions

```
$ npm start "Make a note titled 'design ideas' with body 'event-driven UI is the future'"

[tool: note_create {"title":"design ideas","body":"event-driven UI is the future"}]
[result: Created note #1: "design ideas"]
Done — created note #1 ("design ideas").
```

```
$ npm start "Make another note titled 'today's todo' about reading pi-mono source code"

[tool: note_create {"title":"today's todo","body":"read pi-mono source code"}]
[result: Created note #2: "today's todo"]
Created note #2.
```

```
$ npm start "Find anything related to UI and link it to my todo note"

[tool: note_search {"query":"UI"}]
[result: Found 1: #1 design ideas — event-driven UI is the future]
[tool: note_search {"query":"todo"}]
[result: Found 1: #2 today's todo — read pi-mono source code]
[tool: note_link {"fromId":1,"toId":2}]
[result: Linked #1 <-> #2]
Linked the design-ideas note (#1) to your todo note (#2).
```

Notice the agent figured out it needed two searches + a link in *one prompt* —
that's the pi-agent-core loop running 3 turns of `streamSimple → toolCall →
toolResult → next turn` automatically.

## Environment variables

Inherits everything pi-ai supports (see [pi-ai README · Environment
Variables](../../../packages/ai/README.md#environment-variables-nodejs-only)):

| Provider | Var |
|----------|-----|
| Anthropic | `ANTHROPIC_API_KEY` |
| OpenAI | `OPENAI_API_KEY` |
| Google | `GEMINI_API_KEY` |
| Groq | `GROQ_API_KEY` |
| … | … |

To switch providers, change the `getModel(...)` call in `index.ts` — same one-liner pattern as the `ai-only` demo.

## What to look for

1. **`AgentTool` is a superset of pi-ai's `Tool`.** Add `label` (UI hint) and
   `execute(toolCallId, params, signal, onUpdate)`. Errors **throw** — the loop
   converts them into `isError: true` toolResults.
2. **Storage is plain JSON.** `notes.json` lives in `cwd`. The agent has no
   special knowledge of it — only `loadStore` / `saveStore` do.
3. **Multi-turn happens for free.** The user says "find related and link it";
   the LLM emits 2 search calls + 1 link call across 2-3 turns. You wrote
   zero loop code.
4. **Subscribe to events for UI.** `message_update.text_delta` for streaming
   text, `tool_execution_start/end` for tool announcements, `agent_end` to
   know when the run settled (after awaited listeners).

## Where this would lose

- **Concurrent users.** This is single-process. To serve many users, wrap
  this `Agent` instance behind an HTTP route and persist `agent.state.messages`
  per session.
- **Steering / interruption.** Not used here. If you want "stop, do X
  instead" mid-run, see `agent.steer()` in the pi-agent README.
