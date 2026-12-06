"use client";

import { motion } from "framer-motion";

interface TwinRingHaloProps {
  savingsPercent: number;
  budgetPercent: number;
  statusLabel: string;
  statusTone: "ok" | "warn" | "danger";
}

export function TwinRingHalo({
  savingsPercent,
  budgetPercent,
  statusLabel,
  statusTone,
}: TwinRingHaloProps) {
  const clampedSavings = Math.max(0, Math.min(100, savingsPercent));
  const clampedBudget = Math.max(0, Math.min(100, budgetPercent));

  const size = 216;
  const cx = size / 2;
  const cy = size / 2;

  const outerR = 88;
  const outerC = 2 * Math.PI * outerR;
  const outerDashOffset = outerC * (1 - clampedSavings / 100);

  const innerR = 68;
  const innerC = 2 * Math.PI * innerR;
  const innerDashOffset = innerC * (1 - clampedBudget / 100);

  // Tip position of outer gold arc (starts at -90deg top)
  const tipAngleRad = ((clampedSavings / 100) * 360 - 90) * (Math.PI / 180);
  const tipX = cx + outerR * Math.cos(tipAngleRad);
  const tipY = cy + outerR * Math.sin(tipAngleRad);

  const toneClass =
    statusTone === "danger"
      ? "bg-semantic-danger/10 text-semantic-danger"
      : statusTone === "warn"
        ? "bg-semantic-warn/15 text-semantic-warn"
        : "bg-semantic-ok/12 text-semantic-ok";

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className="relative h-[216px] w-[216px]">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible"
          role="img"
          aria-label={`Progres tabungan ${clampedSavings} persen, realisasi budget ${clampedBudget} persen`}
        >
          <defs>
            <linearGradient
              id="twinGoldGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="var(--brand-accent-light)" />
              <stop offset="50%" stopColor="var(--brand-accent)" />
              <stop offset="100%" stopColor="var(--brand-accent-dark)" />
            </linearGradient>
            <filter id="goldTipGlow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Outer Track (Tabungan) */}
          <circle
            cx={cx}
            cy={cy}
            r={outerR}
            fill="none"
            stroke="var(--brand-accent)"
            strokeOpacity="0.16"
            strokeWidth="10"
          />

          {/* Outer Gold Progress Arc */}
          <motion.circle
            cx={cx}
            cy={cy}
            r={outerR}
            fill="none"
            stroke="url(#twinGoldGrad)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={outerC}
            initial={{ strokeDashoffset: outerC }}
            animate={{ strokeDashoffset: outerDashOffset }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            transform={`rotate(-90 ${cx} ${cy})`}
          />

          {/* Inner Track (Budget Realisasi) */}
          <circle
            cx={cx}
            cy={cy}
            r={innerR}
            fill="none"
            stroke="var(--brand-primary)"
            strokeOpacity="0.11"
            strokeWidth="7"
          />

          {/* Inner Brand Primary Arc */}
          <motion.circle
            cx={cx}
            cy={cy}
            r={innerR}
            fill="none"
            stroke="var(--brand-primary)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={innerC}
            initial={{ strokeDashoffset: innerC }}
            animate={{ strokeDashoffset: innerDashOffset }}
            transition={{ duration: 0.95, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            transform={`rotate(-90 ${cx} ${cy})`}
          />

          {/* Solitaire Diamond at Outer Arc Tip */}
          {clampedSavings > 0 && (
            <motion.g
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.45 }}
              filter="url(#goldTipGlow)"
            >
              <polygon
                points={`${tipX},${tipY - 7} ${tipX + 6},${tipY} ${tipX},${tipY + 7} ${tipX - 6},${tipY}`}
                fill="#FFF8E3"
                stroke="var(--brand-accent-dark)"
                strokeWidth="1.2"
              />
            </motion.g>
          )}
        </svg>

        {/* Center Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            Tabungan
          </span>
          <span className="mt-0.5 font-serif text-5xl font-semibold leading-none text-brand-primary tabular-nums">
            {clampedSavings}%
          </span>
          <span
            className={`mt-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${toneClass}`}
          >
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Minimal Legend */}
      <div className="mt-3 flex items-center gap-4 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-brand-accent" />
          Tabungan {clampedSavings}%
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-brand-primary" />
          Budget {clampedBudget}%
        </span>
      </div>
    </div>
  );
}
