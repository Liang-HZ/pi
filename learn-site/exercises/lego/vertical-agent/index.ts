/**
 * lego/vertical-agent — a "notes" agent built on @mariozechner/pi-agent-core
 *
 * The point: pi-coding-agent is one *vertical* on top of pi-agent-core
 * (focused on filesystem + bash + edit). You can build a different vertical
 * — notes, research, sales, support — by registering different tools and
 * keeping everything else (loop, state, parallel execution, abort plumbing).
 *
 * This agent owns three tools: note_create, note_search, note_link.
 * Storage is a single notes.json in cwd.
 *
 * Run:
 *   ANTHROPIC_API_KEY=... npm start "Make a note titled 'design ideas' with body 'event-driven UI'"
 *   ANTHROPIC_API_KEY=... npm start "Find notes about UI"
 *   ANTHROPIC_API_KEY=... npm start "Link notes 1 and 2"
 */
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { stdin } from "node:process";
import { Agent, type AgentTool } from "@mariozechner/pi-agent-core";
import { getModel, Type } from "@mariozechner/pi-ai";

// ---------- storage ----------

interface Note {
  id: number;
  title: string;
  body: string;
  links: number[];
  createdAt: number;
}

interface Store {
  notes: Note[];
  nextId: number;
}

const STORE_PATH = join(process.cwd(), "notes.json");

async function loadStore(): Promise<Store> {
  if (!existsSync(STORE_PATH)) return { notes: [], nextId: 1 };
  return JSON.parse(await readFile(STORE_PATH, "utf8")) as Store;
}

async function saveStore(store: Store): Promise<void> {
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

// ---------- tools ----------

const noteCreate: AgentTool = {
  name: "note_create",
  label: "Create note",
  description: "Create a new note. Returns the new note's id.",
  parameters: Type.Object({
    title: Type.String({ minLength: 1, description: "Short title" }),
    body: Type.String({ description: "Free-form body / markdown" }),
  }),
  async execute(_id, { title, body }) {
    const store = await loadStore();
    const note: Note = {
      id: store.nextId++,
      title,
      body,
      links: [],
      createdAt: Date.now(),
    };
    store.notes.push(note);
    await saveStore(store);
    return {
      content: [{ type: "text", text: `Created note #${note.id}: "${title}"` }],
      details: { noteId: note.id },
    };
  },
};

const noteSearch: AgentTool = {
  name: "note_search",
  label: "Search notes",
  description:
    "Search notes by case-insensitive substring against title and body. Returns matching ids, titles, and a body snippet.",
  parameters: Type.Object({
    query: Type.String({ minLength: 1 }),
  }),
  async execute(_id, { query }) {
    const store = await loadStore();
    const q = query.toLowerCase();
    const hits = store.notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q),
    );
    if (hits.length === 0) {
      return {
        content: [{ type: "text", text: `No notes match "${query}".` }],
        details: { matches: [] },
      };
    }
    const summary = hits
      .map((n) => `#${n.id} ${n.title} — ${n.body.slice(0, 80).replace(/\s+/g, " ")}`)
      .join("\n");
    return {
      content: [{ type: "text", text: `Found ${hits.length}:\n${summary}` }],
      details: { matches: hits.map((n) => n.id) },
    };
  },
};

const noteLink: AgentTool = {
  name: "note_link",
  label: "Link notes",
  description: "Add a bidirectional link between two existing notes.",
  parameters: Type.Object({
    fromId: Type.Integer({ minimum: 1 }),
    toId: Type.Integer({ minimum: 1 }),
  }),
  async execute(_id, { fromId, toId }) {
    if (fromId === toId) {
      // Throw, don't return — see packages/agent/src/agent-loop.ts:524-559.
      throw new Error("Cannot link a note to itself");
    }
    const store = await loadStore();
    const a = store.notes.find((n) => n.id === fromId);
    const b = store.notes.find((n) => n.id === toId);
    if (!a) throw new Error(`Note #${fromId} not found`);
    if (!b) throw new Error(`Note #${toId} not found`);
    if (!a.links.includes(toId)) a.links.push(toId);
    if (!b.links.includes(fromId)) b.links.push(fromId);
    await saveStore(store);
    return {
      content: [{ type: "text", text: `Linked #${fromId} <-> #${toId}` }],
      details: { fromId, toId },
    };
  },
};

// ---------- agent ----------

const SYSTEM_PROMPT = `You are a notes assistant. The user keeps a personal knowledge base
of notes. You have three tools: note_create, note_search, note_link. Use them to fulfil
the user's request, then briefly confirm what you did. Prefer search before creating
duplicates. When asked to "link X and Y", search to resolve the ids first.`;

const agent = new Agent({
  initialState: {
    systemPrompt: SYSTEM_PROMPT,
    model: getModel("anthropic", "claude-3-5-haiku-20241022"),
    tools: [noteCreate, noteSearch, noteLink],
  },
});

// Stream text + announce tool calls so the user can see what's happening.
agent.subscribe((event) => {
  if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
    process.stdout.write(event.assistantMessageEvent.delta);
  } else if (event.type === "tool_execution_start") {
    process.stdout.write(`\n[tool: ${event.toolName} ${JSON.stringify(event.args)}]\n`);
  } else if (event.type === "tool_execution_end") {
    const text = event.result.content.find((c) => c.type === "text")?.text ?? "";
    process.stdout.write(`[result: ${text}]\n`);
  } else if (event.type === "agent_end") {
    process.stdout.write("\n");
  }
});

async function readStdin(): Promise<string> {
  let buf = "";
  for await (const chunk of stdin) buf += chunk.toString();
  return buf.trim();
}

async function main() {
  const arg = process.argv.slice(2).join(" ").trim();
  const prompt = arg || (stdin.isTTY ? "" : await readStdin());
  if (!prompt) {
    console.error('Usage: npm start "<prompt>"   (or pipe the prompt on stdin)');
    process.exit(1);
  }
  await agent.prompt(prompt);
}

main().catch((err) => {
  console.error("\nFailed:", err);
  process.exit(1);
});
