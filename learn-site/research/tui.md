# packages/tui — Research Notes

## §5.1 差分渲染

### Plain-English summary

`pi-tui` doesn't keep a real cell-grid back-buffer. Each render cycle every component returns an array of strings (one per line); the TUI concatenates them into a flat `newLines: string[]`, which is the "new buffer". The previous frame is kept in `previousLines`. `doRender()` then picks one of three strategies, with all output wrapped in CSI `?2026h … ?2026l` (synchronized output) so the terminal commits the full frame atomically — no flicker.

The three strategies live in `doRender()`:
1. **First render** (`previousLines.length === 0`): just emit every line, no clear (the screen is assumed clean above the cursor).
2. **Full re-render** (`widthChanged`, `heightChanged`, `clearOnShrink`, or first-changed-line is above the previous viewport): emit `\x1b[2J\x1b[H\x1b[3J` and re-paint everything. Width changes always force this because wrapping changes.
3. **Differential update**: walk both arrays to find `firstChanged` and `lastChanged`. Move the cursor up/down to `firstChanged`, then for each changed row emit `\r\x1b[2K<line>` and `\r\n` to the next. Unchanged tails are never re-emitted. If the new buffer is shorter, trailing rows get extra `\x1b[2K` and the cursor steps back.

Before diffing, overlays are composited into `newLines` with `compositeOverlays` / `compositeLineAt`, and a `CURSOR_MARKER` (zero-width APC) is extracted by `extractCursorPosition` so the hardware cursor can be re-positioned afterwards for IME. A defensive `visibleWidth(line) > width` check throws (and writes a crash log) if any component returns an over-wide line.

### SourceLink targets

- `/Users/simplelife/learn_with_ai/pi-mono/packages/tui/src/tui.ts:885-1201` — `TUI.doRender()`, the core differential render driver (strategy selection, diff scan, cursor moves).
- `/Users/simplelife/learn_with_ai/pi-mono/packages/tui/src/tui.ts:915-939` — `fullRender()` inner helper: `\x1b[?2026h` + optional `\x1b[2J\x1b[H\x1b[3J` + write-all + `\x1b[?2026l`.
- `/Users/simplelife/learn_with_ai/pi-mono/packages/tui/src/tui.ts:982-1131` — diff scan and per-line emit loop (`firstChanged`/`lastChanged`, `\x1b[2K`, viewport-aware cursor moves, width-overflow guard).

### Mermaid diagram

```mermaid
sequenceDiagram
    participant App
    participant TUI as TUI.doRender
    participant Tree as Component tree
    participant Term as Terminal

    App->>TUI: requestRender()
    TUI->>Tree: render(width)
    Tree-->>TUI: newLines: string[]
    TUI->>TUI: compositeOverlays(newLines)
    TUI->>TUI: extractCursorPosition()
    alt previousLines empty
        TUI->>Term: \x1b[?2026h + lines + \x1b[?2026l
    else widthChanged or above-viewport
        TUI->>Term: \x1b[?2026h + \x1b[2J\x1b[H\x1b[3J + lines + \x1b[?2026l
    else differential
        TUI->>TUI: scan firstChanged..lastChanged
        TUI->>Term: cursor moves + \x1b[2K + changed lines (synchronized)
    end
    TUI->>TUI: previousLines = newLines
```

### Quiz question

Why does a width change always force a full clear-and-redraw, and what specific escape sequence wraps every frame to make the partial-update path flicker-free?

---

## §5.2 组件模型

### Plain-English summary

Every component obeys one tiny interface (`tui.ts`):

```ts
interface Component {
  render(width: number): string[];
  handleInput?(data: string): void;
  invalidate(): void;
  wantsKeyRelease?: boolean;
}
```

`render(width)` returns lines no wider than `width` — there is no layout engine, no flexbox, no width negotiation. Width flows top-down; each parent decides the child's width and lays children out by simple vertical concatenation.

`Container` is the canonical parent (`tui.ts:178-209`): it just iterates children and `lines.push(...child.render(width))`. `TUI extends Container`, so the whole UI is one tree rooted at `TUI`. `Box` (`components/box.ts`) is the slightly fancier variant: it shrinks `contentWidth = width - paddingX*2`, prepends/appends padding spaces, and runs each line through an optional `bgFn` for full-width backgrounds — and caches the result keyed on `(width, childLines, bgSample)`.

Leaf components like `Text` similarly cache on `(text, width)` and call `wrapTextWithAnsi` to keep ANSI styles intact across wrapped lines. `invalidate()` propagates down the tree so a theme change can drop every cache.

Overlays are not children — they live in `TUI.overlayStack`, are rendered separately at a resolved `(row, col, width, maxHeight)`, then `compositeLineAt` splices them into the base buffer column-by-column. Focus is a single pointer (`focusedComponent`); only the focused component receives `handleInput`. Components implementing `Focusable` emit `CURSOR_MARKER` so TUI can place the hardware cursor for IME.

### SourceLink targets

