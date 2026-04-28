import AuroraGradient from "../visual/AuroraGradient";
import GradientText from "../visual/GradientText";

export interface ChapterHeroProps {
  badge: string;
  title: string;
  subtitle?: string;
  accent?: { from: string; to: string };
}

export default function ChapterHero({ badge, title, subtitle, accent }: ChapterHeroProps) {
  const from = accent?.from ?? "#a5b4fc";
  const to = accent?.to ?? "#22d3ee";
  return (
    <header className="relative overflow-hidden border-b border-surface-border">
      <AuroraGradient intensity="low" />
      <div className="relative mx-auto max-w-4xl px-6 py-16">
        <div className="mb-3 inline-block rounded-full border border-surface-border bg-surface-1/60 px-3 py-1 text-xs font-mono backdrop-blur">
          {badge}
        </div>
        <h1 className="text-5xl font-bold font-display leading-tight md:text-6xl">
          <GradientText from={from} to={to}>
            {title}
          </GradientText>
        </h1>
        {subtitle ? <p className="mt-4 max-w-2xl text-lg text-fg-2">{subtitle}</p> : null}
      </div>
    </header>
  );
}
