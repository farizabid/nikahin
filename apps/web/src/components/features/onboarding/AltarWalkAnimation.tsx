"use client";

import { useEffect, useRef } from "react";

const seeded = (i: number): number => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

interface Petal {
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
}

/**
 * Makoto Shinkai / Violet Evergarden style animated semi-silhouette background:
 * An Indonesian couple (groom in tailored midnight-navy jas & bride in luminous
 * white kebaya putih with melati ronce & flowing veil) walking hand-in-hand down
 * a sunlit floral wedding aisle toward the altar.
 */
export function AltarWalkAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const coupleGroupRef = useRef<SVGGElement>(null);
  const groomLeftLegRef = useRef<SVGGElement>(null);
  const groomRightLegRef = useRef<SVGGElement>(null);
  const groomOuterArmRef = useRef<SVGGElement>(null);
  const brideHemRef = useRef<SVGGElement>(null);
  const brideOuterArmRef = useRef<SVGGElement>(null);
  const veilPathPrimaryRef = useRef<SVGPathElement>(null);
  const veilPathSecondaryRef = useRef<SVGPathElement>(null);
  const ronceRef = useRef<SVGPathElement>(null);
  const hairWispRef = useRef<SVGPathElement>(null);
  const handGlowRef = useRef<SVGCircleElement>(null);
  const aisleLinesGroupRef = useRef<SVGGElement>(null);
  const sunbeamGroupRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d") ?? null;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = typeof window !== "undefined" ? window.innerWidth : 1440;
    let H = typeof window !== "undefined" ? window.innerHeight : 900;

    const palette = ["#F8D6E0", "#FFF8EE", "#F3C3D2", "#EAD093", "#FDEBF0"];
    const petals: Petal[] = Array.from({ length: 30 }, (_, i) => ({
      x: seeded(i + 10) * W,
      y: seeded(i + 40) * H,
      vx: 8 + seeded(i + 70) * 16,
      vy: 14 + seeded(i + 100) * 18,
      size: 4.2 + seeded(i + 130) * 4.8,
      rot: seeded(i + 160) * Math.PI * 2,
      vrot: (seeded(i + 190) - 0.5) * 1.3,
      tilt: seeded(i + 220) * Math.PI * 2,
      vtilt: 1.0 + seeded(i + 250) * 1.4,
      blossom: i % 4 === 0,
      color: palette[i % palette.length] ?? "#F8D6E0",
    }));

    function resize() {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawPetal(p: Petal) {
      if (!ctx) return;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, 0.48 + 0.52 * Math.abs(Math.cos(p.tilt)));
      ctx.globalAlpha = 0.72;

      if (p.blossom) {
        for (let k = 0; k < 5; k++) {
          ctx.save();
          ctx.rotate((k * Math.PI * 2) / 5);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(
            -p.size * 0.56,
            -p.size * 0.44,
            -p.size * 0.42,
            -p.size * 1.08,
            -p.size * 0.08,
            -p.size * 1.04,
          );
          ctx.lineTo(0, -p.size * 0.86);
          ctx.lineTo(p.size * 0.08, -p.size * 1.04);
          ctx.bezierCurveTo(
            p.size * 0.42,
            -p.size * 1.08,
            p.size * 0.56,
            -p.size * 0.44,
            0,
            0,
          );
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = "#E4BC6B";
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.bezierCurveTo(
          p.size * 0.82,
          -p.size * 0.52,
          p.size * 0.72,
          p.size * 0.7,
          0,
          p.size,
        );
        ctx.bezierCurveTo(
          -p.size * 0.72,
          p.size * 0.7,
          -p.size * 0.82,
          -p.size * 0.52,
          0,
          -p.size,
        );
        ctx.fill();
      }
      ctx.restore();
    }

    function updateScene(t: number, dt: number) {
      // Smooth romantic walking stride cadence (1 full cycle ~ 2.5s)
      const walkPhase = t * 2.45;
      const stride = Math.sin(walkPhase);
      const bob = Math.abs(Math.sin(walkPhase)) * -4.8;
      const swayX = Math.sin(walkPhase * 0.5) * 2.2;
      const swayTilt = Math.sin(walkPhase) * 0.7;

      if (coupleGroupRef.current) {
        coupleGroupRef.current.setAttribute(
          "transform",
          `translate(${swayX.toFixed(2)}, ${bob.toFixed(2)}) rotate(${swayTilt.toFixed(2)} 720 680)`,
        );
      }

      // Groom articulated graceful walking stride
      const gLeftLift = Math.max(0, stride) * -8.5;
      const gRightLift = Math.max(0, -stride) * -8.5;
      if (groomLeftLegRef.current) {
        groomLeftLegRef.current.setAttribute(
          "transform",
          `translate(0, ${gLeftLift.toFixed(2)}) rotate(${(stride * 5.2).toFixed(2)} 668 700)`,
        );
      }
      if (groomRightLegRef.current) {
        groomRightLegRef.current.setAttribute(
          "transform",
          `translate(0, ${gRightLift.toFixed(2)}) rotate(${(-stride * 5.2).toFixed(2)} 692 700)`,
        );
      }
      if (groomOuterArmRef.current) {
        groomOuterArmRef.current.setAttribute(
          "transform",
          `rotate(${(-stride * 5.5).toFixed(2)} 645 604)`,
        );
      }

      // Bride graceful kebaya + jarik sway in sync
      const bStride = Math.sin(walkPhase - 0.35);
      if (brideHemRef.current) {
        brideHemRef.current.setAttribute(
          "transform",
          `skewX(${(bStride * 1.4).toFixed(2)}) translate(0, ${(Math.abs(bStride) * -2.2).toFixed(2)})`,
        );
      }
      if (brideOuterArmRef.current) {
        brideOuterArmRef.current.setAttribute(
          "transform",
          `rotate(${(bStride * 4.5).toFixed(2)} 786 618)`,
        );
      }

      // Billowing translucent white kebaya veil / selendang
      const w1 = Math.sin(t * 2.0) * 12;
      const w2 = Math.cos(t * 1.6 + 0.9) * 16;
      const w3 = Math.sin(t * 2.3 + 1.7) * 20;

      if (veilPathPrimaryRef.current) {
        veilPathPrimaryRef.current.setAttribute(
          "d",
          `M 756 566 C ${778 + w1 * 0.4} 608, ${806 + w2 * 0.6} 674, ${822 + w3} 776 C ${802 + w2 * 0.7} 796, ${772 + w1 * 0.5} 798, ${754 + w1 * 0.3} 782 C ${762 + w1 * 0.35} 702, ${756 + w2 * 0.25} 628, 748 574 Z`,
        );
      }
      if (veilPathSecondaryRef.current) {
        veilPathSecondaryRef.current.setAttribute(
          "d",
          `M 766 568 C ${798 + w2 * 0.45} 618, ${834 + w3 * 0.65} 694, ${856 + w1 * 1.1} 800 C ${834 + w3 * 0.65} 808, ${812 + w2 * 0.5} 796, ${798 + w1 * 0.5} 774 C ${798 + w2 * 0.35} 698, ${778 + w1 * 0.3} 624, 758 576 Z`,
        );
      }
      if (ronceRef.current) {
        ronceRef.current.setAttribute(
          "d",
          `M 776 570 Q ${786 + w1 * 0.3} 596, ${781 + w2 * 0.35} 626`,
        );
      }
      if (hairWispRef.current) {
        hairWispRef.current.setAttribute(
          "d",
          `M 777 564 Q ${792 + w1 * 0.35} 584, ${787 + w2 * 0.4} 602`,
        );
      }

      // Soft pulsing champagne-gold bloom on their joined hands
      if (handGlowRef.current) {
        const glowR = 22 + Math.sin(t * 2.1) * 4.5;
        const glowOp = 0.5 + Math.sin(t * 2.1) * 0.14;
        handGlowRef.current.setAttribute("r", glowR.toFixed(1));
        handGlowRef.current.setAttribute("opacity", glowOp.toFixed(3));
      }

      // Forward-scrolling perspective aisle light bars (creates walking forward depth!)
      if (aisleLinesGroupRef.current) {
        const children = aisleLinesGroupRef.current.children;
        for (let i = 0; i < children.length; i++) {
          const line = children[i];
          if (!line) continue;
          const p = (i / children.length + ((t * 0.13) % 1)) % 1;
          const eased = p * p;
          const y = 512 + eased * 388;
          const halfW = 76 + eased * 470;
          line.setAttribute("x1", (720 - halfW).toFixed(1));
          line.setAttribute("x2", (720 + halfW).toFixed(1));
          line.setAttribute("y1", y.toFixed(1));
          line.setAttribute("y2", y.toFixed(1));
          line.setAttribute(
            "opacity",
            (Math.sin(p * Math.PI) * 0.45).toFixed(3),
          );
        }
      }

      if (sunbeamGroupRef.current) {
        sunbeamGroupRef.current.setAttribute(
          "opacity",
          (0.6 + Math.sin(t * 0.65) * 0.12).toFixed(3),
        );
      }

      // Sunlit golden bokeh & drifting petals
      if (ctx) {
        ctx.clearRect(0, 0, W, H);

        for (let i = 0; i < 14; i++) {
          const bx =
            ((seeded(i + 5) * W + Math.sin(t * 0.4 + i) * 26) % W + W) % W;
          const by =
            ((seeded(i + 25) * H - t * (7 + seeded(i + 45) * 9)) % H + H) % H;
          const br = 12 + seeded(i + 65) * 26;
          const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
          g.addColorStop(0, "rgba(244, 214, 148, 0.30)");
          g.addColorStop(1, "rgba(244, 214, 148, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of petals) {
          p.x += (p.vx + Math.sin(t * 1.1 + p.tilt) * 9) * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          p.tilt += p.vtilt * dt;
          if (p.x > W + 30) p.x = -30;
          if (p.y > H + 30) {
            p.y = -30;
            p.x = seeded(p.rot * 100 + t) * W;
          }
          drawPetal(p);
        }
      }
    }

    resize();
    window.addEventListener("resize", resize);

    let rafId: number | null = null;
    let lastMs = performance.now();
    const startMs = lastMs;

    if (reducedMotion) {
      updateScene(0.55, 0);
    } else {
      const tick = (now: number) => {
        const dt = Math.min((now - lastMs) / 1000, 0.05);
        lastMs = now;
        updateScene((now - startMs) / 1000, dt);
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
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="altarSky" x1="720" y1="0" x2="720" y2="900" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5F8FD" />
            <stop offset="30%" stopColor="#FEFAF2" />
            <stop offset="56%" stopColor="#F7E5C0" />
            <stop offset="100%" stopColor="#E6EEF9" />
          </linearGradient>

          <radialGradient id="altarSun" cx="50%" cy="44%" r="42%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="30%" stopColor="#FCECC4" stopOpacity="0.86" />
            <stop offset="68%" stopColor="#E9CC89" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#E9CC89" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="aisleFloor" x1="720" y1="505" x2="720" y2="900" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFDF8" stopOpacity="0.96" />
            <stop offset="46%" stopColor="#F7E9CB" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#DCE6F6" stopOpacity="0.62" />
          </linearGradient>

          <linearGradient id="sunRayGrad" x1="720" y1="100" x2="720" y2="880" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFDF7" stopOpacity="0.68" />
            <stop offset="52%" stopColor="#F3D694" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#F3D694" stopOpacity="0" />
          </linearGradient>

          {/* Groom Semi-Silhouette (Tailored Midnight Navy Jas with Backlit Gold Rim) */}
          <linearGradient id="groomSuitGrad" x1="650" y1="560" x2="705" y2="835" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#26406E" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#16294B" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#0E1C36" stopOpacity="0.9" />
          </linearGradient>

          {/* Bride Semi-Silhouette (Luminous Translucent White Kebaya Putih) */}
          <linearGradient id="brideKebayaGrad" x1="742" y1="575" x2="788" y2="730" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="52%" stopColor="#FBF5E8" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#EDE2CE" stopOpacity="0.94" />
          </linearGradient>

          <linearGradient id="brideSkirtGrad" x1="746" y1="685" x2="790" y2="835" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FAF3E5" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#E5D6BA" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#C8B490" stopOpacity="0.88" />
          </linearGradient>

          <linearGradient id="veilGrad" x1="752" y1="564" x2="855" y2="800" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.86" />
            <stop offset="55%" stopColor="#FFF8E9" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#F6E2B1" stopOpacity="0.06" />
          </linearGradient>

          <radialGradient id="coupleShadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#122344" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#122344" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="handBloom" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFDF5" stopOpacity="0.96" />
            <stop offset="45%" stopColor="#F1D083" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#F1D083" stopOpacity="0" />
          </radialGradient>

          <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="6.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="dreamBlur" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
        </defs>

        {/* 1. Luminous Sky & Altar Sunburst */}
        <rect width="1440" height="900" fill="url(#altarSky)" />
        <ellipse cx="720" cy="405" rx="580" ry="360" fill="url(#altarSun)" />

        {/* 2. Dreamy Cathedral / Garden Pavilion Arches (Soft Atmospheric Depth) */}
        <g opacity="0.82">
          <path
            d="M 240 840 L 240 240 Q 720 0, 1200 240 L 1200 840"
            stroke="#1B3159"
            strokeOpacity="0.08"
            strokeWidth="20"
            fill="none"
          />
          <path
            d="M 410 710 L 410 310 Q 720 135, 1030 310 L 1030 710"
            stroke="#C89F52"
            strokeOpacity="0.18"
            strokeWidth="8"
            fill="none"
          />

          {/* Glowing Center Floral Altar Arch (visible cleanly between the two cards!) */}
          <path
            d="M 612 528 L 612 382 C 612 296, 828 296, 828 382 L 828 528"
            stroke="#DFBD72"
            strokeOpacity="0.72"
            strokeWidth="6.5"
            fill="rgba(255,253,248,0.52)"
          />
          <path
            d="M 626 528 L 626 388 C 626 318, 814 318, 814 388 L 814 528"
            stroke="#FFFFFF"
            strokeOpacity="0.92"
            strokeWidth="2.4"
            fill="none"
          />

          {/* Lush Soft-Focus Melati & Sakura Botanical Arch Garland */}
          <g filter="url(#dreamBlur)" opacity="0.88">
            <circle cx="622" cy="364" r="24" fill="#FFFFFF" />
            <circle cx="642" cy="338" r="19" fill="#FADCE6" />
            <circle cx="676" cy="318" r="21" fill="#FFFDF8" />
            <circle cx="720" cy="310" r="25" fill="#FFFFFF" />
            <circle cx="764" cy="318" r="21" fill="#FADCE6" />
            <circle cx="798" cy="338" r="19" fill="#FFFDF8" />
            <circle cx="818" cy="364" r="24" fill="#FFFFFF" />
            <circle cx="614" cy="408" r="16" fill="#F9E8C2" />
            <circle cx="826" cy="408" r="16" fill="#F9E8C2" />
          </g>
          {/* Delicate Hanging Melati Strands */}
          <g stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="2" strokeDasharray="3 5">
            <line x1="654" y1="336" x2="654" y2="394" />
            <line x1="686" y1="322" x2="686" y2="372" />
            <line x1="754" y1="322" x2="754" y2="372" />
            <line x1="786" y1="336" x2="786" y2="394" />
          </g>
        </g>

        {/* 3. Animated Diagonal Sunlit God-Rays */}
        <g ref={sunbeamGroupRef} opacity="0.62">
          <polygon points="628,110 812,110 1070,900 370,900" fill="url(#sunRayGrad)" />
          <polygon points="530,150 638,150 420,900 180,900" fill="url(#sunRayGrad)" opacity="0.5" />
          <polygon points="802,150 910,150 1260,900 1020,900" fill="url(#sunRayGrad)" opacity="0.5" />
        </g>

        {/* 4. Perspective Sunlit Aisle Runner + Moving Forward Reflection Lines */}
        <polygon points="602,512 838,512 1320,900 120,900" fill="url(#aisleFloor)" />
        <line x1="620" y1="512" x2="230" y2="900" stroke="#C89F52" strokeOpacity="0.38" strokeWidth="2.2" />
        <line x1="820" y1="512" x2="1210" y2="900" stroke="#C89F52" strokeOpacity="0.38" strokeWidth="2.2" />

        <g ref={aisleLinesGroupRef}>
          {Array.from({ length: 7 }).map((_, idx) => (
            <line
              key={idx}
              x1="630"
              y1="560"
              x2="810"
              y2="560"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              opacity="0.28"
            />
          ))}
        </g>

        {/* 5. ARTICULATED ANIME SEMI-SILHOUETTE COUPLE WALKING HAND-IN-HAND (CENTER OPEN STAGE) */}
        <g ref={coupleGroupRef}>
          <ellipse cx="722" cy="842" rx="108" ry="15" fill="url(#coupleShadow)" />

          {/* === GROOM (LEFT): Slender Anime Proportions, Tailored Midnight-Navy Jas === */}
          <g>
            {/* Left Leg (tapered dress trousers + shoe) */}
            <g ref={groomLeftLegRef}>
              <path
                d="M 659 696 C 660 732, 656 776, 652 818 L 668 818 C 673 778, 678 734, 678 696 Z"
                fill="url(#groomSuitGrad)"
                stroke="#F2D79B"
                strokeOpacity="0.45"
                strokeWidth="1.1"
              />
              <path d="M 648 816 L 670 816 L 668 829 Q 656 833, 644 827 Z" fill="#0D1930" />
            </g>

            {/* Right Leg */}
            <g ref={groomRightLegRef}>
              <path
                d="M 681 696 C 681 734, 686 778, 690 818 L 706 818 C 703 776, 700 732, 699 696 Z"
                fill="url(#groomSuitGrad)"
                stroke="#F2D79B"
                strokeOpacity="0.58"
                strokeWidth="1.1"
              />
              <path d="M 688 816 L 710 816 L 712 827 Q 700 833, 688 829 Z" fill="#0D1930" />
            </g>

            {/* Outer Left Arm (tailored sleeve + crisp white shirt cuff) */}
            <g ref={groomOuterArmRef}>
              <path
                d="M 646 602 C 633 630, 630 664, 636 694 L 649 692 C 647 664, 650 636, 658 612 Z"
                fill="url(#groomSuitGrad)"
                stroke="#F2D79B"
                strokeOpacity="0.48"
                strokeWidth="1.1"
              />
              <path d="M 636 692 L 649 690 L 650 696 L 637 698 Z" fill="#FFFFFF" opacity="0.92" />
            </g>

            {/* Inner Right Arm holding Bride's hand */}
            <path
              d="M 702 606 C 714 632, 720 656, 725 678 L 714 682 C 708 660, 701 638, 692 618 Z"
              fill="url(#groomSuitGrad)"
              stroke="#F7E4B2"
              strokeOpacity="0.62"
              strokeWidth="1.1"
            />

            {/* Tailored Jas Torso (sculpted shoulders, tapered waist, slight suit flare) */}
            <path
              d="M 647 601 C 658 591, 670 588, 679 588 C 688 588, 700 591, 710 603 C 706 632, 702 652, 704 698 C 690 704, 666 704, 654 698 C 656 654, 652 632, 647 601 Z"
              fill="url(#groomSuitGrad)"
              stroke="#F6E0AA"
              strokeOpacity="0.68"
              strokeWidth="1.5"
            />
            {/* Back suit vent line & crisp white collar rim */}
            <path d="M 679 664 L 679 701" stroke="#F6E0AA" strokeOpacity="0.28" strokeWidth="1" />
            <path
              d="M 668 589 Q 679 596, 690 589"
              stroke="#FFFFFF"
              strokeOpacity="0.9"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Groom Neck & Sculpted Anime Head (Back/3-4 Silhouette with tousled sunlit hair) */}
            <rect x="673" y="574" width="13" height="16" rx="5" fill="#23375C" />
            <path
              d="M 659 554 C 658 532, 668 521, 681 521 C 695 521, 704 533, 702 554 C 700 569, 691 578, 680 578 C 668 578, 660 569, 659 554 Z"
              fill="#172A4D"
              stroke="#F9E7BA"
              strokeOpacity="0.75"
              strokeWidth="1.4"
            />
            {/* Soft layered anime hair tufts */}
            <path
              d="M 657 552 C 655 530, 669 516, 684 519 C 699 521, 707 534, 704 552 C 700 546, 695 540, 689 538 C 683 546, 672 546, 665 540 C 661 544, 659 548, 657 552 Z"
              fill="#11203D"
            />
          </g>

          {/* === BRIDE (RIGHT): Graceful Anime Silhouette in White Kebaya Putih + Melati Ronce === */}
          <g>
            {/* Outer Flowing Sheer Bridal Veil / Selendang */}
            <path
              ref={veilPathSecondaryRef}
              d="M 766 568 C 798 618, 834 694, 856 800 C 834 808, 812 796, 798 774 C 798 698, 778 624, 758 576 Z"
              fill="url(#veilGrad)"
              opacity="0.82"
            />

            {/* Inner Left Arm holding Groom's right hand */}
            <path
              d="M 748 612 C 736 636, 730 658, 724 678 L 735 682 C 741 662, 749 640, 758 620 Z"
              fill="url(#brideKebayaGrad)"
              stroke="#D9B771"
              strokeOpacity="0.7"
              strokeWidth="1.3"
            />

            {/* Outer Right Arm (fitted white brokat kebaya sleeve) */}
            <g ref={brideOuterArmRef}>
              <path
                d="M 782 612 C 794 636, 796 666, 791 694 L 780 692 C 782 666, 779 642, 773 622 Z"
                fill="url(#brideKebayaGrad)"
                stroke="#D9B771"
                strokeOpacity="0.65"
                strokeWidth="1.3"
              />
            </g>

            {/* Long Draped Skirt (White-Champagne Songket/Jarik) with Subtle Step Sway */}
            <g ref={brideHemRef}>
              <path
                d="M 745 686 C 756 682, 776 682, 786 686 C 792 732, 797 778, 801 826 C 778 835, 750 835, 734 826 C 737 778, 741 732, 745 686 Z"
                fill="url(#brideSkirtGrad)"
                stroke="#D8B66E"
                strokeOpacity="0.72"
                strokeWidth="1.4"
              />
              {/* Graceful vertical drape highlights */}
              <path
                d="M 758 698 C 756 742, 754 784, 752 824 M 773 698 C 776 742, 780 784, 784 824"
                stroke="#FFFFFF"
                strokeOpacity="0.72"
                strokeWidth="1.3"
              />
            </g>

            {/* Sculpted White Indonesian Kebaya Putih Bodice + Elegant Peplum Flare */}
            <path
              d="M 746 612 C 755 602, 775 602, 784 612 C 780 636, 777 650, 779 664 C 788 678, 794 694, 795 712 C 778 720, 750 720, 735 712 C 737 694, 743 678, 751 664 C 753 650, 750 636, 746 612 Z"
              fill="url(#brideKebayaGrad)"
              stroke="#DFBC72"
              strokeOpacity="0.86"
              strokeWidth="1.6"
            />
            {/* Delicate Kebaya Back Lace Spine Detail */}
            <path
              d="M 765 609 L 765 682"
              stroke="#E6CA88"
              strokeOpacity="0.65"
              strokeWidth="1.2"
              strokeDasharray="3 4"
            />

            {/* Bride Neck, Delicate Anime Head & Modern Sanggul with Melati Ronce */}
            <rect x="759" y="588" width="12" height="17" rx="5" fill="#F2DEC9" opacity="0.9" />
            <path
              d="M 748 566 C 747 545, 756 535, 766 535 C 777 535, 785 546, 784 566 C 782 580, 775 589, 765 589 C 756 589, 749 580, 748 566 Z"
              fill="#26334F"
              stroke="#FAF0D4"
              strokeOpacity="0.88"
              strokeWidth="1.4"
            />
            {/* Sanggul Bun */}
            <ellipse
              cx="765"
              cy="569"
              rx="13.5"
              ry="10.5"
              fill="#1B2740"
              stroke="#F6E2AD"
              strokeOpacity="0.78"
              strokeWidth="1.2"
            />
            {/* White Melati Crown Pins on Sanggul */}
            <g fill="#FFFFFF" opacity="0.98">
              <circle cx="755" cy="563" r="2.8" />
              <circle cx="761" cy="559" r="3.1" />
              <circle cx="769" cy="559" r="3.1" />
              <circle cx="776" cy="563" r="2.8" />
            </g>
            {/* Traditional Hanging White Melati Ronce gently swaying */}
            <path
              ref={ronceRef}
              d="M 776 570 Q 786 596, 781 626"
              stroke="#FFFFFF"
              strokeOpacity="0.95"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeDasharray="1 5.5"
            />
            {/* Soft Anime Hair Wisp */}
            <path
              ref={hairWispRef}
              d="M 777 564 Q 792 584, 787 602"
              stroke="#2A3A5A"
              strokeOpacity="0.65"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* Primary Sheer Flowing Veil / Selendang */}
            <path
              ref={veilPathPrimaryRef}
              d="M 756 566 C 778 608, 806 674, 822 776 C 802 796, 772 798, 754 782 C 762 702, 756 628, 748 574 Z"
              fill="url(#veilGrad)"
              stroke="#FFFFFF"
              strokeOpacity="0.78"
              strokeWidth="1.1"
            />
          </g>

          {/* === JOINED HANDS GOLDEN LIGHT BLOOM === */}
          <circle
            ref={handGlowRef}
            cx="724"
            cy="680"
            r="24"
            fill="url(#handBloom)"
            opacity="0.54"
            filter="url(#softGlow)"
          />
        </g>
      </svg>

      {/* Sunlit Bokeh & Drifting Petals Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle Edge Atmospheric Vignette (leaves center aisle crystal clear!) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(52% 65% at 50% 68%, rgba(255,253,247,0.02) 0%, rgba(247,249,253,0.28) 100%)",
        }}
      />
    </div>
  );
}
