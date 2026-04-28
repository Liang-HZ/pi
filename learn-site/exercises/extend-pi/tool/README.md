# extend-pi · tool

A custom `db_query` tool that lets the LLM run read-only SQL against
`~/.pi/notes.sqlite`. The tool is the canonical first thing to write — it
exercises `pi.registerTool`, TypeBox parameter validation, and the
`{ content, details, isError? }` return shape.

## Install

One-shot (no copy):

```bash
pi -e ./index.ts
```

Persistent (loaded for every project):

```bash
mkdir -p ~/.pi/agent/extensions/db-query
cp index.ts ~/.pi/agent/extensions/db-query/index.ts
cp package.json ~/.pi/agent/extensions/db-query/package.json
( cd ~/.pi/agent/extensions/db-query && npm install )
```

> The `better-sqlite3` native module needs `npm install` so it can be
> resolved by the loader. The `pi -e` flag works too as long as the dep
> tree is reachable from the file's directory.

## Test prompt

After loading, start `pi` and ask:

```
Insert two rows into notes (topic="extensions", body="trying db_query")
and (topic="extensions", body="second note"), then count rows where
topic = 'extensions' using the db_query tool.
```

(Pi will use `bash` to insert with `sqlite3 ~/.pi/notes.sqlite '...'` and
then call `db_query` for the SELECT — it can't write through `db_query`
because of the SELECT-only guard.)

## Expected behavior

- `db_query` shows up in `/help` under "Custom tools".
- A SELECT call returns the rows as pretty-printed JSON in the result
  body, plus `details: { sql, rowCount }`.
- Any non-SELECT statement returns `isError: true` with the message
  `Only SELECT statements are permitted by db_query.`
