/**
 * sdk-compare/vercel-impl — Vercel AI SDK
 *
 * Task: read README.md from cwd, summarize in 2 sentences.
 * Tool: read_readme()
 *
 * Uses generateText with a tools map. The SDK runs the tool-calling loop
 * for you, up to `maxSteps`. Each provider is a separate package
 * (@ai-sdk/openai, @ai-sdk/anthropic, ...).
 *
 * Set OPENAI_BASE_URL to target any OpenAI-compatible endpoint
 * (Together, Groq, Cerebras, vLLM, Ollama, ...).
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { generateText, tool } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { z } from "zod";

const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL, // optional: any OpenAI-compatible host
});

const result = await generateText({
  model: openai("gpt-4o-mini"),
  system:
    "You read READMEs and summarize them. Always call read_readme first, then write a 2-sentence summary.",
  prompt: "Read the README in this folder and summarize it in 2 sentences.",
  // The SDK loops until the model stops emitting tool calls or maxSteps is hit.
  maxSteps: 4,
  tools: {
    read_readme: tool({
      description: "Read README.md from the current working directory.",
      parameters: z.object({}),
      execute: async () => {
        const text = await readFile(join(process.cwd(), "README.md"), "utf8");
        return { text, bytes: text.length };
      },
    }),
  },
  experimental_onToolExecutionStart({ toolCall }) {
    process.stdout.write(`\n[vercel] tool: ${toolCall.toolName}\n`);
  },
});

process.stdout.write(result.text + "\n");
