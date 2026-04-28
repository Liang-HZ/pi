/**
 * Argument masking — a pre-event hook on `tool_call` that walks every
 * tool argument and replaces:
 *   - email-like strings        →  ***@***
 *   - "sk-..." API keys         →  sk-MASKED
 *
 * The mutation happens in place on `event.input` so the *real* tool sees
 * the masked args and never logs/uploads the secret. If you only want to
 * scrub for human-visible logs, copy the input first and don't mutate.
 */

import type { ExtensionAPI, ToolCallEvent } from "@mariozechner/pi-coding-agent";

const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const APIKEY_RE = /\bsk-[A-Za-z0-9_-]{16,}\b/g;

function maskString(s: string): string {
	return s.replace(APIKEY_RE, "sk-MASKED").replace(EMAIL_RE, "***@***");
}

function maskValue(v: unknown): unknown {
	if (typeof v === "string") return maskString(v);
	if (Array.isArray(v)) return v.map(maskValue);
	if (v && typeof v === "object") {
		const out: Record<string, unknown> = {};
		for (const [k, val] of Object.entries(v as Record<string, unknown>)) out[k] = maskValue(val);
		return out;
	}
	return v;
}

function maskInPlace(input: Record<string, unknown>) {
	for (const k of Object.keys(input)) {
		input[k] = maskValue(input[k]);
	}
}

export default function (pi: ExtensionAPI) {
	pi.on("tool_call", async (event: ToolCallEvent) => {
		// `event.input` is mutable by contract — see types.ts ToolCallEvent.
		maskInPlace(event.input as Record<string, unknown>);
	});
}
