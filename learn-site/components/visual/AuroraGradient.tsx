"use client";
import { motion } from "framer-motion";

export interface AuroraGradientProps {
  className?: string;
  intensity?: "low" | "medium" | "high";
}

export default function AuroraGradient({ className = "", intensity = "medium" }: AuroraGradientProps) {
  const opacityMap = { low: 0.25, medium: 0.45, high: 0.7 };
  const opacity = opacityMap[intensity];

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      <motion.div
        className="absolute -left-1/4 -top-1/4 h-[120%] w-[120%] rounded-full blur-3xl"
        style={{
          background: "radial-gradient(circle, #6366f1 0%, transparent 60%)",
          opacity,
        }}
        animate={{ x: [0, 60, -40, 0], y: [0, -30, 50, 0] }}
        transition={{ duration: 24, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute -right-1/4 top-1/4 h-[100%] w-[100%] rounded-full blur-3xl"
        style={{
          background: "radial-gradient(circle, #06b6d4 0%, transparent 60%)",
          opacity: opacity * 0.8,
        }}
        animate={{ x: [0, -50, 40, 0], y: [0, 40, -30, 0] }}
        transition={{ duration: 28, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute -bottom-1/4 left-1/3 h-[100%] w-[100%] rounded-full blur-3xl"
        style={{
          background: "radial-gradient(circle, #a855f7 0%, transparent 60%)",
          opacity: opacity * 0.7,
        }}
        animate={{ x: [0, 40, -30, 0], y: [0, -50, 30, 0] }}
        transition={{ duration: 32, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}
