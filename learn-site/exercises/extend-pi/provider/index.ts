/**
 * traced-openai — a custom provider that wraps the built-in OpenAI
 * completions stream with:
 *   1. an X-Trace-Id header (random per request)
 *   2. retry-with-jitter on transient failures (network / 5xx-style errors)
 *
 * Note: we don't fork the OpenAI provider source. We just register a new
 * provider name whose `streamSimple` delegates to
 * `streamSimpleOpenAICompletions` with augmented options, and re-streams
 * its events through. On failure, we resubscribe with a backoff.
 *
 * Provider registrations done inside the factory are queued and flushed
 * in ExtensionRunner.bindCore() — see runner.ts:278-313 for the queue
 * flush mechanism. Calls made later (from event handlers) take effect
 * immediately without `/reload`.
 */

import { randomUUID } from "node:crypto";
import {
	type AssistantMessageEventStream,
	type Context,
	createAssistantMessageEventStream,
	type Model,
	type SimpleStreamOptions,
	streamSimpleOpenAICompletions,
} from "@mariozechner/pi-ai";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 400;
const MAX_DELAY_MS = 4000;

function delayWithJitter(attempt: number): Promise<void> {
	const base = Math.min(BASE_DELAY_MS * 2 ** (attempt - 1), MAX_DELAY_MS);
	const jitter = Math.random() * base;
	return new Promise((r) => setTimeout(r, base + jitter));
}

function isRetryable(reason: string | undefined, message: string): boolean {
	if (reason === "error") {
		return /(?:ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|429|5\d\d)/i.test(message);
	}
	return false;
}

function streamTracedOpenAI(
	model: Model<"openai-completions">,
	context: Context,
	options?: SimpleStreamOptions,
): AssistantMessageEventStream {
	const out = createAssistantMessageEventStream();
	const traceId = randomUUID();
	const headers = { ...(options?.headers ?? {}), "X-Trace-Id": traceId };
	const innerOptions: SimpleStreamOptions = { ...options, headers };

	(async () => {
		for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
			let sawError: { reason: string; message: string } | null = null;
			const inner = streamSimpleOpenAICompletions(model, context, innerOptions);
			try {
				for await (const event of inner) {
					if (event.type === "error" && attempt < MAX_ATTEMPTS) {
						const message = (event.error?.errorMessage ?? "") as string;
						if (isRetryable(event.reason, message)) {
							sawError = { reason: event.reason ?? "error", message };
							break; // don't push, try again
						}
					}
					out.push(event);
				}
			} catch (err) {
				sawError = { reason: "error", message: (err as Error).message };
			}

			if (!sawError) {
				out.end();
				return;
			}

			// attempt < MAX_ATTEMPTS — back off and retry
			await delayWithJitter(attempt);
		}
		out.end();
	})();

	return out;
}

export default function (pi: ExtensionAPI) {
	pi.registerProvider("traced-openai", {
		baseUrl: "https://api.openai.com/v1",
		apiKey: "OPENAI_API_KEY",
		api: "openai-completions",
		streamSimple: streamTracedOpenAI,
		models: [
			{
				id: "gpt-4o-mini",
				name: "GPT-4o mini (traced)",
				reasoning: false,
				input: ["text", "image"],
				cost: { input: 0.15, output: 0.6, cacheRead: 0.075, cacheWrite: 0 },
				contextWindow: 128_000,
				maxTokens: 16_384,
			},
		],
	});
}
