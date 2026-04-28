// Step 4 — same agent, different provider.
//
// The interesting part of this step is NOT the code (it's barely
// different from step 3). It's the README: by changing only
// OPENAI_BASE_URL + OPENAI_MODEL, the exact same loop runs against
// OpenAI, DeepSeek, Together, Ollama, vLLM, or any other
// OpenAI-compatible endpoint. That's the payoff of pi-ai's
// "openai-completions" API + URL-detected compat flags.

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

interface ToolHandler {
  tool: Tool;
  execute: (args: any) => Promise<string>;
}

const tools: ToolHandler[] = [
  {
    tool: {
      name: "read_file",
      description: "Read a UTF-8 text file. Returns the file contents.",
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
];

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
  const maxSteps = opts.maxSteps ?? 6;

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
    "List the files in the current directory, then read package.json and tell me the package name.";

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

  console.log(`[provider] ${env.baseUrl}`);
  console.log(`[model] ${env.model}`);

  await runAgent({
    model,
    apiKey: env.apiKey,
    systemPrompt:
      "You are a helpful coding assistant. Use the provided tools to inspect the workspace before answering.",
    prompt,
    maxSteps: 6,
  });
  process.stdout.write("\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