- `/Users/simplelife/learn_with_ai/pi-mono/packages/tui/src/tui.ts:17-41` — `Component` interface (the entire contract: `render`, `handleInput`, `invalidate`, `wantsKeyRelease`).
- `/Users/simplelife/learn_with_ai/pi-mono/packages/tui/src/tui.ts:178-209` — `Container.render()`, the depth-first concat that turns a tree into `string[]`.
- `/Users/simplelife/learn_with_ai/pi-mono/packages/tui/src/components/box.ts:74-125` — `Box.render()`, showing width-shrink-for-padding, child render, full-width bg apply, and `(width, childLines, bgSample)` cache key.

### Mermaid diagram

```mermaid
flowchart TD
    TUI["TUI (root Container)"] -->|render(termWidth)| C1[Container]
    TUI -->|render(termWidth)| Box
    C1 -->|render(width)| Text
    C1 -->|render(width)| Editor
    Box -->|render(width - 2*padX)| Markdown
    Box -->|render(width - 2*padX)| Loader

    Text --> L1["lines: string[]"]
    Editor --> L2["lines: string[]"]
    Markdown --> L3["lines: string[]"]
    Loader --> L4["lines: string[]"]

    L1 --> Concat[(concat in order)]
    L2 --> Concat
    L3 --> Concat
    L4 --> Concat
    Concat --> Buffer["newLines: string[]"]
    Buffer --> Diff[doRender diff vs previousLines]
```

### Quiz question

Why does `Container.render` only need to concatenate child line arrays — what assumption about each child's output makes vertical-only layout safe, and what runtime check enforces that assumption inside `doRender`?

---

## §5.3 键位绑定

### Plain-English summary

Keypresses ride a four-stage pipeline:

1. **stdin → StdinBuffer** (`stdin-buffer.ts`). Raw stdin chunks may split escape sequences mid-byte. `StdinBuffer.process()` accumulates bytes and only emits whole sequences (CSI / OSC / DCS / APC / SS3) on `'data'`, plus a separate `'paste'` event for bracketed-paste content.
2. **ProcessTerminal** (`terminal.ts:127-168`). Subscribes to that `'data'` event, sniffs once for the Kitty keyboard-protocol response (`\x1b[?<flags>u`) and upgrades to flag-7 mode if seen, otherwise falls back to xterm `modifyOtherKeys`. Everything else is forwarded to `inputHandler` (the TUI).
3. **TUI dispatch** (`tui.ts:518-571`). `handleInput(data)` runs through registered `inputListeners` (consumable filters), eats cell-size responses, handles `Shift+Ctrl+D` debug, drops Kitty key-release events unless the focused component opts in (`wantsKeyRelease`), then delegates to `focusedComponent.handleInput(data)` and triggers `requestRender()`.
4. **Component → action**. The component asks the `KeybindingsManager` (`keybindings.ts`): `kb.matches(data, "tui.editor.cursorLeft")`. The manager looks up the resolved `KeyId[]` for that binding (user override or `TUI_KEYBINDINGS` default) and calls `matchesKey(data, keyId)` from `keys.ts`, which knows about Kitty CSI-u, modifyOtherKeys, and legacy sequences. `TUI_KEYBINDINGS` is the central table mapping action names like `"tui.editor.deleteWordBackward"` to default keys (`["ctrl+w", "alt+backspace"]`), and downstream packages can extend the registry via TypeScript declaration merging.

So bindings are name-based, indirected through a manager, and resolved on every keypress — no global keymap walked by the TUI itself.

### SourceLink targets

- `/Users/simplelife/learn_with_ai/pi-mono/packages/tui/src/tui.ts:518-571` — `TUI.handleInput()`: input-listener chain, cell-size sniffer, debug key, key-release filter, focused-component dispatch.
- `/Users/simplelife/learn_with_ai/pi-mono/packages/tui/src/keybindings.ts:54-134` — `TUI_KEYBINDINGS` table (action-name → default `KeyId[]`) and `KeybindingsManager.matches()` at lines 194-200.
- `/Users/simplelife/learn_with_ai/pi-mono/packages/tui/src/components/editor.ts:527-615` — `Editor.handleInput()`: real consumer pattern — `getKeybindings()` then `kb.matches(data, "tui.editor.…")` cascade, plus bracketed-paste capture and autocomplete forwarding.

### Mermaid diagram

```mermaid
flowchart LR
    Stdin[process.stdin raw bytes] --> Buf[StdinBuffer.process]
    Buf -->|complete sequence| PT[ProcessTerminal data handler]
    Buf -->|paste| PT
    PT -->|Kitty response?| Kitty[setKittyProtocolActive]
    PT --> TUI[TUI.handleInput]
    TUI --> Listeners[inputListeners chain]
    Listeners --> Filter{key release?}
    Filter -->|yes & !wantsKeyRelease| Drop((drop))
    Filter -->|no| Focused[focusedComponent.handleInput]
    Focused --> KB[KeybindingsManager.matches]
    KB --> MK[matchesKey in keys.ts]
    MK -->|true| Action[component action e.g. cursorLeft]
    Action --> RR[TUI.requestRender]
```

### Quiz question

A user types `Ctrl+W` inside the `Editor`. Trace the data path: which module first guarantees the byte sequence is a complete escape sequence, which TUI-level filter could swallow it before the editor sees it, and which two layers of indirection turn the raw bytes into the action `tui.editor.deleteWordBackward`?
