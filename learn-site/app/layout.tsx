import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "pi-mono Lab",
  description: "Master agent frameworks. Learn pi-mono inside-out, then build your own.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="zh"
      data-theme="dark"
      className={`${GeistSans.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/harmonyos-sans-sc@1.0.0/HarmonyOS_Sans_SC_Regular.css"
        />
        <style>{`:root { --font-geist: ${GeistSans.style.fontFamily}; --font-harmony: 'HarmonyOS Sans SC', 'PingFang SC', 'Hiragino Sans GB', sans-serif; }`}</style>
      </head>
      <body className="min-h-dvh">
        <a href="#main-content" className="skip-link">跳到主内容</a>
        {children}
      </body>
    </html>
  );
}
