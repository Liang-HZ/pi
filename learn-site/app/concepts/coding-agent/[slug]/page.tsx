import { renderConceptPage } from "@/lib/concept-page";

const SLUGS = ["4-1-builtin-tools", "4-2-session", "4-3-extensions", "4-4-cli-bootstrap"];

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUGS.includes(slug)) {
    throw new Error(`Unknown slug: ${slug}`);
  }
  return await renderConceptPage(`concepts/coding-agent/${slug}.mdx`);
}
