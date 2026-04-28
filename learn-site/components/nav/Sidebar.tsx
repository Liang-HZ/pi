"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavSection {
  title: string;
  items: { label: string; href: string }[];
}

export interface SidebarProps {
  sections: NavSection[];
}

export default function Sidebar({ sections }: SidebarProps) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-72 shrink-0 overflow-y-auto border-r border-surface-border bg-surface-0 px-4 py-6 lg:block">
      {sections.map((section) => (
        <div key={section.title} className="mb-6">
          <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-fg-3">
            {section.title}
          </h3>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`relative block rounded-lg px-3 py-1.5 text-sm transition-colors ${
                      active ? "bg-surface-2 text-fg-1" : "text-fg-2 hover:bg-surface-1"
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-brand-500" />
                    )}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </aside>
  );
}
