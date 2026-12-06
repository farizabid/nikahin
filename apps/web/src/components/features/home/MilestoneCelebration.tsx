"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { useGuestWorkspace } from "@/lib/guest-store";

const PETALS = Array.from({ length: 12 }, (_, idx) => ({
  id: idx,
  leftPercent: 8 + ((idx * 7.8) % 84),
  delay: (idx % 5) * 0.14,
  duration: 1.55 + (idx % 3) * 0.28,
  driftX: (idx % 2 === 0 ? 1 : -1) * (18 + (idx % 4) * 10),
  rotate: (idx % 2 === 0 ? 1 : -1) * (120 + idx * 18),
  size: 14 + (idx % 3) * 4,
}));

export function MilestoneCelebration() {
  const { activeMilestone, dismissMilestone } = useGuestWorkspace();

  return (
    <AnimatePresence>
      {activeMilestone !== null && (
        <div
          className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
          aria-live="polite"
        >
          {/* 12 Gentle Falling Melati Blossoms (~1.5s–2s) */}
          {PETALS.map((petal) => (
            <motion.div
              key={petal.id}
              initial={{
                y: -36,
                x: 0,
                opacity: 0,
                rotate: 0,
                scale: 0.75,
              }}
              animate={{
                y: ["0vh", "62vh"],
                x: [0, petal.driftX, petal.driftX * 0.4],
                opacity: [0, 0.95, 0.85, 0],
                rotate: petal.rotate,
                scale: [0.75, 1, 0.9],
              }}
              transition={{
                duration: petal.duration,
                delay: petal.delay,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{ left: `${petal.leftPercent}%` }}
              className="absolute top-0"
              aria-hidden="true"
            >
              <svg
                width={petal.size}
                height={petal.size}
                viewBox="0 0 28 28"
                fill="none"
              >
                {[0, 72, 144, 216, 288].map((deg) => (
                  <ellipse
                    key={deg}
                    cx="14"
                    cy="7.5"
                    rx="3.4"
                    ry="5.5"
                    fill="#FBF3E2"
                    stroke="#C89F52"
                    strokeWidth="0.9"
                    transform={`rotate(${deg} 14 14)`}
                  />
                ))}
                <circle cx="14" cy="14" r="2.6" fill="#D4A44C" />
              </svg>
            </motion.div>
          ))}

          {/* Calm Luxury Toast Pill */}
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto mx-auto mt-20 flex w-[calc(100%-32px)] max-w-md items-center justify-between gap-3 rounded-full border border-brand-accent/45 bg-white/95 px-4 py-2.5 shadow-[0_18px_44px_-16px_rgba(18,35,68,0.28)] backdrop-blur-md"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-accent-tint text-brand-accent-dark">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="text-left">
                <p className="text-sm font-semibold text-brand-primary">
                  Selamat! Tabungan menembus {activeMilestone}%
                </p>
                <p className="text-xs text-ink-secondary">
                  Satu langkah lebih dekat menuju hari bahagia kalian.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissMilestone}
              aria-label="Tutup ucapan milestone"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-brand-tint hover:text-brand-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
