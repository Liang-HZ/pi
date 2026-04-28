---
name: git-helper
description: Inspect a git working tree and recent history before proposing changes. Use when the user asks "what's the state of this repo", before drafting commit messages, or any time you want to ground the next step in actual git output rather than memory.
license: MIT
auto_load: true
---

# Git Helper

A short, predictable workflow for getting your bearings inside a git
repository. Run these commands in order; stop early as soon as the user's
request is answered.

## When to use

- The user asks "what changed", "what's dirty", "what did we ship", or
  similar inspection questions.
- You're about to write a commit message and need the diff in hand.
- You need to compare the current branch against `main` before merging.
- You're entering a repo for the first time in this session.

## Quick status

```bash
git status --short --branch
```

Look for:

- Branch name + tracking arrow (`## main...origin/main`).
- `M `/` M`/`A `/`??` prefixes — staged, unstaged, untracked.

## Recent history

```bash
git log --oneline -n 20
```

For author/date context:

```bash
git log --pretty=format:'%h %ad %s' --date=short -n 10
```

## Diff against main

```bash
git diff main..HEAD --stat
git diff main..HEAD
```

If `main` doesn't exist locally, fall back to the default remote branch:

```bash
git symbolic-ref --short refs/remotes/origin/HEAD
# e.g. origin/main — strip the prefix and substitute above
```

## Staged vs unstaged

```bash
git diff --cached     # what would be committed
git diff              # what's still in the working tree
```

## What's the upstream doing?

```bash
git fetch --all --prune
git log --oneline HEAD..@{u}      # commits on upstream not in HEAD
git log --oneline @{u}..HEAD      # commits ahead of upstream
```

## Output discipline

- Always show the user the **command** plus the **first 20 lines** of
  output. Truncate longer diffs and offer to expand on request.
- Do not run write operations (`commit`, `push`, `reset`, `checkout`)
  from this skill. Hand control back to the user once you've reported.
