# Step 7 — Wrap mini-pi in pi-tui

Final step of the mini-pi track. Same agent loop as step 6, but with a real terminal UI: scrolling history above, input box below, ⌃C aborts.

## What it adds vs step 6

- `ProcessTerminal + TUI` from `@mariozechner/pi-tui` — the differential renderer
- A scrolling `Container` for event history
- An `Editor` at the bottom for input
- An `AbortController` plumbed through `streamSimple` so ⌃C cancels mid-stream

The agent code itself is mostly unchanged — only `emit()` and the abort signal handling differ. The pi-tui side is ~100 lines on top.

## Run

```bash
cd learn-site/exercises/mini-pi/step-7-tui
cp ../../../.env.example .env   # then edit .env
npm install
npm start
```

Then type prompts in the input box at the bottom, Enter to submit. ⌃C aborts the current run; press again to quit.

## What you should see

A two-pane terminal layout:
- Top: scrolling event log (text deltas, tool calls, results)
- Bottom: input editor with cursor

The display redraws differentially — only changed lines are repainted. That's pi-tui's `doRender` strategy from §5.1.

## Where to go next

You now have a ~300 line agent with sandbox, tasks, and a terminal UI. The real `pi` (`packages/coding-agent`) is 41k lines — it adds session persistence, hooks, skills, sub-agents, memory, and a lot more polish. The exercises in `extend-pi` show you how to add capabilities to the real `pi` instead of building from scratch.
