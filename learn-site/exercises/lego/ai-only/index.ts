/**
 * lego/ai-only — Express + pi-ai streamSimple
 *
 * Demonstrates that pi-ai is useful as a *provider abstraction* even when you
 * have no agent loop, no tools, no state. Just one HTTP endpoint that takes
 * `{prompt}` and pipes pi-ai's unified event stream out as SSE.
 *
 * Try swapping `getModel("anthropic", ...)` to `getModel("openai", "gpt-4o-mini")`
 * — nothing else changes. That's the whole point of the abstraction.
 */
import express, { type Request, type Response } from "express";
import { getModel, streamSimple, type Context } from "@mariozechner/pi-ai";

const app = express();
app.use(express.json());

// One model definition. Swap provider/model freely; the rest of the file is unchanged.
const model = getModel("anthropic", "claude-3-5-haiku-20241022");

app.post("/chat", async (req: Request, res: Response) => {
  const prompt = String(req.body?.prompt ?? "").trim();
  if (!prompt) {
    res.status(400).json({ error: "prompt required" });
    return;
  }

  // SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  // Cancel pi-ai's stream if the HTTP client disconnects.
  const controller = new AbortController();
  req.on("close", () => controller.abort());

  const ctx: Context = {
    systemPrompt: "You are a concise, friendly assistant.",
    messages: [{ role: "user", content: prompt }],
  };

  try {
    const s = streamSimple(model, ctx, { signal: controller.signal });
    for await (const event of s) {
      // Forward only the events most clients care about. The full 12-variant
      // protocol is documented in packages/ai/src/types.ts.
      switch (event.type) {
        case "text_delta":
          send("delta", { text: event.delta });
          break;
        case "done":
          send("done", { reason: event.reason, usage: event.message.usage });
          break;
        case "error":
          send("error", { reason: event.reason, message: event.error.errorMessage });
          break;
      }
    }
  } catch (err) {
    // streamSimple encodes errors *inside* the stream — this catch only fires
    // for synchronous setup failures (e.g. missing API key).
    send("error", { reason: "error", message: (err as Error).message });
  } finally {
    res.end();
  }
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, model: `${model.provider}/${model.id}` });
});

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, () => {
  console.log(`lego/ai-only listening on http://localhost:${PORT}`);
  console.log(`  POST /chat  { "prompt": "..." }   ->  SSE stream`);
  console.log(`  GET  /health`);
});
