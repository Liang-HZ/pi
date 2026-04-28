import { renderConceptPage } from "@/lib/concept-page";

export default async function ExtensionPointsPage() {
  return await renderConceptPage("concepts/extension-points.mdx");
}
