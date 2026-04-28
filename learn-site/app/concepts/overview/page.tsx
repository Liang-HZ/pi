import path from "node:path";
import TopBar from "@/components/nav/TopBar";
import ChapterHero from "@/components/hero/ChapterHero";
import EventReplay from "@/components/replay/EventReplay";
import { loadReplay } from "@/components/replay/replay-loader";
import { loadMDX } from "@/lib/mdx";

interface FM {
  title: string;
  badge: string;
  subtitle?: string;
  accentFrom?: string;
  accentTo?: string;
  [key: string]: unknown;
}

export default async function OverviewPage() {
  const previewData = await loadReplay(
    path.resolve(process.cwd(), "replays", "01-anthropic-text-stream.replay.json")
  );

  const components = {
    EventReplay: () => <EventReplay data={previewData} />,
  };

  const { content, frontmatter } = await loadMDX<FM>("concepts/overview.mdx", components);

  return (
    <>
      <TopBar />
      <ChapterHero
        badge={frontmatter.badge}
        title={frontmatter.title}
        subtitle={frontmatter.subtitle}
        accent={
          frontmatter.accentFrom && frontmatter.accentTo
            ? { from: frontmatter.accentFrom, to: frontmatter.accentTo }
            : undefined
        }
      />
      <article className="prose-content mx-auto max-w-3xl px-6 py-12 text-fg-1">
        {content}
      </article>
    </>
  );
}
