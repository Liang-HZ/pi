// Step 7 — wrap the agent loop in a real TUI.
//
// The pieces:
//   - ProcessTerminal + TUI: differential renderer
//   - Container "history": scrolling event log on top
//   - Editor: input box at the bottom, Enter to submit
//   - AbortController: ⌃C cancels the current run
//
// The agent code is mostly the same as step 6, with two changes:
//   1. emit() prints into the TUI Container instead of process.stdout
//   2. signal flows through to streamSimple so abort works mid-stream
//
// What this step is really showing: pi-tui doesn't make you choose a
// component framework — it's just `render(width): string[]` + diff. We
// build a chat surface in ~100 lines because there's no layout engine to
// wrestle with.

import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  streamSimple,
  type AssistantMessage,
  type Message,
  type Model,
  type Tool,
  Type,
} from "@mariozechner/pi-ai";
import {
  Container,
  Editor,
  ProcessTerminal,
  Text,
  TUI,
  type EditorTheme,
} from "@mariozechner/pi-tui";
import { loadEnv } from "../../_shared/env.js";

// --- task store -------------------------------------------------------

class TaskStore {
  private nextId = 1;
  private tasks: { id: number; title: string; done: boolean }[] = [];
  add(title: string) {
    const t = { id: this.nextId++, title, done: false };
    this.tasks.push(t);
    return t;
  }
  complete(id: number) {
    const t = this.tasks.find((x) => x.id === id);
    if (t) t.done = true;
    return t;
  }
  format() {
    if (this.tasks.length === 0) return "(no tasks)";
    return this.tasks.map((t) => `${t.done ? "[x]" : "[ ]"} ${t.id}. ${t.title}`).join("\n");
  }
}

const store = new TaskStore();

// --- sandbox (same as step 5/6) --------------------------------------

