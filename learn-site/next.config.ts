import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  experimental: {
    viewTransition: true,
  },
};

export default config;
