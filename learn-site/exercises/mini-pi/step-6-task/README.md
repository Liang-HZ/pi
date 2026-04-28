# Step 6 — task management

Adds three tools — `task_add`, `task_list`, `task_complete` — backed by
an in-memory store, plus a system prompt that pushes the model to
**plan first, execute second**:

1. break the request into 2-5 tasks via `task_add`,
2. inspect the plan via `task_list`,
3. execute tasks one at a time using `read_file` / `list_files` / `bash`,
4. mark each one done via `task_complete`,
5. summarize when the list is fully checked off.

Trivial single-step asks ("read foo.txt") still skip the plan.

## Run it

```bash
npm install
OPENAI_API_KEY=sk-... npm start "Help me write a python script that lists all .py files and their line counts. Break this into tasks first, then execute."
```

## Expected output

```
[step 1]
  → task_add({"title":"List all .py files in the project"})
  ← task_add ok "added task 1: List all .py files in the project"
  → task_add({"title":"Count lines in each file"})
  ← task_add ok "added task 2: Count lines in each file"
  → task_add({"title":"Draft a Python script that does both"})
  ← task_add ok "added task 3: Draft a Python script that does both"

[step 2]
  → task_list({})
  ← task_list ok "[ ] 1. List all .py files...\n[ ] 2. Count lines...\n[ ] 3. Draft..."

[step 3] Starting task 1.
  → bash({"command":"find . -name '*.py'"})
  ← bash ok "exit=0\n--- stdout ---\n./scripts/build.py\n./tests/test_main.py\n…"
  → task_complete({"id":1})

... (continues through tasks 2 and 3)

[final task list]
[x] 1. List all .py files in the project
[x] 2. Count lines in each file
[x] 3. Draft a Python script that does both
```

## Things to try

- Comment out the `task_*` tools and re-run the same prompt — watch the model lose track of progress on long tasks.
- Persist the `TaskStore` to disk between runs (`fs.writeFileSync('tasks.json', ...)`) — that's a 10-line preview of pi-coding-agent's session-entry persistence.
- Add a fourth tool `task_clear` and observe whether the model uses it sensibly. Tools with destructive semantics should be rare.
