import { renderExercisePage } from "@/lib/exercise-page";
import { MINI_PI_NAV } from "@/components/nav/exercise-nav";

const SLUGS = ["step-1","step-2","step-3","step-4","step-5","step-6","step-7"];

export function generateStaticParams() {
  return SLUGS.map((step) => ({ step }));
}

export default async function Page({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  if (!SLUGS.includes(step)) throw new Error(`Unknown step: ${step}`);
  return await renderExercisePage(`exercises/mini-pi/${step}.mdx`, MINI_PI_NAV);
}
