/**
 * Changelog — a post-event hook that listens for assistant messages and
 * appends a one-line summary to CHANGELOG.md in the working directory.
 *
 * pi has no `after_assistant_message` event by name — the closest fit is
 * `message_end`, which fires for every message; we filter to role
 * "assistant" and skip empty/streaming-only payloads.
 */

import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import type { ExtensionAPI, MessageEndEvent } from "@mariozechner/pi-coding-agent";

const CHANGELOG = "CHANGELOG.md";

function firstLine(text: string): string {
	for (const raw of text.split("\n")) {
		const t = raw.trim();
		if (t) return t.length > 120 ? `${t.slice(0, 117)}...` : t;
	}
	return "";
}

function extractAssistantText(event: MessageEndEvent): string {
	if (event.message.role !== "assistant") return "";
	const c = event.message.content;
	if (typeof c === "string") return c;
	if (!Array.isArray(c)) return "";
	return c
		.filter((p): p is { type: "text"; text: string } => p && (p as { type: string }).type === "text")
		.map((p) => p.text)
		.join("\n");
}

export default function (pi: ExtensionAPI) {
	pi.on("message_end", async (event, ctx) => {
		const text = extractAssistantText(event);
		const summary = firstLine(text);
		if (!summary) return;

		const stamp = new Date().toISOString();
		const line = `- ${stamp} ${summary}\n`;
		try {
			await appendFile(join(ctx.cwd, CHANGELOG), line, "utf8");
		} catch (err) {
			// Don't crash the agent over a failed log write.
			if (ctx.hasUI) ctx.ui.notify(`changelog hook: ${(err as Error).message}`, "warning");
		}
	});
}
