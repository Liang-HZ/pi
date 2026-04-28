# mini-pi exercises — shared helpers

Each scaffold under `learn-site/exercises/mini-pi/step-N-<name>/` is a tiny
standalone Node project that builds toward a ~300 line agent on top of
`@mariozechner/pi-ai`. Steps share one helper, `env.ts`, which loads the
OpenAI-compatible credentials every step needs.

## Required env vars

- `OPENAI_API_KEY` — the only required key. Steps will exit with a hint if
  it is missing.
- `OPENAI_BASE_URL` (optional) — defaults to `https://api.openai.com/v1`.
  Step 4 walks through pointing this at DeepSeek, Ollama, or any other
  OpenAI-compatible endpoint.
- `OPENAI_MODEL` (optional) — defaults to `gpt-4o-mini`.

## Running a step

```bash
cd learn-site/exercises/mini-pi/step-1-stream
npm install
npm start "Tell me a joke"
```

Each step's `package.json` references `@mariozechner/pi-ai` (and step 7
adds `@mariozechner/pi-tui`) via a relative `file:` link to the workspace
packages, so you do not need a published version — just a checkout of
this repo.

The full course landing page lives at the root of `learn-site` and links
to every step's `/exercises/mini-pi/step-N` MDX guide.
