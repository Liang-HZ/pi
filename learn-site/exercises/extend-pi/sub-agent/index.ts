/**
 * frontend_review — sub-agent pattern.
 *
 * Registers a normal `pi.registerTool` whose `execute()` spawns a child
 * `pi --mode json` process with a focused system prompt. Use this when
 * the parent agent wants a second opinion on a UI change.
 *
 * IMPORTANT: this is a *pattern*, not a first-class API. There is no
 * `pi.registerSubAgent`. The child process inherits the same model
 * config / API keys via env. We pipe the child's structured JSON output
 * back as the tool result.
 *
 * Reference implementation lives at
 * packages/coding-agent/examples/extensions/subagent/index.ts (much
 * richer: parallel tasks, chained tasks, status streaming).
 */

import { spawn } from "node:child_process";
import { defineTool, type ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";

const FRONTEND_REVIEW_PROMPT = `You are a senior frontend reviewer.
Look at the provided code/diff and produce a focused critique:
  - Visual correctness (spacing, alignment, contrast, hierarchy)
  - Responsive layout risk (mobile, narrow viewports)
  - Accessibility issues (ARIA, color contrast, focus order)
  - Any "AI slop" patterns (over-rounded, over-shadowed, redundant icons)
Return findings as bullet points. Be specific and short.`;

interface JsonAssistantMessage {
	type: "message";
	role: "assistant";
	content: Array<{ type: "text"; text: string } | { type: string }>;
}

function extractAssistantText(stdout: string): string {
	const parts: string[] = [];
	for (const line of stdout.split("\n")) {
		const trimmed = line.trim();
		if (!trimmed) continue;
		try {
			const parsed = JSON.parse(trimmed) as JsonAssistantMessage;
			if (parsed?.type === "message" && parsed.role === "assistant" && Array.isArray(parsed.content)) {
				for (const block of parsed.content) {
					if (block && (block as { type: string }).type === "text") {
						parts.push((block as { type: "text"; text: string }).text);
					}
				}
			}
		} catch {
			// json mode emits one event per line — non-JSON lines are noise
		}
	}
	return parts.join("\n").trim();
}

const frontendReviewTool = defineTool({
	name: "frontend_review",
	label: "Frontend Review",
	description:
		"Spawn a child pi agent with a frontend-reviewer system prompt to get a second opinion on a UI change. Pass a path or a code snippet via `target`.",
	parameters: Type.Object({
		target: Type.String({
			description: "Path to a file/directory to review, or a raw code snippet pasted inline.",
		}),
		notes: Type.Optional(
			Type.String({ description: "Extra context for the reviewer (e.g. 'focus on spacing')." }),
		),
	}),
	async execute(_id, { target, notes }, signal) {
		const userPrompt = [
			`Review the following: ${target}`,
			notes ? `\nReviewer notes: ${notes}` : "",
		].join("");

		return await new Promise((resolve) => {
			const child = spawn(
				"pi",
				["--mode", "json", "--system-prompt", FRONTEND_REVIEW_PROMPT, "-p", userPrompt],
				{ signal, env: process.env },
			);
			let stdout = "";
			let stderr = "";
			child.stdout.on("data", (b: Buffer) => {
				stdout += b.toString();
			});
			child.stderr.on("data", (b: Buffer) => {
				stderr += b.toString();
			});
			child.on("error", (err) => {
				resolve({
					content: [{ type: "text", text: `frontend_review failed to spawn: ${err.message}` }],
					details: { code: -1 },
					isError: true,
				});
			});
			child.on("close", (code) => {
				if (code !== 0) {
					resolve({
						content: [
							{
								type: "text",
								text: `frontend_review child exited with code ${code}\nstderr:\n${stderr.trim()}`,
							},
						],
						details: { code: code ?? -1 },
						isError: true,
					});
					return;
				}
				const text = extractAssistantText(stdout) || "(no review produced)";
				resolve({
					content: [{ type: "text", text }],
					details: { code: 0, bytes: stdout.length },
				});
			});
		});
	},
});

export default function (pi: ExtensionAPI) {
	pi.registerTool(frontendReviewTool);
}
