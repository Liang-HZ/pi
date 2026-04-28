import type { NavSection } from "./Sidebar";

export const MINI_PI_NAV: NavSection[] = [
  {
    title: "实操 1 · 手搓 mini-pi",
    items: [
      { label: "Step 1 · 调通 streaming", href: "/exercises/mini-pi/step-1" },
      { label: "Step 2 · 加 read tool", href: "/exercises/mini-pi/step-2" },
      { label: "Step 3 · tool loop", href: "/exercises/mini-pi/step-3" },
      { label: "Step 4 · 换 provider", href: "/exercises/mini-pi/step-4" },
      { label: "Step 5 · 加 sandbox", href: "/exercises/mini-pi/step-5" },
      { label: "Step 6 · 加 task 系统", href: "/exercises/mini-pi/step-6" },
      { label: "Step 7 · 套 pi-tui", href: "/exercises/mini-pi/step-7" },
    ],
  },
];

export const EXTEND_PI_NAV: NavSection[] = [
  {
    title: "实操 2 · 二开 pi",
    items: [
      { label: "1 · 自定义 tool", href: "/exercises/extend-pi/tool" },
      { label: "2 · pre-hook", href: "/exercises/extend-pi/pre-hook" },
      { label: "3 · post-hook", href: "/exercises/extend-pi/post-hook" },
      { label: "4 · 自定义 provider", href: "/exercises/extend-pi/provider" },
      { label: "5 · 自定义 sub-agent", href: "/exercises/extend-pi/sub-agent" },
      { label: "6 · memory 机制", href: "/exercises/extend-pi/memory" },
      { label: "7 · skill 包", href: "/exercises/extend-pi/skill" },
    ],
  },
];

export const LEGO_NAV: NavSection[] = [
  {
    title: "实操 3 · 拼积木",
    items: [
      { label: "1 · 只用 pi-ai", href: "/exercises/lego/ai-only" },
      { label: "2 · pi-agent 垂直 agent", href: "/exercises/lego/vertical-agent" },
      { label: "3 · 三栈对比", href: "/exercises/lego/sdk-compare" },
    ],
  },
];
