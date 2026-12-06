"use client";

import { useEffect, useRef } from "react";

const seeded = (i: number): number => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

interface Sparkle {
  xRatio: number;
  yRatio: number;
  size: number;
  phase: number;
  speed: number;
}

interface FloatingPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  tilt: number;
  vtilt: number;
  color: string;
  alpha: number;
}

const MOBILE_SPARKLES = [
  { left: "18%", top: "24%", size: 5, dur: "3.4s", delay: "-0.4s" },
  { left: "48%", top: "14%", size: 6, dur: "4.1s", delay: "-1.5s" },
  { left: "76%", top: "20%", size: 5, dur: "3.8s", delay: "-2.2s" },
  { left: "34%", top: "52%", size: 5, dur: "4.5s", delay: "-0.9s" },
  { left: "66%", top: "62%", size: 6, dur: "3.6s", delay: "-2.7s" },
  { left: "52%", top: "82%", size: 5, dur: "4.2s", delay: "-1.1s" },
] as const;

/**
 * Mobile-fast, GPU-composited Makoto Shinkai anime Indonesian wedding altar background:
 * - Pure CSS GPU dolly (nikahin-altar-dolly) -> 0ms JS transform mutations per frame.
 * - No mix-blend-screen GPU readback.
 * - On mobile (<768px): 0% JS canvas overhead (uses GPU CSS sparkles + CSS dolly).
 * - On desktop (>=768px): gentle canvas sparkles & drifting melati/sakura petals (paused when hidden).
 */
export function AltarWalkAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion) return;

    // On mobile phones (<768px), skip JS canvas completely — CSS GPU dolly + sparkles run at 0% JS CPU!
    if (window.innerWidth < 768) return;

    let W = window.innerWidth;
    let H = window.innerHeight;

    const sparkles: Sparkle[] = Array.from({ length: 18 }, (_, i) => ({
      xRatio: 0.24 + seeded(i + 15) * 0.56,
      yRatio: 0.08 + seeded(i + 45) * 0.84,
      size: 3.5 + seeded(i + 75) * 5.5,
      phase: seeded(i + 105) * Math.PI * 2,
      speed: 1.3 + seeded(i + 135) * 1.6,
    }));

    const palette = ["#FFFDF8", "#F9DCE6", "#F6E4B4", "#FFF5EA"];
    const petals: FloatingPetal[] = Array.from({ length: 18 }, (_, i) => ({
      x: seeded(i + 200) * W,
      y: seeded(i + 230) * H,
      vx: 14 + seeded(i + 260) * 16,
      vy: 14 + seeded(i + 290) * 16,
      size: 3.6 + seeded(i + 320) * 3.8,
      rot: seeded(i + 350) * Math.PI * 2,
      vrot: (seeded(i + 380) - 0.5) * 1.2,
      tilt: seeded(i + 410) * Math.PI * 2,
      vtilt: 1.0 + seeded(i + 440) * 1.3,
      color: palette[i % palette.length] ?? "#FFFDF8",
      alpha: 0.58 + seeded(i + 470) * 0.25,
    }));

    function resize() {
      if (!canvas || !ctx) return;
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      if (Math.abs(nextW - W) < 2 && Math.abs(nextH - H) < 180) return;
      W = nextW;
      H = nextH;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const dprInit = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(W * dprInit);
    canvas.height = Math.floor(H * dprInit);
    ctx.setTransform(dprInit, 0, 0, dprInit, 0, 0);

    function drawStarSparkle(x: number, y: number, r: number, alpha: number) {
      if (!ctx) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#FFFDF4";
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
      ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
      ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
      ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
      ctx.fill();
      ctx.restore();
    }

    function drawPetal(p: FloatingPetal) {
      if (!ctx) return;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, 0.48 + 0.52 * Math.abs(Math.cos(p.tilt)));
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.bezierCurveTo(p.size * 0.8, -p.size * 0.5, p.size * 0.7, p.size * 0.68, 0, p.size);
      ctx.bezierCurveTo(-p.size * 0.7, p.size * 0.68, -p.size * 0.8, -p.size * 0.5, 0, -p.size);
      ctx.fill();
      ctx.restore();
    }

    let rafId: number | null = null;
    let lastMs = performance.now();
    const startMs = lastMs;

    const tick = (now: number) => {
      if (!document.hidden) {
        const dt = Math.min((now - lastMs) / 1000, 0.033);
        const t = (now - startMs) / 1000;
        lastMs = now;

        ctx.clearRect(0, 0, W, H);
        for (const s of sparkles) {
          const twinkle = Math.pow(Math.max(0, Math.sin(t * s.speed + s.phase)), 3);
          if (twinkle > 0.12) {
            drawStarSparkle(
              s.xRatio * W,
              s.yRatio * H,
              s.size * (0.65 + twinkle * 0.55),
              twinkle * 0.85,
            );
          }
        }
        for (const p of petals) {
          p.x += (p.vx + Math.sin(t * 1.1 + p.tilt) * 8) * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          p.tilt += p.vtilt * dt;
          if (p.x > W + 24) p.x = -24;
          if (p.y > H + 24) {
            p.y = -24;
            p.x = seeded(p.rot * 100 + t) * W;
          }
          drawPetal(p);
        }
      } else {
        lastMs = now;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("resize", resize);
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("resize", resize);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-0 overflow-hidden select-none bg-[#F8F6F1]"
      style={{ height: "100lvh", transform: "translate3d(0, 0, 0)" }}
      aria-hidden="true"
    >
      {/* Pure GPU CSS Ken Burns Dolly (0ms JS main-thread cost) */}
      <div
        className="nikahin-altar-dolly absolute inset-0"
        style={{ transformOrigin: "54% 58%" }}
      >
        <img
          src="/assets/start/altar-anime-couple.jpg"
          alt=""
          decoding="async"
          className="h-full w-full object-cover object-center"
        />
      </div>

      {/* Soft Diagonal Sunlit Wash (normal alpha — zero expensive mix-blend-screen readback) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(122deg, rgba(255,248,224,0.24) 0%, rgba(255,240,196,0.08) 38%, rgba(255,240,196,0) 68%), linear-gradient(90deg, rgba(248,250,253,0.44) 0%, rgba(248,250,253,0.04) 30%, rgba(248,250,253,0.02) 70%, rgba(248,250,253,0.38) 100%)",
        }}
      />

      {/* Lightweight GPU CSS Sparkles for Mobile (<768px) */}
      <div className="absolute inset-0 md:hidden">
        {MOBILE_SPARKLES.map((s, idx) => (
          <span
            key={idx}
            className="nikahin-sparkle-dot absolute rounded-full bg-[#FFFDF4] shadow-[0_0_8px_rgba(242,212,138,0.8)]"
            style={{
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              animationDuration: s.dur,
              animationDelay: s.delay,
            }}
          />
        ))}
      </div>

      {/* Desktop-only ambient canvas sparkles & drifting petals */}
      <canvas ref={canvasRef} className="absolute inset-0 hidden h-full w-full md:block" />
    </div>
  );
}
