/**
 * Cross-session memory — a PATTERN, not a first-class API.
 *
 * 1. On `before_agent_start`, read ~/.pi/memory/USER.md (if it exists)
 *    and prepend its contents to the system prompt by returning
 *    { systemPrompt: <header + memory + original> }.
 * 2. On `agent_end`, look at the last assistant message and, if it
 *    contains TODO or "remember:" markers, append those lines back
 *    into the same file as new learnings.
 *
 * Pi has no `pi.memory.*` namespace. The "memory" concept is the
 * combination of:
 *   - resource-loader's AGENTS.md walk (auto, project context)
 *   - the `before_agent_start` event's `systemPrompt` return field
 *
 * See packages/coding-agent/src/core/resource-loader.ts:76-112 for the
 * AGENTS.md walk; this extension is the per-user complement.
 */

import { existsSync, mkdirSync } from "node:fs";
import { appendFile, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { AgentEndEvent, ExtensionAPI } from "@mariozechner/pi-coding-agent";

const MEMORY_PATH = join(homedir(), ".pi", "memory", "USER.md");
const HEADER = "# User Memory (~/.pi/memory/USER.md)";

function ensureDir(p: string) {
	if (!existsSync(dirname(p))) mkdirSync(dirname(p), { recursive: true });
}

async function readMemory(): Promise<string | null> {
	try {
		const text = await readFile(MEMORY_PATH, "utf8");
		const trimmed = text.trim();
		return trimmed.length > 0 ? trimmed : null;
	} catch {
		return null;
	}
}

function extractAssistantText(event: AgentEndEvent): string {
	for (let i = event.messages.length - 1; i >= 0; i--) {
		const m = event.messages[i];
		if (m.role !== "assistant") continue;
		const c = m.content;
		if (typeof c === "string") return c;
		if (Array.isArray(c)) {
			return c
				.filter((p): p is { type: "text"; text: string } => p && (p as { type: string }).type === "text")
				.map((p) => p.text)
				.join("\n");
		}
	}
	return "";
}

const LEARNING_RE = /^\s*(?:TODO[:\-]?|remember[:\-])\s*(.+)$/im;

function extractLearnings(text: string): string[] {
	const out: string[] = [];
	for (const line of text.split("\n")) {
		const match = LEARNING_RE.exec(line);
		if (match) out.push(match[1].trim());
	}
	return out;
}

export default function (pi: ExtensionAPI) {
	pi.on("before_agent_start", async (event) => {
		const memory = await readMemory();
		if (!memory) return;
		return {
			systemPrompt: `${HEADER}\n\n${memory}\n\n${event.systemPrompt}`,
		};
	});

	pi.on("agent_end", async (event) => {
		const text = extractAssistantText(event);
		const learnings = extractLearnings(text);
		if (learnings.length === 0) return;
		ensureDir(MEMORY_PATH);
		const stamp = new Date().toISOString();
		const block = `\n<!-- learning ${stamp} -->\n${learnings.map((l) => `- ${l}`).join("\n")}\n`;
		try {
			await appendFile(MEMORY_PATH, block, "utf8");
		} catch {
			// silent — memory is best-effort
		}
	});
}
