# extend-pi · skill

A **skill** is a markdown directory that the agent loads on demand —
**not** a TypeScript extension. There's no `package.json`, no
`index.ts`, no compile step. Pi reads the YAML frontmatter, surfaces
the description in the system prompt, and the model decides when to
load the body.

This scaffold ships one skill: `git-helper`, a read-only workflow for
inspecting a git repo before making changes.

## Install

Pick one location:

```bash
# Global (every project):
mkdir -p ~/.pi/agent/skills
cp -r git-helper ~/.pi/agent/skills/git-helper

# Project-local (just this repo):
mkdir -p .pi/skills
cp -r git-helper .pi/skills/git-helper
```

Discovery rules (from `packages/coding-agent/docs/skills.md`):

- `~/.pi/agent/skills/` and `~/.agents/skills/` — global.
- `.pi/skills/` and `.agents/skills/` (walked up from cwd to git root)
  — project-local.
- Each subdirectory containing `SKILL.md` is a skill.

## Test

Restart `pi` (skills are loaded at session start). Then:

```
> /skill:git-helper
```

…to force-load it. Or just ask:

```
What's the state of this repo and what did we ship in the last
five commits?
```

## Expected behavior

- The agent runs `git status --short --branch` and `git log --oneline
  -n 5` (or similar), reports concisely, and stops.
- It does **not** mutate the working tree (no `commit`, `push`,
  `reset`, `checkout`).

## Frontmatter notes

- `name` must match the parent directory name (`git-helper`).
- `description` determines when the model auto-loads the skill — keep
  it specific.
- `auto_load: true` is a hint we use locally; pi treats unknown fields
  as ignored. To force *only* explicit `/skill:` invocation, use
  `disable-model-invocation: true` instead.
