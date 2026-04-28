import { createHighlighter, type Highlighter } from "shiki";

let highlighterPromise: Promise<Highlighter> | null = null;

export async function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: ["github-dark-default", "github-light-default"],
      langs: ["typescript", "tsx", "javascript", "jsx", "json", "markdown", "bash", "css", "html", "yaml"],
    });
  }
  return highlighterPromise;
}
