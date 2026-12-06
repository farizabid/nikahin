"use client";

import type { CSSProperties } from "react";

interface PetalSpec {
  id: string;
  side: "left" | "right";
  edgeOffsetPx: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  swayPx: number;
  color: string;
  blossom: boolean;
  desktopOnly?: boolean;
}

const PETALS: readonly PetalSpec[] = [
  // Left gutter (5 visible on mobile, +4 on desktop = 9 left)
  { id: "l1", side: "left", edgeOffsetPx: 6, sizePx: 14, durationSec: 12.5, delaySec: -2.0, swayPx: 8, color: "#F7C7D7", blossom: true },
  { id: "l2", side: "left", edgeOffsetPx: 18, sizePx: 11, durationSec: 15.0, delaySec: -6.5, swayPx: -7, color: "#F9D5E1", blossom: false },
  { id: "l3", side: "left", edgeOffsetPx: 10, sizePx: 12, durationSec: 13.8, delaySec: -10.2, swayPx: 9, color: "#F5BACD", blossom: false },
  { id: "l4", side: "left", edgeOffsetPx: 22, sizePx: 15, durationSec: 16.4, delaySec: -4.4, swayPx: -8, color: "#FCE8EF", blossom: true },
  { id: "l5", side: "left", edgeOffsetPx: 8, sizePx: 10, durationSec: 11.8, delaySec: -8.8, swayPx: 7, color: "#F7C7D7", blossom: false },
  { id: "l6", side: "left", edgeOffsetPx: 34, sizePx: 14, durationSec: 14.5, delaySec: -1.3, swayPx: 11, color: "#F5BACD", blossom: true, desktopOnly: true },
  { id: "l7", side: "left", edgeOffsetPx: 44, sizePx: 12, durationSec: 17.2, delaySec: -7.9, swayPx: -10, color: "#F9D5E1", blossom: false, desktopOnly: true },
  { id: "l8", side: "left", edgeOffsetPx: 28, sizePx: 11, durationSec: 13.1, delaySec: -11.4, swayPx: 9, color: "#FCE8EF", blossom: false, desktopOnly: true },
  { id: "l9", side: "left", edgeOffsetPx: 48, sizePx: 15, durationSec: 15.8, delaySec: -5.2, swayPx: -11, color: "#F7C7D7", blossom: true, desktopOnly: true },

  // Right gutter (5 visible on mobile, +4 on desktop = 9 right)
  { id: "r1", side: "right", edgeOffsetPx: 8, sizePx: 14, durationSec: 13.2, delaySec: -3.1, swayPx: -8, color: "#F7C7D7", blossom: true },
  { id: "r2", side: "right", edgeOffsetPx: 20, sizePx: 11, durationSec: 15.6, delaySec: -7.4, swayPx: 7, color: "#F5BACD", blossom: false },
  { id: "r3", side: "right", edgeOffsetPx: 12, sizePx: 12, durationSec: 12.2, delaySec: -11.0, swayPx: -9, color: "#F9D5E1", blossom: false },
  { id: "r4", side: "right", edgeOffsetPx: 24, sizePx: 15, durationSec: 16.8, delaySec: -1.8, swayPx: 8, color: "#FCE8EF", blossom: true },
  { id: "r5", side: "right", edgeOffsetPx: 6, sizePx: 10, durationSec: 14.0, delaySec: -9.2, swayPx: -7, color: "#F7C7D7", blossom: false },
  { id: "r6", side: "right", edgeOffsetPx: 36, sizePx: 14, durationSec: 14.9, delaySec: -4.7, swayPx: -11, color: "#F9D5E1", blossom: true, desktopOnly: true },
  { id: "r7", side: "right", edgeOffsetPx: 46, sizePx: 12, durationSec: 17.5, delaySec: -8.3, swayPx: 10, color: "#F5BACD", blossom: false, desktopOnly: true },
  { id: "r8", side: "right", edgeOffsetPx: 30, sizePx: 11, durationSec: 12.9, delaySec: -12.1, swayPx: -9, color: "#FCE8EF", blossom: false, desktopOnly: true },
  { id: "r9", side: "right", edgeOffsetPx: 50, sizePx: 15, durationSec: 16.0, delaySec: -6.0, swayPx: 11, color: "#F7C7D7", blossom: true, desktopOnly: true },
];

/**
 * Pure GPU-compositor CSS falling sakura blossoms & petals strictly pinned to
 * the outer LEFT & RIGHT margins of Beranda.
 * Zero <canvas>, zero requestAnimationFrame, zero shadowBlur -> 0ms main-thread JS cost on mobile!
 */
export function SakuraSidePetals() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-20 overflow-hidden motion-reduce:hidden"
      style={{
        height: "100lvh",
        transform: "translate3d(0, 0, 0)",
        contain: "strict",
      }}
    >
      {PETALS.map((petal) => {
        const style: CSSProperties & { "--sway": string } = {
          top: 0,
          [petal.side]: `${petal.edgeOffsetPx}px`,
          width: `${petal.sizePx}px`,
          height: `${petal.sizePx}px`,
          animationDuration: `${petal.durationSec}s`,
          animationDelay: `${petal.delaySec}s`,
          "--sway": `${petal.swayPx}px`,
        };

        return (
          <span
            key={petal.id}
            style={style}
            className={
              petal.desktopOnly
                ? "nikahin-sakura-petal absolute hidden opacity-75 md:block"
                : "nikahin-sakura-petal absolute block opacity-75"
            }
          >
            {petal.blossom ? (
              <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <path
                    key={deg}
                    d="M12 12 C9 9 9.5 3.5 11.4 3.8 L12 5.4 L12.6 3.8 C14.5 3.5 15 9 12 12 Z"
                    fill={petal.color}
                    transform={`rotate(${deg} 12 12)`}
                  />
                ))}
                <circle cx="12" cy="12" r="2.1" fill="#E4BC6B" />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20" className="h-full w-full" fill="none">
                <path
                  d="M10 18 C16.5 13 15.5 4.5 11.3 2.8 L10 5 L8.7 2.8 C4.5 4.5 3.5 13 10 18 Z"
                  fill={petal.color}
                />
              </svg>
            )}
          </span>
        );
      })}
    </div>
  );
}
