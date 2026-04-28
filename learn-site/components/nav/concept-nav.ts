import type { NavSection } from "./Sidebar";

export const CONCEPT_NAV: NavSection[] = [
  {
    title: "总览",
    items: [{ label: "§1 · pi-mono 全景", href: "/concepts/overview" }],
  },
  {
    title: "§2 · packages/ai",
    items: [
      { label: "2.1 统一事件流", href: "/concepts/ai/2-1-event-stream" },
      { label: "2.2 Provider 适配", href: "/concepts/ai/2-2-provider-adapter" },
      { label: "2.3 工具调用规范化", href: "/concepts/ai/2-3-tool-call-norm" },
      { label: "2.4 Token / 上下文窗口", href: "/concepts/ai/2-4-tokens" },
    ],
  },
  {
    title: "§3 · packages/agent",
    items: [
      { label: "3.1 Tool 协议", href: "/concepts/agent/3-1-tool-protocol" },
      { label: "3.2 执行循环", href: "/concepts/agent/3-2-loop" },
      { label: "3.3 状态管理", href: "/concepts/agent/3-3-state" },
    ],
  },
  {
    title: "§4 · packages/coding-agent",
    items: [
      { label: "4.1 内置工具集", href: "/concepts/coding-agent/4-1-builtin-tools" },
      { label: "4.2 Session 管理", href: "/concepts/coding-agent/4-2-session" },
      { label: "4.3 扩展点全图", href: "/concepts/coding-agent/4-3-extensions" },
      { label: "4.4 CLI 启动链路", href: "/concepts/coding-agent/4-4-cli-bootstrap" },
    ],
  },
  {
    title: "§5 · packages/tui",
    items: [
      { label: "5.1 差分渲染", href: "/concepts/tui/5-1-diff-rendering" },
      { label: "5.2 组件模型", href: "/concepts/tui/5-2-components" },
      { label: "5.3 键位绑定", href: "/concepts/tui/5-3-keybindings" },
    ],
  },
  {
    title: "速查",
    items: [{ label: "扩展点速查", href: "/concepts/extension-points" }],
  },
];
