# extend-pi · memory

Cross-session memory built on **the two pieces that already exist**:

1. The `before_agent_start` event lets you replace the system prompt.
2. Pi already walks `AGENTS.md`/`CLAUDE.md` from cwd to git root and
   appends them under `# Project Context`
   (`packages/coding-agent/src/core/resource-loader.ts:76-112`).

This extension adds a **per-user** memory file at `~/.pi/memory/USER.md`
that persists across projects and sessions.

## This is a PATTERN, not a first-class API

There is no `pi.memory.*` namespace. "Memory" in pi is just:
- file walks done by the resource loader (project context)
- prompt mutation via `before_agent_start` (your custom layer)

This scaffold is the second one — drop USER-level facts into your
system prompt every turn.

## Behavior

- **On `before_agent_start`**: read `~/.pi/memory/USER.md`. If it has
  content, prepend it to the system prompt under a `# User Memory`
  heading.
- **On `agent_end`**: scan the last assistant message for lines like
  `TODO: ...` or `remember: ...` and append them as new learnings to
  the same file. (Heuristic, intentionally simple.)

## Install

```bash
mkdir -p ~/.pi/memory
echo "# User Memory\n\nI prefer TypeScript over JavaScript." > ~/.pi/memory/USER.md
pi -e ./index.ts
```

## Test prompt

```
Tell me, in one sentence, what language I prefer.
Then say: "remember: the user wants tabs not spaces."
```

## Expected behavior

- The first answer references TypeScript (because the memory file is
  in the system prompt now).
- After the turn ends, `~/.pi/memory/USER.md` has a new block:

```
<!-- learning 2025-04-28T10:30:11.234Z -->
- the user wants tabs not spaces.
```

## Caveats

- The "extract learnings" heuristic is dumb — it only catches TODO/
  remember markers. Real implementations use a follow-up summarization
  call.
- No deduplication. Same learning can land in the file repeatedly.
- The system-prompt prefix is applied *every* turn, so if memory grows
  unbounded, you eat tokens linearly. Trim it occasionally.
