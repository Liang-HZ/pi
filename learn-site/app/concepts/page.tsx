import Link from "next/link";
import TopBar from "@/components/nav/TopBar";
import { CONCEPT_NAV } from "@/components/nav/concept-nav";

export default function ConceptsIndex() {
  return (
    <>
      <TopBar />
      <main id="main-content" className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="mb-3 text-5xl font-bold font-display">5 章知识地图</h1>
        <p className="mb-12 max-w-2xl text-lg text-fg-2">
          从 packages/ai 到 tui，每章端到端讲清一个 package；速查页列出全部扩展点。
        </p>
        <div className="space-y-8">
          {CONCEPT_NAV.map((section) => (
            <section key={section.title}>
              <h2 className="mb-3 text-xs font-mono uppercase tracking-wider text-fg-3">{section.title}</h2>
              <ul className="grid gap-2 md:grid-cols-2">
                {section.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="block rounded-xl border border-surface-border bg-surface-1 px-5 py-4 transition-colors hover:bg-surface-2 hover:border-brand-500/40"
                    >
                      <span className="text-fg-1">{item.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
