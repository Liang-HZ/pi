# extend-pi · post-hook

Listens to `message_end` and, if the message is from the assistant,
appends the first non-empty line as a timestamped bullet to
`CHANGELOG.md` in the current working directory.

This pattern shows two things:

1. The closest event to "after assistant message" is `message_end`
   filtered by `event.message.role === "assistant"` (pi does not have
   an `after_assistant_message` event by name).
2. Post-event hooks must never throw — wrap your work in try/catch and
   fall back to `ctx.ui.notify` (when `ctx.hasUI`).

## Install

```bash
pi -e ./index.ts
```

## Test prompt

```
What is 2 + 2? Reply in one short sentence.
```

## Expected behavior

After the assistant replies, a new file `CHANGELOG.md` (or a new line
appended if it already exists) shows up in `cwd`:

```
- 2025-04-28T10:30:11.234Z 2 + 2 equals 4.
```

Try a multi-line answer next — only the first non-empty line gets
recorded, capped at 120 chars.
