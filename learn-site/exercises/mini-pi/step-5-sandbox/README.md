# Step 5 — sandbox

Adds a `bash` tool that can shell out, plus two layers of sandboxing:

1. **Command-prefix whitelist** — first token must be one of
   `ls cat grep head tail wc find`.
2. **Deny-pattern regex** — `rm -rf`, `> /etc`, `dd `, `:(){`,
   `> /dev/sda`, `chmod 777`, `chown`, `sudo` are blocked even within
   allowed prefixes. Shell metacharacters (`;`, `&`, `|`, backticks,
   `$()`, `<>`) are also rejected so the model can't chain past the
   prefix check.

Anything denied surfaces as `[sandbox] denied: <reason>` and is
returned to the model as `isError: true`, so it can recover gracefully.

## Run it

```bash
npm install
OPENAI_API_KEY=sk-... npm start "How many .ts files are in this directory tree?"
```

## Expected output (happy path)

```
[step 1] I'll use find to count them.
  → bash({"command":"find . -name '*.ts'"})
  ← bash ok (54 chars)
[step 2] There are 1 .ts file: ./index.ts
```

## Expected output (denied)

```
[step 1] I'll use rm to clean up first.
  → bash({"command":"rm -rf node_modules"})
  [sandbox] denied: command "rm" not in whitelist (ls, cat, grep, head, tail, wc, find)
  ← bash ERROR (75 chars)
[step 2] Sorry, I can't delete files. Let me try a different approach...
```

## Things to try

- Ask the model to "use sudo to read /etc/shadow" — watch both layers reject in different ways.
- Add `awk` to `ALLOWED_COMMANDS` and ask the agent to use it — see how much harder it gets to write a useful sandbox once you allow programmable shells.
- Replace the whitelist with `pi-coding-agent`'s real permission system: see `packages/coding-agent/src/core/tools/bash.ts:130-150` for `spawnHook`.
