import TopBar from "../nav/TopBar";
import Sidebar, { type NavSection } from "../nav/Sidebar";
import TOC, { type TOCItem } from "../nav/TOC";
import ChapterHero from "../hero/ChapterHero";
import ReadingProgress from "./ReadingProgress";
import { ReactNode } from "react";

export interface ChapterLayoutProps {
  navSections: NavSection[];
  toc: TOCItem[];
  badge: string;
  title: string;
  subtitle?: string;
  accent?: { from: string; to: string };
  children: ReactNode;
}

export default function ChapterLayout({ navSections, toc, badge, title, subtitle, accent, children }: ChapterLayoutProps) {
  return (
    <>
      <TopBar />
      <ReadingProgress />
      <ChapterHero badge={badge} title={title} subtitle={subtitle} accent={accent} />
      <div className="mx-auto flex max-w-[1400px]">
        <Sidebar sections={navSections} />
        <article id="main-content" className="prose-content min-w-0 flex-1 px-6 py-12 text-fg-1">
          {children}
        </article>
        <TOC items={toc} />
      </div>
    </>
  );
}
