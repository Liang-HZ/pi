"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import AuroraGradient from "../visual/AuroraGradient";
import GradientText from "../visual/GradientText";
import EventReplay from "../replay/EventReplay";
import type { ReplayData } from "../replay/replay-types";

export interface LandingHeroProps {
  previewData: ReplayData;
}

export default function LandingHero({ previewData }: LandingHeroProps) {
  return (
    <section className="relative overflow-hidden">
      <AuroraGradient intensity="medium" />
      <div className="relative mx-auto flex max-w-6xl flex-col items-center px-6 py-24 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface-1/50 px-4 py-1.5 text-sm text-fg-2 backdrop-blur"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-brand-500" />
          基于 pi-mono 的 agent 框架自学站
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1 }}
          className="mb-6 max-w-4xl text-6xl font-bold font-display leading-tight md:text-7xl"
        >
          Master <GradientText from="#a5b4fc" to="#22d3ee">Agent</GradientText>
          <br />
          Frameworks
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mb-10 max-w-2xl text-xl text-fg-2"
        >
          Learn pi-mono inside-out, then build, extend, or compose your own.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="mb-16 flex flex-wrap items-center justify-center gap-3"
        >
          <Link
            href="/concepts"
            className="rounded-xl bg-brand-500 px-6 py-3 text-base font-medium text-white shadow-[0_0_24px_rgba(99,102,241,0.5)] transition-transform hover:scale-105 hover:bg-brand-600"
          >
            Start Learning →
          </Link>
          <Link
            href="https://github.com/badlogic/pi-mono"
            target="_blank"
            className="rounded-xl border border-surface-border bg-surface-1 px-6 py-3 text-base font-medium hover:bg-surface-2"
          >
            Browse Source
          </Link>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.7 }}
          className="w-full max-w-4xl"
        >
          <p className="mb-3 text-sm text-fg-3">
            ▶ 一次完整 agent turn —— 在你眼前展开
          </p>
          <EventReplay data={previewData} autoPlay />
        </motion.div>
      </div>
    </section>
  );
}
