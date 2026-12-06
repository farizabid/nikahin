"use client";

import { useEffect, useRef } from "react";

interface SidePetal {
  side: "left" | "right";
  offsetRatio: number; // 0..1 inside the side strip
  y: number;
  vy: number;
  swayAmp: number;
  swaySpeed: number;
  swayPhase: number;
  size: number;
  rot: number;
  vrot: number;
  tilt: number;
  vtilt: number;
  blossom: boolean;
  color: string;
  alpha: number;
}

const seeded = (i: number): number => {
  const x = Math.sin(i * 93.7 + 191.3) * 43758.5453;
  return x - Math.floor(x);
};

const SAKURA_PALETTE = [
  "#F9D5E1",
  "#F5BACD",
  "#FCE8EF",
  "#F7C7D7",
  "#FFF2F6",
] as const;

/**
 * Ambient falling sakura blossoms & petals strictly framed along the LEFT and RIGHT
 * outer margins of the Home dashboard so the center content stays 100% clean and legible.
 */
export function SakuraSidePetals() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let W = window.innerWidth;
    let H = canvas.clientHeight || window.innerHeight;
    let lastW = 0;
    let lastH = 0;

    const createPetals = (): SidePetal[] => {
      const countPerSide = W < 768 ? 8 : 14;
      const items: SidePetal[] = [];
      for (const side of ["left", "right"] as const) {
        for (let i = 0; i < countPerSide; i++) {
          const seedBase = side === "left" ? i * 17 + 3 : i * 19 + 101;
          items.push({
            side,
            offsetRatio: 0.12 + seeded(seedBase + 1) * 0.72,
            y: seeded(seedBase + 2) * H,
            vy: 20 + seeded(seedBase + 3) * 26,
            swayAmp: 6 + seeded(seedBase + 4) * 12,
            swaySpeed: 0.8 + seeded(seedBase + 5) * 1.1,
            swayPhase: seeded(seedBase + 6) * Math.PI * 2,
            size: (W < 768 ? 4.4 : 6.2) + seeded(seedBase + 7) * 4.8,
            rot: seeded(seedBase + 8) * Math.PI * 2,
            vrot: (seeded(seedBase + 9) - 0.5) * 1.5,
            tilt: seeded(seedBase + 10) * Math.PI * 2,
            vtilt: 1.1 + seeded(seedBase + 11) * 1.6,
            blossom: i % 3 === 0,
            color:
              SAKURA_PALETTE[i % SAKURA_PALETTE.length] ?? "#F9D5E1",
            alpha: 0.58 + seeded(seedBase + 12) * 0.3,
          });
        }
      }
      return items;
    };

    let petals: SidePetal[] = [];

    function resize() {
      if (!canvas || !ctx) return;
      const nextW = window.innerWidth;
      const nextH = canvas.clientHeight || window.innerHeight;
      if (
        lastW > 0 &&
        Math.abs(nextW - lastW) < 2 &&
        Math.abs(nextH - lastH) < 180
      ) {
        return;
      }
      const widthChanged = Math.abs(nextW - lastW) >= 2;
      lastW = nextW;
      lastH = nextH;
      W = nextW;
      H = nextH;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (widthChanged || petals.length === 0) {
        petals = createPetals();
      }
    }

    function drawSakuraBlossom(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      rot: number,
      tilt: number,
      color: string,
      alpha: number,
    ) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(tilt)));
      c.globalAlpha = alpha;
      c.shadowColor = "rgba(232, 165, 188, 0.25)";
      c.shadowBlur = 4;

      for (let k = 0; k < 5; k++) {
        c.save();
        c.rotate((k * Math.PI * 2) / 5);
        c.fillStyle = color;
        c.strokeStyle = "rgba(234, 152, 178, 0.45)";
        c.lineWidth = 0.7;
        // Authentic notched sakura petal silhouette
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(
          -r * 0.62,
          -r * 0.42,
          -r * 0.48,
          -r * 1.12,
          -r * 0.1,
          -r * 1.06,
        );
        c.lineTo(0, -r * 0.86);
        c.lineTo(r * 0.1, -r * 1.06);
        c.bezierCurveTo(
          r * 0.48,
          -r * 1.12,
          r * 0.62,
          -r * 0.42,
          0,
          0,
        );
        c.fill();
        c.stroke();
        c.restore();
      }

      c.shadowBlur = 0;
      c.fillStyle = "#E4BC6B";
      c.beginPath();
      c.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawSakuraPetal(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      rot: number,
      tilt: number,
      color: string,
      alpha: number,
    ) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(1, 0.45 + 0.55 * Math.abs(Math.sin(tilt)));
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.strokeStyle = "rgba(234, 152, 178, 0.35)";
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(0, r * 0.9);
      c.bezierCurveTo(r * 0.85, r * 0.35, r * 0.72, -r * 0.85, r * 0.14, -r);
      c.lineTo(0, -r * 0.78);
      c.lineTo(-r * 0.14, -r);
      c.bezierCurveTo(-r * 0.72, -r * 0.85, -r * 0.85, r * 0.35, 0, r * 0.9);
      c.fill();
      c.stroke();
      c.restore();
    }

    function render(t: number, dt: number) {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);

      // Strictly confine petals to outer LEFT and RIGHT edge gutters only
      const stripWidth =
        W < 768
          ? Math.min(34, W * 0.085)
          : Math.min(72, Math.max(46, (W - 1290) / 2));

      for (const p of petals) {
        if (dt > 0) {
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          p.tilt += p.vtilt * dt;
          if (p.y > H + 28) {
            p.y = -24;
            p.offsetRatio = 0.12 + Math.random() * 0.74;
          }
        }

        const sway = Math.sin(t * p.swaySpeed + p.swayPhase) * p.swayAmp;
        const baseOffset = p.offsetRatio * (stripWidth - 16) + 8;
        const clampedOffset = Math.max(
          8,
          Math.min(stripWidth - 8, baseOffset + sway),
        );
        const x =
          p.side === "left" ? clampedOffset : W - clampedOffset;

        if (p.blossom) {
          drawSakuraBlossom(ctx, x, p.y, p.size, p.rot, p.tilt, p.color, p.alpha);
        } else {
          drawSakuraPetal(ctx, x, p.y, p.size * 1.05, p.rot, p.tilt, p.color, p.alpha);
        }
      }
    }

    resize();
    window.addEventListener("resize", resize);

    let rafId: number | null = null;
    let lastMs = performance.now();
    const startMs = lastMs;

    if (reducedMotion) {
      render(0, 0);
    } else {
      const tick = (now: number) => {
        const dt = Math.min((now - lastMs) / 1000, 0.033);
        lastMs = now;
        render((now - startMs) / 1000, dt);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener("resize", resize);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-20 w-full"
      style={{
        height: "100lvh",
        transform: "translate3d(0, 0, 0)",
        willChange: "transform",
      }}
    />
  );
}
