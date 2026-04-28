"use client";
import { motion } from "framer-motion";
import { ReactNode } from "react";

export interface ConceptCardProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  href?: string;
  children?: ReactNode;
}

export default function ConceptCard({ title, description, icon, href, children }: ConceptCardProps) {
  return (
    <motion.div
      whileHover={{ y: -4, scale: 1.01 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className="group relative overflow-hidden rounded-2xl border border-surface-border bg-surface-1 p-6 transition-shadow hover:shadow-[0_0_40px_-10px_rgba(99,102,241,0.4)]"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-brand-500/5 via-transparent to-cyan-500/5 opacity-0 transition-opacity group-hover:opacity-100" />
      <div className="relative">
        {icon ? <div className="mb-4 text-brand-400">{icon}</div> : null}
        <h3 className="text-xl font-semibold font-display">{title}</h3>
        {description ? <p className="mt-2 text-sm text-fg-2">{description}</p> : null}
        {children}
      </div>
    </motion.div>
  );
}
