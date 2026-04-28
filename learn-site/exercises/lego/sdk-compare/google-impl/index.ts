/**
 * sdk-compare/google-impl — Google GenAI SDK (Gemini-native)
 *
 * Task: read README.md from cwd, summarize in 2 sentences.
 * Tool: read_readme()
 *
 * NOTE: We use `@google/genai`, the supported successor to the deprecated
 * `@google/generative-ai`. Same family ("Google ADK / GenAI"); fresh API.
 *
 * For Gemini-native use, this SDK targets `generativelanguage.googleapis.com`
 * directly. To use it with an OpenAI-compatible endpoint instead, point the
 * `openai` SDK at `https://generativelanguage.googleapis.com/v1beta/openai/`
 * via OPENAI_BASE_URL — but you'd lose the native multimodal / thinking parts.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { GoogleGenAI, Type, type FunctionDeclaration } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// 1. Declare the tool. No execute() — Gemini hands you a FunctionCall and
//    you dispatch yourself.
const readReadmeDecl: FunctionDeclaration = {
  name: "read_readme",
  description: "Read README.md from the current working directory.",
  parameters: { type: Type.OBJECT, properties: {}, required: [] },
};

const tools = [{ functionDeclarations: [readReadmeDecl] }];
const model = "gemini-2.5-flash";
const systemInstruction =
  "You read READMEs and summarize them. Always call read_readme first, then write a 2-sentence summary.";

// 2. First turn: send the prompt.
const contents: any[] = [
  { role: "user", parts: [{ text: "Read the README in this folder and summarize it in 2 sentences." }] },
];

let response = await ai.models.generateContent({
  model,
  contents,
  config: { systemInstruction, tools },
});

// 3. Manual tool-calling loop. Cap at 4 turns to avoid runaway.
for (let step = 0; step < 4 && response.functionCalls && response.functionCalls.length; step++) {
  // Append the assistant turn (with the function calls) to history.
  contents.push({ role: "model", parts: response.candidates![0].content!.parts });

  const responseParts: any[] = [];
  for (const call of response.functionCalls) {
    process.stdout.write(`\n[google] tool: ${call.name}\n`);
    let result: unknown;
    try {
      if (call.name === "read_readme") {
        const text = await readFile(join(process.cwd(), "README.md"), "utf8");
        result = { text, bytes: text.length };
      } else {
        result = { error: `Unknown tool: ${call.name}` };
      }
    } catch (err) {
      result = { error: (err as Error).message };
    }
    responseParts.push({
      functionResponse: { name: call.name!, response: { result } },
    });
  }

  // Send the function results as the next user turn.
  contents.push({ role: "user", parts: responseParts });
  response = await ai.models.generateContent({
    model,
    contents,
    config: { systemInstruction, tools },
  });
}

process.stdout.write((response.text ?? "") + "\n");