const ALLOWED_COMMANDS = new Set(["ls", "cat", "grep", "head", "tail", "wc", "find"]);
const DENY_PATTERNS: RegExp[] = [
  /\brm\s+-rf\b/, />\s*\/etc\b/, /\bdd\s/, /:\(\)\{/,
  />\s*\/dev\/sd[a-z]/, /\bchmod\s+777\b/, /\bchown\b/, /\bsudo\b/,
];

function checkSandbox(command: string): { ok: boolean; reason?: string } {
  const trimmed = command.trim();
  if (!trimmed) return { ok: false, reason: "empty command" };
  if (/[;&|`$()<>]/.test(trimmed)) return { ok: false, reason: "shell metacharacters not allowed" };
  const first = trimmed.split(/\s+/)[0];
  if (!ALLOWED_COMMANDS.has(first)) {
    return { ok: false, reason: `command "${first}" not in whitelist` };
  }
  for (const pat of DENY_PATTERNS) {
    if (pat.test(trimmed)) return { ok: false, reason: `matches deny pattern ${pat}` };
  }
  return { ok: true };
}

async function runBash(command: string, signal: AbortSignal, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("/bin/sh", ["-c", command], { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    const onAbort = () => {
      child.kill("SIGTERM");
      reject(new Error("aborted"));
    };
    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
    child.stdout.on("data", (c) => (stdout += c.toString()));
    child.stderr.on("data", (c) => (stderr += c.toString()));
    child.on("close", (code) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      const tail = stdout.length > 4000 ? stdout.slice(-4000) : stdout;
      const stderrTail = stderr.length > 1000 ? stderr.slice(-1000) : stderr;
      resolve(`exit=${code ?? "?"}\n${tail}${stderrTail ? `\nstderr: ${stderrTail}` : ""}`);
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      reject(err);
    });
  });
}

// --- tools ------------------------------------------------------------

interface ToolHandler {
  tool: Tool;
  execute: (args: any, signal: AbortSignal) => Promise<string>;
}

const tools: ToolHandler[] = [
  {
    tool: {
      name: "read_file",
      description: "Read a UTF-8 text file from cwd.",
      parameters: Type.Object({ path: Type.String() }),
    },
    async execute(args: { path: string }) {
      return await fs.readFile(path.resolve(process.cwd(), args.path), "utf8");
    },
  },
  {
    tool: {
      name: "list_files",
      description: "List files in a directory (non-recursive).",
      parameters: Type.Object({ path: Type.String({ default: "." }) }),
    },
    async execute(args: { path: string }) {
      const entries = await fs.readdir(path.resolve(process.cwd(), args.path), { withFileTypes: true });
      return entries.map((e) => (e.isDirectory() ? `${e.name}/` : e.name)).sort().join("\n");
    },
  },
  {
    tool: {
      name: "bash",
      description: "Run a sandboxed shell command (ls/cat/grep/head/tail/wc/find only).",
      parameters: Type.Object({
        command: Type.String(),
        timeoutMs: Type.Optional(Type.Number({ default: 5000 })),
      }),
    },
    async execute(args: { command: string; timeoutMs?: number }, signal) {
      const v = checkSandbox(args.command);
      if (!v.ok) throw new Error(`[sandbox] denied: ${v.reason}`);
      return await runBash(args.command, signal, args.timeoutMs ?? 5000);
    },
  },
  {
    tool: {
      name: "task_add",
      description: "Add a new task to the working list.",
      parameters: Type.Object({ title: Type.String() }),
    },
    async execute(args: { title: string }) {
      const t = store.add(args.title);
      return `added task ${t.id}: ${t.title}`;
    },
  },
  {
    tool: {
      name: "task_list",
      description: "Return the current task list.",
      parameters: Type.Object({}),
    },
    async execute() {
      return store.format();
    },
  },
  {
    tool: {
      name: "task_complete",
      description: "Mark a task complete by id.",
      parameters: Type.Object({ id: Type.Number() }),
    },
    async execute(args: { id: number }) {
      const t = store.complete(args.id);
      if (!t) throw new Error(`task ${args.id} not found`);
      return `completed task ${t.id}: ${t.title}`;
    },
  },
];

const SYSTEM_PROMPT = `You are mini-pi, a careful coding assistant running inside a TUI.

For non-trivial requests:
  1. task_add to break the work into 2-5 small tasks.
  2. task_list to confirm.
  3. Execute one task at a time using read_file / list_files / bash.
  4. task_complete after each.
  5. Summarize when the list is fully done.

The bash tool is sandboxed (ls/cat/grep/head/tail/wc/find, no pipes/redirects).
Keep tool outputs short and conversational. The user may press Ctrl+C to abort.`;

// --- TUI shell --------------------------------------------------------

const HISTORY_LIMIT = 200;

class History extends Container {
  private lines: Text[] = [];

  push(line: string, prefix = "") {
    const text = prefix ? `${prefix} ${line}` : line;
    const t = new Text(text, 0, 0);
    this.lines.push(t);
    this.addChild(t);
    while (this.lines.length > HISTORY_LIMIT) {
      const removed = this.lines.shift();
      if (removed) this.removeChild(removed);
    }
  }
}

const editorTheme: EditorTheme = {
  borderColor: (s) => `\x1b[2m${s}\x1b[0m`, // dim
  selectList: {
    selectedPrefix: (s) => `\x1b[36m${s}\x1b[0m`,
    selectedText: (s) => `\x1b[36m${s}\x1b[0m`,
    description: (s) => `\x1b[2m${s}\x1b[0m`,
    scrollInfo: (s) => `\x1b[2m${s}\x1b[0m`,
    noMatch: (s) => `\x1b[2m${s}\x1b[0m`,
  },
};

// --- agent --------------------------------------------------------------

interface AgentDeps {
  model: Model<"openai-completions">;
  apiKey: string;
  history: History;
  tui: TUI;
}

async function runAgent(prompt: string, signal: AbortSignal, deps: AgentDeps): Promise<void> {
  const { model, apiKey, history, tui } = deps;
  const messages: Message[] = [{ role: "user", content: prompt, timestamp: Date.now() }];
  const toolList = tools.map((h) => h.tool);
  const maxSteps = 16;

  for (let step = 0; step < maxSteps; step++) {
    if (signal.aborted) {
      history.push("(aborted by user)", "·");
      tui.requestRender();
      return;
    }

    const stream = streamSimple(
      model,
      { systemPrompt: SYSTEM_PROMPT, messages, tools: toolList },
      { apiKey, signal },
    );

    let textBuf = "";
    history.push(`[step ${step + 1}]`, "·");
    tui.requestRender();

    for await (const event of stream) {
      if (event.type === "text_delta") {
        textBuf += event.delta;
        // Flush per-line so the TUI doesn't grow one giant line component.
        const newlineIdx = textBuf.lastIndexOf("\n");
        if (newlineIdx >= 0) {
          for (const line of textBuf.slice(0, newlineIdx).split("\n")) {
            if (line.length > 0) history.push(line);
          }
          textBuf = textBuf.slice(newlineIdx + 1);
          tui.requestRender();
        }
      } else if (event.type === "toolcall_end") {
        if (textBuf) {
          history.push(textBuf);
          textBuf = "";
        }
        history.push(`${event.toolCall.name}(${JSON.stringify(event.toolCall.arguments)})`, "→");
        tui.requestRender();
      } else if (event.type === "error") {
        history.push(event.error.errorMessage ?? "unknown stream error", "!");
        tui.requestRender();
      }
    }
    if (textBuf) {
      history.push(textBuf);
      textBuf = "";
      tui.requestRender();
    }

    const assistant: AssistantMessage = await stream.result();
    messages.push(assistant);

    if (assistant.stopReason !== "toolUse") break;

    for (const block of assistant.content) {
      if (block.type !== "toolCall") continue;
      const handler = tools.find((h) => h.tool.name === block.name);
      let text: string;
      let isError = false;
      if (!handler) {
        text = `unknown tool: ${block.name}`;
        isError = true;
      } else {
        try {
          text = await handler.execute(block.arguments, signal);
        } catch (err) {
          text = err instanceof Error ? err.message : String(err);
          isError = true;
        }
      }
      const preview = text.length > 120 ? `${text.slice(0, 120)}…` : text;
      history.push(`${block.name} ${isError ? "ERROR" : "ok"}  ${preview}`, "←");
      tui.requestRender();
      messages.push({
        role: "toolResult",
        toolCallId: block.id,
        toolName: block.name,
        content: [{ type: "text", text }],
        isError,
        timestamp: Date.now(),
      });
    }
  }

  history.push("(turn complete — type to continue)", "·");
  tui.requestRender();
}

// --- main --------------------------------------------------------------

async function main() {
  const env = loadEnv();
  const model: Model<"openai-completions"> = {
    id: env.model,
    name: env.model,
    api: "openai-completions",
    provider: "openai",
    baseUrl: env.baseUrl,
    reasoning: false,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128_000,
    maxTokens: 4096,
  };

  const terminal = new ProcessTerminal();
  const tui = new TUI(terminal);

  const header = new Text(
    `mini-pi · ${env.baseUrl}  ·  model: ${env.model}  ·  Ctrl+C to abort, type 'exit' to quit`,
    0,
    1,
  );
  const history = new History();
  const editor = new Editor(tui, editorTheme, { paddingX: 0 });

  tui.addChild(header);
  tui.addChild(history);
  tui.addChild(editor);
  tui.setFocus(editor);

  let activeController: AbortController | null = null;
  let busy = false;

  const submit = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (trimmed === "exit" || trimmed === "/exit") {
      tui.stop();
      process.exit(0);
    }
    if (busy) {
      history.push("agent busy — Ctrl+C to abort first", "!");
      tui.requestRender();
      return;
    }
    history.push(trimmed, "you>");
    editor.setText("");
    busy = true;
    activeController = new AbortController();
    try {
      await runAgent(trimmed, activeController.signal, { model, apiKey: env.apiKey, history, tui });
    } catch (err) {
      history.push(err instanceof Error ? err.message : String(err), "!");
    } finally {
      busy = false;
      activeController = null;
      tui.requestRender();
    }
  };

  editor.onSubmit = (text) => {
    void submit(text);
  };

  // Ctrl+C: if a run is in flight, abort it; otherwise quit.
  tui.addInputListener((data) => {
    if (data === "\x03") {
      if (activeController) {
        activeController.abort();
        history.push("(aborting…)", "·");
        tui.requestRender();
        return true;
      }
      tui.stop();
      process.exit(0);
    }
    return false;
  });

  history.push("Welcome to mini-pi. Try: 'list .ts files in this dir' or 'read package.json'.", "·");
  tui.start();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

// Some Editor methods we use rely on these helpers being on the prototype.
// The Editor class exposes setText() in newer pi-tui; if you see a "setText
// is not a function" error, your local pi-tui is older and you need to
// upgrade — npm install will pick up packages/tui/dist via the file: link.
declare module "@mariozechner/pi-tui" {
  interface Editor {
    setText(text: string): void;
  }
}
