import path from "node:path";
import fs from "node:fs/promises";
import matter from "gray-matter";
import { loadMDX } from "@/lib/mdx";
import { extractToc } from "@/lib/toc";
import ExerciseLayout from "@/components/content/ExerciseLayout";
import SourceLink from "@/components/source-link/SourceLink";
import EventReplay from "@/components/replay/EventReplay";
import Mermaid from "@/components/content/Mermaid";
import Quiz from "@/components/content/Quiz";
import Diff from "@/components/content/Diff";
import TerminalPlayback from "@/components/content/TerminalPlayback";
import ExtensionPointCard from "@/components/content/ExtensionPointCard";
import ConceptCard from "@/components/visual/ConceptCard";
import { loadReplay } from "@/components/replay/replay-loader";
import type { NavSection } from "@/components/nav/Sidebar";
import type { ReplayData } from "@/components/replay/replay-types";

interface FM extends Record<string, unknown> {
  title: string;
  badge: string;
  subtitle?: string;
  accentFrom?: string;
  accentTo?: string;
  replay?: string;
  prev?: string;
  prevLabel?: string;
  next?: string;
  nextLabel?: string;
}

const REPLAYS = [
  "01-anthropic-text-stream",
  "02-anthropic-stream-detail",
  "03-tool-loop",
  "04-edit-file-session",
  "05-diff-render-frame",
];

export async function renderExercisePage(relMdxPath: string, navSections: NavSection[]) {
  const abs = path.resolve(process.cwd(), "content", relMdxPath);
  const raw = await fs.readFile(abs, "utf8");
  const toc = extractToc(raw);
  const fm = matter(raw).data as FM;

  const replays: Record<string, ReplayData> = {};
  for (const r of REPLAYS) {
    try {
      replays[r] = await loadReplay(path.resolve(process.cwd(), "replays", `${r}.replay.json`));
    } catch {
      /* optional */
    }
  }
  const replayKey = fm.replay ?? "01-anthropic-text-stream";
  const replayData = replays[replayKey] ?? replays["01-anthropic-text-stream"];

  const components = {
    SourceLink,
    EventReplay: () => (replayData ? <EventReplay data={replayData} /> : null),
    Mermaid,
    Quiz,
    Diff,
    TerminalPlayback,
    ExtensionPointCard,
    ConceptCard,
  };

  const { content } = await loadMDX<FM>(relMdxPath, components);

  return (
    <ExerciseLayout
      navSections={navSections}
      toc={toc}
      badge={fm.badge}
      title={fm.title}
      subtitle={fm.subtitle}
      accent={fm.accentFrom && fm.accentTo ? { from: fm.accentFrom, to: fm.accentTo } : undefined}
      prevHref={fm.prev}
      prevLabel={fm.prevLabel}
      nextHref={fm.next}
      nextLabel={fm.nextLabel}
    >
      {content}
    </ExerciseLayout>
  );
}
