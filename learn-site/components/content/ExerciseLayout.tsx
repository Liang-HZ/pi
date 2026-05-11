import TopBar from "../nav/TopBar";
import Sidebar, { type NavSection } from "../nav/Sidebar";
import TOC, { type TOCItem } from "../nav/TOC";
import ChapterHero from "../hero/ChapterHero";
import ReadingProgress from "./ReadingProgress";
import { ReactNode } from "react";

export interface ExerciseLayoutProps {
  navSections: NavSection[];
  toc: TOCItem[];
  badge: string;
  title: string;
  subtitle?: string;
  accent?: { from: string; to: string };
  prevHref?: string;
  prevLabel?: string;
  nextHref?: string;
  nextLabel?: string;
  children: ReactNode;
}

export default function ExerciseLayout({ navSections, toc, badge, title, subtitle, accent, prevHref, prevLabel, nextHref, nextLabel, children }: ExerciseLayoutProps) {
  return (
    <>
      <TopBar />
      <ReadingProgress />
      <ChapterHero badge={badge} title={title} subtitle={subtitle} accent={accent} />
      <div className="mx-auto flex max-w-[1400px]">
        <Sidebar sections={navSections} />
        <article id="main-content" className="prose-content min-w-0 flex-1 px-6 py-12 text-fg-1">
          {children}
          <nav className="mt-16 flex items-center justify-between border-t border-surface-border pt-6">
            {prevHref ? (
              <a href={prevHref} className="text-sm text-fg-2 hover:text-fg-1">← {prevLabel}</a>
            ) : <span />}
            {nextHref ? (
              <a href={nextHref} className="text-sm font-semibold text-brand-400 hover:text-brand-300">{nextLabel} →</a>
            ) : <span />}
          </nav>
        </article>
        <TOC items={toc} />
      </div>
    </>
  );
}
