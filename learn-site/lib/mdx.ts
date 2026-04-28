import fs from "node:fs/promises";
import path from "node:path";
import { compileMDX } from "next-mdx-remote/rsc";
import type { ReactElement } from "react";

export async function loadMDX<TFrontmatter extends Record<string, unknown> = Record<string, unknown>>(
  relPath: string,
  components: Record<string, React.ComponentType<any>>
): Promise<{ content: ReactElement; frontmatter: TFrontmatter }> {
  const abs = path.resolve(process.cwd(), "content", relPath);
  const raw = await fs.readFile(abs, "utf8");
  const { content, frontmatter } = await compileMDX<TFrontmatter>({
    source: raw,
    options: { parseFrontmatter: true, blockJS: false },
    components,
  });
  return { content, frontmatter };
}
