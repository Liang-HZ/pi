/**
 * sdk-compare/pi-impl — pi-ai + pi-agent-core
 *
 * Task: read README.md from cwd, summarize in 2 sentences.
 * Tool: read_readme()
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Agent, type AgentTool } from "@mariozechner/pi-agent-core";
import { getModel, Type } from "@mariozechner/pi-ai";

const readReadme: AgentTool = {
  name: "read_readme",
  label: "Read README",
  description: "Read README.md from the current working directory.",
  parameters: Type.Object({}),
  async execute() {
    const text = await readFile(join(process.cwd(), "README.md"), "utf8");
    return {
      content: [{ type: "text", text }],
      details: { bytes: text.length },
    };
  },
};

const agent = new Agent({
  initialState: {
    systemPrompt:
      "You read READMEs and summarize them. Always call read_readme first, then write a 2-sentence summary.",
    model: getModel("anthropic", "claude-3-5-haiku-20241022"),
    tools: [readReadme],
  },
});

agent.subscribe((event) => {
  if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
    process.stdout.write(event.assistantMessageEvent.delta);
  } else if (event.type === "tool_execution_start") {
    process.stdout.write(`\n[pi] tool: ${event.toolName}\n`);
  } else if (event.type === "agent_end") {
    process.stdout.write("\n");
  }
});

await agent.prompt("Read the README in this folder and summarize it in 2 sentences.");
