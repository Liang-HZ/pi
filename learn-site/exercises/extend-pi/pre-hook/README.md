# extend-pi · pre-hook

A `tool_call` event handler that scrubs emails and `sk-*` API keys out
of *every* tool argument before the tool runs. Useful for:

- Keeping secrets out of bash history when the LLM accidentally pastes
  one in.
- Preventing custom tools (HTTP fetchers, log uploaders) from seeing
  raw credentials.

The hook **mutates `event.input` in place**, which is the contract for
the `tool_call` event. Later handlers and the actual tool see the
masked values. To block instead of mutate, return `{ block: true,
reason }`.

## Install

```bash
pi -e ./index.ts
```

## Test prompt

```
Run `bash` with the command: echo "contact ada@example.com with key sk-test123456789012345 please"
```

## Expected behavior

The bash tool's `command` arg comes through as:

```
echo "contact ***@*** with key sk-MASKED please"
```

Verify by looking at the tool-call render row in the TUI — both the
displayed args and the actual stdout should show the masked text.
