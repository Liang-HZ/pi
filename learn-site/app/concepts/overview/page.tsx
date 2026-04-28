import { renderConceptPage } from "@/lib/concept-page";

export default async function OverviewPage() {
  return await renderConceptPage("concepts/overview.mdx");
}
