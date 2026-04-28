# Step 2 — read tool

Adds one tool — `read_file` — and walks through tool handling by hand:
stream once, execute any tool calls, append results, stream a second
time. Exactly two rounds, no loop abstraction.

## Run it

```bash
npm install
OPENAI_API_KEY=sk-... npm start "Read package.json and tell me the dependencies."
```

## Expected output

```
$ npm start "Read package.json and tell me the dependencies."
I'll read the file first.
[tool_call] read_file({"path":"package.json"})
[tool_result] read_file ok (312 chars)
The package depends on @mariozechner/pi-ai (linked locally) and devDeps tsx + @types/node.
```

## Things to try

- Ask about a file that does not exist — watch the model retry or fail gracefully.
- Drop the round-2 stream call and just print the final messages to see what the assistant message looks like with `stopReason: "toolUse"`.
- Ask "read package.json AND README.md" — the model may emit two tool calls in one assistant message, and the loop already handles that.
