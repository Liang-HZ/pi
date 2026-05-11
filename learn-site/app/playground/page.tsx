import path from "node:path";
import { loadReplay } from "@/components/replay/replay-loader";
import EventReplay from "@/components/replay/EventReplay";
import TopBar from "@/components/nav/TopBar";

export default async function PlaygroundPage() {
  const data = await loadReplay(
    path.resolve(process.cwd(), "replays", "01-anthropic-text-stream.replay.json")
  );

  return (
    <>
      <TopBar />
      <main id="main-content" className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="mb-3 text-4xl font-bold font-display">Event Replay Playground</h1>
        <p className="mb-8 text-fg-2">
          Watch a real agent turn unfold event by event. Press space to play/pause, ← → to step.
        </p>
        <EventReplay data={data} />
      </main>
    </>
  );
}
