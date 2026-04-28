// Step 5 — bash + sandbox.
//
// Adds a `bash` tool that can shell out, gated by two layers:
//
//   1. command-prefix whitelist: the first token of `command` must be in
//      ALLOWED_COMMANDS. This catches "rm -rf /" before anything else.
//   2. deny-pattern regex: even within an allowed prefix we still scan
//      the full command for ":(){:|:&};:" forks, redirects to /etc, dd
//      writes, sudo, etc. Belt and braces.
//
// Anything rejected is reported as an isError tool result with a clear
// "[sandbox] denied: ..." reason, so the model can recover and try
// something else instead of falling over.
//
// This is the minimum viable version of pi-coding-agent's three-layer
// permission system (allow / ask / deny + tool_call extension hook).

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

// --- sandbox ----------------------------------------------------------

const ALLOWED_COMMANDS = new Set([
  "ls",
  "cat",
  "grep",
  "head",
  "tail",
  "wc",
  "find",
]);

const DENY_PATTERNS: RegExp[] = [
  /\brm\s+-rf\b/,
  />\s*\/etc\b/,
  /\bdd\s/,
  /:\(\)\{/, // fork bomb signature
  />\s*\/dev\/sd[a-z]/,
  /\bchmod\s+777\b/,
  /\bchown\b/,
  /\bsudo\b/,
];

interface SandboxResult {
  ok: boolean;
  reason?: string;
}

function checkSandbox(command: string): SandboxResult {
  const trimmed = command.trim();
  if (!trimmed) return { ok: false, reason: "empty command" };

  // Disallow shell metacharacters that would let the model chain past
  // the prefix check. Pipes and redirects to safe places we can't
  // distinguish here, so be strict.
  if (/[;&|`$()<>]/.test(trimmed)) {
    return { ok: false, reason: "shell metacharacters not allowed in sandbox" };
  }

  const first = trimmed.split(/\s+/)[0];
  if (!ALLOWED_COMMANDS.has(first)) {
    return {
      ok: false,
      reason: `command "${first}" not in whitelist (${[...ALLOWED_COMMANDS].join(", ")})`,
    };
  }
  for (const pat of DENY_PATTERNS) {
    if (pat.test(trimmed)) {
      return { ok: false, reason: `matches deny pattern ${pat}` };
    }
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
      const body = `exit=${code ?? "?"}\n--- stdout ---\n${tail}${stderrTail ? `\n--- stderr ---\n${stderrTail}` : ""}`;
      resolve(body);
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
        "Run a shell command. Restricted to ls / cat / grep / head / tail / wc / find. " +
        "No pipes, redirects, or compound commands. Use this for simple inspection.",
      parameters: Type.Object({
        command: Type.String(),
        timeoutMs: Type.Optional(Type.Number({ default: 5000 })),
      }),
    },
    async execute(args: { command: string; timeoutMs?: number }) {
      const verdict = checkSandbox(args.command);
      if (!verdict.ok) {
        const msg = `[sandbox] denied: ${verdict.reason}`;
        process.stdout.write(`\n  ${msg}`);
        // We throw so the loop encodes this as isError — same shape as a
        // real bash failure, lets the model retry with a different
        // command.
        throw new Error(msg);
      }
      return await runBash(args.command, args.timeoutMs ?? 5000);
    },
  },
];

// --- agent loop -------------------------------------------------------

interface RunAgentOptions {
  model: Model<"openai-completions">;
  apiKey: string;
  systemPrompt: string;
  prompt: string;
  maxSteps?: number;
}

async function runAgent(opts: RunAgentOptions): Promise<Message[]> {
  const messages: Message[] = [{ role: "user", content: opts.prompt, timestamp: Date.now() }];
  const toolList = tools.map((h) => h.tool);
  const maxSteps = opts.maxSteps ?? 8;

  for (let step = 0; step < maxSteps; step++) {
    const stream = streamSimple(
      opts.model,
      { systemPrompt: opts.systemPrompt, messages, tools: toolList },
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
      process.stdout.write(`\n  ← ${block.name} ${isError ? "ERROR" : "ok"} (${text.length} chars)`);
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

  return messages;
}

async function main() {
  const env = loadEnv();
  const prompt =
    process.argv.slice(2).join(" ") ||
    "Use bash to count how many .ts files are in the current directory tree.";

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
    systemPrompt:
      "You are a helpful coding assistant. Use bash for shell exploration when read_file / list_files are not enough. " +
      "The bash tool is sandboxed to a small whitelist (ls cat grep head tail wc find) with no pipes or redirects. " +
      "If a command is denied, try a simpler one rather than fighting the sandbox.",
    prompt,
    maxSteps: 8,
  });
  process.stdout.write("\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
