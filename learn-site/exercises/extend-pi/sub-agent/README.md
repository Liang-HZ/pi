# extend-pi · sub-agent

Registers a `frontend_review` tool whose `execute()` spawns a child
`pi --mode json` process with a focused frontend-reviewer system prompt.
The parent agent calls this tool when it wants a second opinion on a
UI change.

## This is a PATTERN, not a first-class API

There is **no** `pi.registerSubAgent`. The pattern is just:

1. Register a regular tool via `pi.registerTool`.
2. In `execute()`, `spawn("pi", ["--mode", "json", ...], ...)`.
3. Parse the child's line-delimited JSON events for assistant text.
4. Return that text back as the tool result.

The reference implementation in
`packages/coding-agent/examples/extensions/subagent/index.ts` adds
parallel tasks, chained tasks, and live progress UI. This scaffold
keeps the kernel obvious.

## Install

```bash
pi -e ./index.ts
```

## Test prompt

Inside a project with a small frontend file, ask:

```
Use the frontend_review tool on app/components/Header.tsx — focus on
spacing and accessibility.
```

## Expected behavior

- Pi calls `frontend_review` with `{ target: "app/components/Header.tsx",
  notes: "focus on spacing and accessibility" }`.
- A child `pi` process boots in JSON mode, runs the focused prompt, and
  streams JSON events back on stdout.
- The tool result is the concatenated assistant text — bullet-point
  findings on spacing/contrast/a11y.

## Caveats

- **No isolation.** The child uses the same API key, model, and
  filesystem cwd as the parent. If you want a different model, pass
  `--model ...` in the spawn args.
- **Token cost.** Each call spends a full context window worth of
  tokens. Don't loop this in a tight cycle.
- **Cancellation.** The `signal` passed to `execute()` is forwarded to
  `spawn`; canceling the parent turn kills the child process tree.
