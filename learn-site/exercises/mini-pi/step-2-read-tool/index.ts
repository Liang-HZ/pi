// Step 2 — manual one-shot tool handling.
//
// Adds a single `read_file` tool. Streams once. If the assistant emits a
// tool_call, we execute it ourselves, append the toolResult to messages,
// and stream a second time. After two rounds we exit.
//
// This is the "agent loop" with maxSteps=2 and zero abstraction. Step 3
// generalizes the loop; step 5 adds a permission gate.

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

const readFileTool: Tool = {
  name: "read_file",
  description: "Read a UTF-8 text file from the working directory. Returns the file contents.",
  parameters: Type.Object({
    path: Type.String({ description: "Path relative to cwd. Will be resolved against process.cwd()." }),
  }),
};

async function executeRead(args: { path: string }): Promise<string> {
  const abs = path.resolve(process.cwd(), args.path);
  return await fs.readFile(abs, "utf8");
}

async function streamRound(
  model: Model<"openai-completions">,
  apiKey: string,
  messages: Message[],
): Promise<AssistantMessage> {
  const stream = streamSimple(
    model,
    {
      systemPrompt:
        "You are a helpful coding assistant. When the user asks about a file, " +
        "use read_file to read it before answering.",
      messages,
      tools: [readFileTool],
    },
    { apiKey },
  );

  for await (const event of stream) {
    if (event.type === "text_delta") process.stdout.write(event.delta);
    if (event.type === "toolcall_end") {
      process.stdout.write(`\n[tool_call] ${event.toolCall.name}(${JSON.stringify(event.toolCall.arguments)})\n`);
    }
    if (event.type === "error") {
      process.stderr.write(`\n[error] ${event.error.errorMessage ?? "unknown"}\n`);
    }
  }
  return stream.result();
}

async function main() {
  const env = loadEnv();
  const prompt = process.argv.slice(2).join(" ") || "Read package.json and tell me the package name.";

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

  const messages: Message[] = [{ role: "user", content: prompt, timestamp: Date.now() }];

  // Round 1.
  const first = await streamRound(model, env.apiKey, messages);
  messages.push(first);

  const toolCalls = first.content.filter((c) => c.type === "toolCall");
  if (toolCalls.length === 0) {
    process.stdout.write("\n");
    return;
  }

  // Execute every tool call the assistant asked for, append results.
  for (const call of toolCalls) {
    if (call.type !== "toolCall") continue;
    let text: string;
    let isError = false;
    try {
      if (call.name === "read_file") {
        text = await executeRead(call.arguments as { path: string });
      } else {
        text = `unknown tool: ${call.name}`;
        isError = true;
      }
    } catch (err) {
      text = err instanceof Error ? err.message : String(err);
      isError = true;
    }
    process.stdout.write(`[tool_result] ${call.name} ${isError ? "error" : "ok"} (${text.length} chars)\n`);
    messages.push({
      role: "toolResult",
      toolCallId: call.id,
      toolName: call.name,
      content: [{ type: "text", text }],
      isError,
      timestamp: Date.now(),
    });
  }

  // Round 2 — let the model summarize the tool result.
  await streamRound(model, env.apiKey, messages);
  process.stdout.write("\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
