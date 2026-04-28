import { renderConceptPage } from "@/lib/concept-page";

const SLUGS = ["3-1-tool-protocol", "3-2-loop", "3-3-state"];

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUGS.includes(slug)) {
    throw new Error(`Unknown slug: ${slug}`);
  }
  return await renderConceptPage(`concepts/agent/${slug}.mdx`);
}
