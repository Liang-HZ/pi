# Step 3 — tool loop

Wraps the two-round dance from step 2 into a real `runAgent({ tools, prompt, maxSteps })`
function. Adds a second tool (`list_files`) so the model has to choose
which to call first. Keeps streaming until the assistant emits
`stopReason: "stop"` or we hit `maxSteps`.

## Run it

```bash
npm install
OPENAI_API_KEY=sk-... npm start "List files, then read package.json"
```

## Expected output

```
$ npm start "List files, then read package.json"

[step 1] I'll list the files first.
  → list_files({"path":"."})
  ← list_files ok (38 chars)
[step 2] Now I'll read package.json.
  → read_file({"path":"package.json"})
  ← read_file ok (312 chars)
[step 3] The package is named `mini-pi-step-3` and depends on @mariozechner/pi-ai.
```

## Things to try

- Lower `maxSteps` to 1 and ask "list files then read package.json" — watch the loop break before finishing.
- Add a third tool (e.g. `word_count`) and watch the model pick the right one.
- Pipe the output to `wc -l` to count loop iterations.
