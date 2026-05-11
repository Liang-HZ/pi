import { renderExercisePage } from "@/lib/exercise-page";
import { EXTEND_PI_NAV } from "@/components/nav/exercise-nav";

const SLUGS = ["tool","pre-hook","post-hook","provider","sub-agent","memory","skill"];

export function generateStaticParams() {
  return SLUGS.map((step) => ({ step }));
}

export default async function Page({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  if (!SLUGS.includes(step)) throw new Error(`Unknown step: ${step}`);
  return await renderExercisePage(`exercises/extend-pi/${step}.mdx`, EXTEND_PI_NAV);
}
