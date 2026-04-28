import type { TOCItem } from "@/components/nav/TOC";

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`~!@#$%^&*()_=+\[\]{}|\\;:'",.<>/?]/g, "")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function extractToc(markdown: string): TOCItem[] {
  const items: TOCItem[] = [];
  const lines = markdown.split("\n");
  let inFence = false;
  for (const line of lines) {
    if (line.startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(##+)\s+(.+?)\s*$/);
    if (!m) continue;
    const level = m[1].length;
    if (level < 2 || level > 6) continue;
    const text = m[2].replace(/[*_`]/g, "").trim();
    items.push({ id: slugify(text), text, level });
  }
  return items;
}
