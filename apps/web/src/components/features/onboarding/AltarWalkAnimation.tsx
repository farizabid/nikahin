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
  blossom: boolean;
  color: string;
  alpha: number;
}

/**
 * Cinema-grade Makoto Shinkai / Violet Evergarden animated Indonesian wedding altar background:
 * - Real Japanese anime illustration of groom (dark tailored jas) & bride (white lace kebaya putih,
 *   Javanese batik jarik, sanggul with golden cunduk mentul & ronce melati, flowing sheer veil)
 *   walking diagonally (serong) toward a sunlit floral pelaminan altar.
 * - Continuous smooth camera dolly & gentle walking breathing glide, shimmering cathedral window
 *   sunbeams, twinkling chandelier/veil stardust sparkles, warm golden bokeh, & drifting melati/sakura petals.
 */
export function AltarWalkAnimation() {
  const imgWrapRef = useRef<HTMLDivElement>(null);
  const sunbeamRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d") ?? null;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hasFinePointer =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: fine)").matches;

    let W =
      canvas?.clientWidth ||
      (typeof window !== "undefined" ? window.innerWidth : 1440);
    let H =
      canvas?.clientHeight ||
      (typeof window !== "undefined" ? window.innerHeight : 900);
    let initialized = false;

    // Gentle pointer micro-parallax target (-1..1)
    let targetMouseX = 0;
    let targetMouseY = 0;
    let curMouseX = 0;
    let curMouseY = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (W <= 0 || H <= 0) return;
      targetMouseX = (e.clientX / W - 0.5) * 2;
      targetMouseY = (e.clientY / H - 0.5) * 2;
    };

    // Twinkling anime 4-point sparkles focused around chandelier, veil, and sunlit aisle
    const sparkles: Sparkle[] = Array.from({ length: 26 }, (_, i) => ({
      xRatio: 0.24 + seeded(i + 15) * 0.56,
      yRatio: 0.08 + seeded(i + 45) * 0.84,
      size: 3.5 + seeded(i + 75) * 6.5,
      phase: seeded(i + 105) * Math.PI * 2,
      speed: 1.4 + seeded(i + 135) * 1.8,
    }));

    const palette = ["#FFFDF8", "#F9DCE6", "#F6E4B4", "#FFF5EA", "#F4C7D6"];
    const petals: FloatingPetal[] = Array.from({ length: 24 }, (_, i) => ({
      x: seeded(i + 200) * W,
      y: seeded(i + 230) * H,
      vx: 14 + seeded(i + 260) * 18,
      vy: 14 + seeded(i + 290) * 18,
      size: 3.6 + seeded(i + 320) * 4.2,
      rot: seeded(i + 350) * Math.PI * 2,
      vrot: (seeded(i + 380) - 0.5) * 1.3,
      tilt: seeded(i + 410) * Math.PI * 2,
      vtilt: 1.0 + seeded(i + 440) * 1.4,
      blossom: i % 4 === 0,
      color: palette[i % palette.length] ?? "#FFFDF8",
      alpha: 0.58 + seeded(i + 470) * 0.28,
    }));

    function resize() {
      if (!canvas) return;
      const nextW = canvas.clientWidth || window.innerWidth;
      const nextH = canvas.clientHeight || window.innerHeight;
      if (
        initialized &&
        Math.abs(nextW - W) < 2 &&
        Math.abs(nextH - H) < 180
      ) {
        return;
      }
      initialized = true;
      W = nextW;
      H = nextH;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawStarSparkle(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      alpha: number,
    ) {
      c.save();
      c.translate(x, y);
      c.globalAlpha = alpha;
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.7);
      g.addColorStop(0, "rgba(255, 252, 236, 0.95)");
      g.addColorStop(0.45, "rgba(242, 212, 138, 0.45)");
      g.addColorStop(1, "rgba(242, 212, 138, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, r * 1.7, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#FFFDF4";
      c.beginPath();
      c.moveTo(0, -r);
      c.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
      c.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
      c.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
      c.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
      c.fill();
      c.restore();
    }

    function drawPetal(c: CanvasRenderingContext2D, p: FloatingPetal) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.scale(1, 0.48 + 0.52 * Math.abs(Math.cos(p.tilt)));
      c.globalAlpha = p.alpha;
      if (p.blossom) {
        for (let k = 0; k < 5; k++) {
          c.save();
          c.rotate((k * Math.PI * 2) / 5);
          c.fillStyle = p.color;
          c.beginPath();
          c.ellipse(0, -p.size * 0.65, p.size * 0.4, p.size * 0.66, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        c.fillStyle = "#E4BC6B";
        c.beginPath();
        c.arc(0, 0, p.size * 0.22, 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = p.color;
        c.beginPath();
        c.moveTo(0, -p.size);
        c.bezierCurveTo(p.size * 0.8, -p.size * 0.5, p.size * 0.7, p.size * 0.68, 0, p.size);
        c.bezierCurveTo(-p.size * 0.7, p.size * 0.68, -p.size * 0.8, -p.size * 0.5, 0, -p.size);
        c.fill();
      }
      c.restore();
    }

    function renderFrame(t: number, dt: number) {
      // Smooth pointer interpolation
      curMouseX += (targetMouseX - curMouseX) * Math.min(1, dt * 3.5);
      curMouseY += (targetMouseY - curMouseY) * Math.min(1, dt * 3.5);

      // Slow cinema dolly-in & subtle walking step breathing toward the sunlit pelaminan altar
      const dollyWave = (1 - Math.cos(t * 0.28)) * 0.5; // smooth 0..1..0 over ~22s
      const scale = 1.02 + dollyWave * 0.075;
      const walkBobY = Math.sin(t * 2.1) * 2.2;
      const panX = -dollyWave * 14 - curMouseX * 8;
      const panY = -dollyWave * 10 + walkBobY - curMouseY * 5;

      if (imgWrapRef.current) {
        imgWrapRef.current.style.transform = `translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      }

      if (sunbeamRef.current) {
        const sunOp = 0.42 + Math.sin(t * 0.75) * 0.14;
        sunbeamRef.current.style.opacity = sunOp.toFixed(3);
      }

      if (ctx) {
        ctx.clearRect(0, 0, W, H);

        // 1. Warm drifting sunlit bokeh orbs
        for (let i = 0; i < 12; i++) {
          const bx =
            ((seeded(i + 3) * W + Math.sin(t * 0.35 + i) * 24 + t * 6) % W + W) % W;
          const by =
            ((seeded(i + 23) * H - t * (5 + seeded(i + 43) * 7)) % H + H) % H;
          const br = 16 + seeded(i + 63) * 32;
          const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
          g.addColorStop(0, "rgba(255, 240, 198, 0.34)");
          g.addColorStop(1, "rgba(255, 240, 198, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2. Twinkling anime stardust sparkles
        for (const s of sparkles) {
          const twinkle = Math.pow(Math.max(0, Math.sin(t * s.speed + s.phase)), 3);
          if (twinkle > 0.08) {
            drawStarSparkle(
              ctx,
              s.xRatio * W,
              s.yRatio * H,
              s.size * (0.65 + twinkle * 0.55),
              twinkle * 0.88,
            );
          }
        }

        // 3. Drifting melati & blush sakura petals
        for (const p of petals) {
          if (dt > 0) {
            p.x += (p.vx + Math.sin(t * 1.1 + p.tilt) * 10) * dt;
            p.y += p.vy * dt;
            p.rot += p.vrot * dt;
            p.tilt += p.vtilt * dt;
            if (p.x > W + 28) p.x = -28;
            if (p.y > H + 28) {
              p.y = -28;
              p.x = seeded(p.rot * 100 + t) * W;
            }
          }
          drawPetal(ctx, p);
        }
      }
    }

    resize();
    window.addEventListener("resize", resize);
    if (!reducedMotion && hasFinePointer) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    let rafId: number | null = null;
    let lastMs = performance.now();
    const startMs = lastMs;

    if (reducedMotion) {
      renderFrame(2.0, 0);
    } else {
      const tick = (now: number) => {
        const dt = Math.min((now - lastMs) / 1000, 0.033);
        lastMs = now;
        renderFrame((now - startMs) / 1000, dt);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-0 w-full overflow-hidden select-none bg-[#F8F6F1]"
      style={{ height: "100lvh", transform: "translate3d(0, 0, 0)" }}
      aria-hidden="true"
    >
      {/* Animated Anime Indonesian Wedding Altar Layer (Ken Burns Dolly + Gentle Step Glide) */}
      <div
        ref={imgWrapRef}
        className="absolute inset-0 will-change-transform"
        style={{ transformOrigin: "54% 58%" }}
      >
        <img
          src="/assets/start/altar-anime-couple.jpg"
          alt=""
          className="h-full w-full object-cover object-center"
        />
      </div>

      {/* Shimmering Diagonal Sunbeams Streaming from Left Windows */}
      <div
        ref={sunbeamRef}
        className="absolute inset-0 mix-blend-screen"
        style={{
          opacity: 0.45,
          background:
            "linear-gradient(122deg, rgba(255,248,224,0.58) 0%, rgba(255,240,196,0.22) 34%, rgba(255,240,196,0) 64%)",
        }}
      />

      {/* Soft Luminous Side Framing (keeps left/right UI cards effortlessly legible while center couple stays crystal clear) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(248,250,253,0.44) 0%, rgba(248,250,253,0.04) 30%, rgba(248,250,253,0.02) 70%, rgba(248,250,253,0.38) 100%), linear-gradient(180deg, rgba(248,250,253,0.35) 0%, rgba(248,250,253,0) 24%, rgba(248,250,253,0) 82%, rgba(248,250,253,0.22) 100%)",
        }}
      />

      {/* Live 60fps Anime Stardust, Golden Bokeh & Drifting Melati/Sakura Petals */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
