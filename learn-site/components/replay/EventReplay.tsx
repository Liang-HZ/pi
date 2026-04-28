"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createReplayEngine } from "./replay-engine";
import type { ReplayData } from "./replay-types";
import MainStage from "./MainStage";
import Timeline from "./Timeline";
import Controls from "./Controls";
import AnnotationLayer from "./AnnotationLayer";

export interface EventReplayProps {
  data: ReplayData;
  autoPlay?: boolean;
}

export default function EventReplay({ data, autoPlay = false }: EventReplayProps) {
  const engine = useMemo(() => createReplayEngine(data), [data]);
  const [state, setState] = useState(engine.getState());
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => engine.subscribe(setState), [engine]);

  // RAF loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    function tick(now: number) {
      const dt = now - last;
      last = now;
      engine.tick(dt);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  // Auto-play
  useEffect(() => {
    if (autoPlay) engine.play();
  }, [autoPlay, engine]);

  // Keyboard
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!containerRef.current?.contains(document.activeElement) && document.activeElement !== document.body) return;
      if (e.key === " ") {
        e.preventDefault();
        engine.toggle();
      } else if (e.key === "ArrowLeft") {
        engine.stepBackward();
      } else if (e.key === "ArrowRight") {
        engine.stepForward();
      } else if (e.key === "Escape" && fullscreen) {
        setFullscreen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [engine, fullscreen]);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className={
        fullscreen
          ? "fixed inset-0 z-50 flex flex-col gap-4 bg-surface-0/95 p-8 backdrop-blur-2xl"
          : "relative space-y-4 rounded-2xl border border-surface-border bg-surface-0 p-6 outline-none"
      }
    >
      <div className="relative">
        <MainStage currentEvent={state.currentEvent} currentTs={state.currentTs} />
        <AnnotationLayer
          annotations={data.annotations}
          currentTs={state.currentTs}
          visible={showAnnotations}
        />
      </div>
      <Timeline data={data} currentTs={state.currentTs} onSeek={(ts) => engine.seek(ts)} />
      <Controls
        engine={engine}
        showAnnotations={showAnnotations}
        onToggleAnnotations={() => setShowAnnotations((v) => !v)}
        onFullscreen={() => setFullscreen((v) => !v)}
      />
      {fullscreen && (
        <div className="absolute right-6 top-6 text-xs text-fg-3">Press Esc to exit</div>
      )}
    </div>
  );
}
