# Step 1 — stream

The smallest pi-ai program: one streaming chat call, text deltas printed
to stdout, usage line at the end.

## Run it

```bash
npm install
OPENAI_API_KEY=sk-... npm start "Tell me a joke"
```

## Expected output

```
$ npm start "Tell me a joke"
Why did the developer go broke? Because they used too many cache misses.
[usage] in=27 out=15 total=42
```

## Things to try

- Set `OPENAI_MODEL=gpt-4o` to use a bigger model.
- Set `OPENAI_BASE_URL=https://api.deepseek.com/v1` and `OPENAI_MODEL=deepseek-chat` to swap providers entirely without changing code.
- Replace `text_delta` handling with `console.log(event)` to see the full event protocol.
