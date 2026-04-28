# extend-pi · provider

Registers a new model provider **traced-openai** that:

1. Wraps the built-in OpenAI completions stream — no source fork.
2. Adds an `X-Trace-Id` header (UUID v4) on every request.
3. Retries up to 3× on retryable errors (`ECONNRESET`, `fetch failed`,
   429, 5xx) with exponential backoff + jitter.

This shows how to layer behavior onto an existing API by hand-rolling
`streamSimple` and delegating to `streamSimpleOpenAICompletions` from
`@mariozechner/pi-ai`. The same pattern works for `openai-responses`,
`anthropic-messages`, etc.

## Install

```bash
pi -e ./index.ts
```

For persistent install:

```bash
mkdir -p ~/.pi/agent/extensions/traced-openai
cp index.ts package.json ~/.pi/agent/extensions/traced-openai/
( cd ~/.pi/agent/extensions/traced-openai && npm install )
```

Make sure `OPENAI_API_KEY` is set.

## Test

```bash
pi --list-models | grep traced
# Expect: traced-openai/gpt-4o-mini
pi --model traced-openai/gpt-4o-mini -p "Reply with the word OK and nothing else."
```

## Expected behavior

- `traced-openai/gpt-4o-mini` shows up in `pi --list-models`.
- Each request carries an `X-Trace-Id: <uuid>` header (verify with a
  proxy or tcpdump if you want to be thorough).
- A simulated transient failure (e.g. drop the network for a second
  during a request) is retried instead of bubbling up.

## Notes

- Provider registrations from the factory are queued and flushed in
  `ExtensionRunner.bindCore()` (`packages/coding-agent/src/core/extensions/runner.ts:278-313`).
- The `streamSimple` signature is `(model, context, options) =>
  AssistantMessageEventStream`. The wrapping pattern is: create a new
  stream, drive the inner one, push events.
