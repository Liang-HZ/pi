// Step 6 — task management.
//
// We add an in-memory task list and three tools the agent can use to
// manage it: task_add, task_list, task_complete. The system prompt is
// updated to encourage breaking complex requests into tasks first, then
// executing them one by one.
//
// This is the smallest version of the "plan first, then act" pattern:
//   - the task list is a primitive form of working memory
//   - the agent's own tool calls update that memory
//   - re-reading the list each turn keeps it on track even after a
//     long bash output pushes earlier turns out of attention
//
// pi-coding-agent solves the same problem with custom session entries
// (pi.appendEntry) plus the AGENTS.md memory system. Same idea, more
// machinery.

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
import { loadEnv } from "../../_shared/env.js";

// --- task store -------------------------------------------------------

interface Task {
  id: number;
  title: string;
  done: boolean;
}

class TaskStore {
  private nextId = 1;
  private tasks: Task[] = [];

  add(title: string): Task {
    const task: Task = { id: this.nextId++, title, done: false };
    this.tasks.push(task);
    return task;
  }

  complete(id: number): Task | undefined {
    const t = this.tasks.find((x) => x.id === id);
    if (t) t.done = true;
    return t;
  }

  list(): Task[] {
    return this.tasks.slice();
  }

  format(): string {
    if (this.tasks.length === 0) return "(no tasks)";
    return this.tasks
      .map((t) => `${t.done ? "[x]" : "[ ]"} ${t.id}. ${t.title}`)
      .join("\n");
  }
}

const store = new TaskStore();

// --- sandbox (re-used from step 5) ------------------------------------

const ALLOWED_COMMANDS = new Set(["ls", "cat", "grep", "head", "tail", "wc", "find"]);
const DENY_PATTERNS: RegExp[] = [
  /\brm\s+-rf\b/,
  />\s*\/etc\b/,
  /\bdd\s/,
  /:\(\)\{/,
  />\s*\/dev\/sd[a-z]/,
  /\bchmod\s+777\b/,
  /\bchown\b/,
  /\bsudo\b/,
];

function checkSandbox(command: string): { ok: boolean; reason?: string } {
  const trimmed = command.trim();
  if (!trimmed) return { ok: false, reason: "empty command" };
  if (/[;&|`$()<>]/.test(trimmed)) {
    return { ok: false, reason: "shell metacharacters not allowed in sandbox" };
  }
  const first = trimmed.split(/\s+/)[0];
  if (!ALLOWED_COMMANDS.has(first)) {
    return { ok: false, reason: `command "${first}" not in whitelist` };
  }
  for (const pat of DENY_PATTERNS) {
    if (pat.test(trimmed)) return { ok: false, reason: `matches deny pattern ${pat}` };
  }
  return { ok: true };
}

async function runBash(command: string, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("/bin/sh", ["-c", command], { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stdout.on("data", (chunk) => (stdout += chunk.toString()));
    child.stderr.on("data", (chunk) => (stderr += chunk.toString()));
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const tail = stdout.length > 8000 ? stdout.slice(-8000) : stdout;
      const stderrTail = stderr.length > 2000 ? stderr.slice(-2000) : stderr;
      resolve(`exit=${code ?? "?"}\n--- stdout ---\n${tail}${stderrTail ? `\n--- stderr ---\n${stderrTail}` : ""}`);
    });
  });
}

// --- tools ------------------------------------------------------------

interface ToolHandler {
  tool: Tool;
  execute: (args: any) => Promise<string>;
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
      description:
        "Run a sandboxed shell command (ls/cat/grep/head/tail/wc/find only, no pipes or redirects).",
      parameters: Type.Object({
        command: Type.String(),
        timeoutMs: Type.Optional(Type.Number({ default: 5000 })),
      }),
    },
    async execute(args: { command: string; timeoutMs?: number }) {
      const verdict = checkSandbox(args.command);
      if (!verdict.ok) {
        process.stdout.write(`\n  [sandbox] denied: ${verdict.reason}`);
        throw new Error(`[sandbox] denied: ${verdict.reason}`);
      }
      return await runBash(args.command, args.timeoutMs ?? 5000);
    },
  },
  {
    tool: {
      name: "task_add",
      description: "Add a new task to the working list. Returns the task id.",
      parameters: Type.Object({
        title: Type.String({ description: "Short imperative phrase, like 'list .py files'." }),
      }),
    },
    async execute(args: { title: string }) {
      const t = store.add(args.title);
      return `added task ${t.id}: ${t.title}`;
    },
  },
  {
    tool: {
      name: "task_list",
      description: "Return the current task list as a checklist.",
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

// --- agent loop -------------------------------------------------------

const SYSTEM_PROMPT = `You are a careful coding assistant.

For any non-trivial request:
  1. First call task_add one or more times to break the request into 2-5 small tasks.
  2. Then call task_list to confirm the plan.
  3. Then execute each task using read_file / list_files / bash.
  4. After finishing each task, call task_complete with its id.
  5. When the list is fully checked off, summarize the result for the user.

For trivial single-step requests (e.g. "read foo.txt"), skip the task list and just answer.

The bash tool is sandboxed to ls / cat / grep / head / tail / wc / find with no
pipes or redirects. If a command is denied, try a simpler one rather than fighting
the sandbox.`;

interface RunAgentOptions {
  model: Model<"openai-completions">;
  apiKey: string;
  prompt: string;
  maxSteps?: number;
}

async function runAgent(opts: RunAgentOptions): Promise<Message[]> {
  const messages: Message[] = [{ role: "user", content: opts.prompt, timestamp: Date.now() }];
  const toolList = tools.map((h) => h.tool);
  const maxSteps = opts.maxSteps ?? 16;

  for (let step = 0; step < maxSteps; step++) {
    const stream = streamSimple(
      opts.model,
      { systemPrompt: SYSTEM_PROMPT, messages, tools: toolList },
      { apiKey: opts.apiKey },
    );

    process.stdout.write(`\n[step ${step + 1}] `);
    for await (const event of stream) {
      if (event.type === "text_delta") process.stdout.write(event.delta);
      if (event.type === "toolcall_end") {
        process.stdout.write(`\n  → ${event.toolCall.name}(${JSON.stringify(event.toolCall.arguments)})`);
      }
      if (event.type === "error") {
        process.stderr.write(`\n[error] ${event.error.errorMessage ?? "unknown"}\n`);
      }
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
          text = await handler.execute(block.arguments);
        } catch (err) {
          text = err instanceof Error ? err.message : String(err);
          isError = true;
        }
      }
      const preview = text.length > 80 ? `${text.slice(0, 80)}…` : text;
      process.stdout.write(`\n  ← ${block.name} ${isError ? "ERROR" : "ok"} ${JSON.stringify(preview)}`);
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

  process.stdout.write(`\n\n[final task list]\n${store.format()}\n`);
  return messages;
}

async function main() {
  const env = loadEnv();
  const prompt =
    process.argv.slice(2).join(" ") ||
    "Help me write a python script that lists all .py files and their line counts. " +
    "Break this into tasks first, then execute.";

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

  await runAgent({
    model,
    apiKey: env.apiKey,
    prompt,
    maxSteps: 16,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
