import { renderConceptPage } from "@/lib/concept-page";

const SLUGS = ["2-1-event-stream", "2-2-provider-adapter", "2-3-tool-call-norm", "2-4-tokens"];

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUGS.includes(slug)) {
    throw new Error(`Unknown slug: ${slug}`);
  }
  return await renderConceptPage(`concepts/ai/${slug}.mdx`);
}
