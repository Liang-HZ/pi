"use client";
import { motion } from "framer-motion";
import Link from "next/link";

export interface PathCardProps {
  href: string;
  badge: string;
  title: string;
  description: string;
  meta: string;
  accentFrom: string;
  accentTo: string;
}

export default function PathCard({ href, badge, title, description, meta, accentFrom, accentTo }: PathCardProps) {
  return (
    <Link href={href} className="group relative block">
      <motion.div
        whileHover={{ y: -6, rotateX: 4, rotateY: -4 }}
        transition={{ type: "spring", stiffness: 200, damping: 18 }}
        style={{ transformPerspective: 1200 }}
        className="relative h-full overflow-hidden rounded-3xl border border-surface-border bg-surface-1 p-7"
      >
        <div
          className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background: `linear-gradient(135deg, ${accentFrom}1a, ${accentTo}1a)` }}
        />
        <div
          className="absolute inset-x-0 top-0 h-px"
          style={{ background: `linear-gradient(90deg, transparent, ${accentFrom}, transparent)` }}
        />
        <div className="relative">
          <span
            className="inline-block rounded-full px-3 py-1 text-xs font-mono font-semibold"
            style={{ background: `${accentFrom}20`, color: accentFrom }}
          >
            {badge}
          </span>
          <h3 className="mt-4 text-2xl font-semibold font-display">{title}</h3>
          <p className="mt-2 text-sm text-fg-2">{description}</p>
          <div className="mt-6 text-xs text-fg-3">{meta}</div>
        </div>
      </motion.div>
    </Link>
  );
}
