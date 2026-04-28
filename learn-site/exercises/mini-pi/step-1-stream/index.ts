// Step 1 — the smallest useful pi-ai program.
//
// Build a single OpenAI-compatible streaming chat call. Print text deltas
// as they arrive, then dump the final usage when the stream ends. No
// tools, no loop, no fancy state — just the raw `streamSimple` surface.

import { streamSimple, type Model } from "@mariozechner/pi-ai";
import { loadEnv } from "../../_shared/env.js";

async function main() {
  const env = loadEnv();
  const prompt = process.argv.slice(2).join(" ") || "Say hi in one short line.";

  // We construct a Model<"openai-completions"> by hand so the same code
  // works against any OpenAI-compatible endpoint via OPENAI_BASE_URL.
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

  const stream = streamSimple(
    model,
    {
      systemPrompt: "You are a terse assistant. Reply in one short line.",
      messages: [{ role: "user", content: prompt, timestamp: Date.now() }],
    },
    { apiKey: env.apiKey },
  );

  for await (const event of stream) {
    if (event.type === "text_delta") process.stdout.write(event.delta);
    if (event.type === "error") {
      process.stderr.write(`\n[error] ${event.error.errorMessage ?? "unknown"}\n`);
    }
  }

  const final = await stream.result();
  process.stdout.write("\n");
  console.log(
    `[usage] in=${final.usage.input} out=${final.usage.output} total=${final.usage.totalTokens}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
