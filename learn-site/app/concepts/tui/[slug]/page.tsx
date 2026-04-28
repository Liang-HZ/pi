import { renderConceptPage } from "@/lib/concept-page";

const SLUGS = ["5-1-diff-rendering", "5-2-components", "5-3-keybindings"];

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUGS.includes(slug)) {
    throw new Error(`Unknown slug: ${slug}`);
  }
  return await renderConceptPage(`concepts/tui/${slug}.mdx`);
}
