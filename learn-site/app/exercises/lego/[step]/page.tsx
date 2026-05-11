import { renderExercisePage } from "@/lib/exercise-page";
import { LEGO_NAV } from "@/components/nav/exercise-nav";

const SLUGS = ["ai-only","vertical-agent","sdk-compare"];

export function generateStaticParams() {
  return SLUGS.map((step) => ({ step }));
}

export default async function Page({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  if (!SLUGS.includes(step)) throw new Error(`Unknown step: ${step}`);
  return await renderExercisePage(`exercises/lego/${step}.mdx`, LEGO_NAV);
}
