"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  PiggyBank,
  Wallet,
  Building2,
  Sparkles,
  ShieldCheck,
  X,
  ArrowRight,
  RotateCcw,
  Loader2,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { getHealth, type HealthStatus } from "@/lib/api-client";
import { useGuestWorkspace } from "@/lib/guest-store";

const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
const seg = (t: number, s: number, e: number): number => clamp((t - s) / (e - s));
const easeOutQuint = (x: number): number => 1 - Math.pow(1 - x, 5);
const easeOutCubic = (x: number): number => 1 - Math.pow(1 - x, 3);
const easeInOutCubic = (x: number): number =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const seeded = (i: number): number => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

interface RingOrigin {
  x: number;
  y: number;
  d: number;
}

type IntroModalType = "about" | "login" | null;

const PILLARS = [
  {
    icon: PiggyBank,
    title: "Tabungan Pernikahan",
    desc: "Pantau target dana & setoran berdua tanpa spreadsheet.",
  },
  {
    icon: Wallet,
    title: "Budget & Realisasi",
    desc: "Budget tiap pos dan catatan DP, termin, hingga lunas.",
  },
  {
    icon: Building2,
    title: "Vendor & Survey",
    desc: "Bandingkan kandidat venue, katering, dan hasil kunjungan.",
  },
  {
    icon: Sparkles,
    title: "Konsep & Asisten AI",
    desc: "Kunci suasana acara dan catat cepat lewat pratinjau aman.",
  },
] as const;

export function NikahinIntro() {
  const router = useRouter();
  const { refreshFromServer } = useGuestWorkspace();
  const [activeModal, setActiveModal] = useState<IntroModalType>(null);
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [isLeaving, setIsLeaving] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [loginTone, setLoginTone] = useState<"error" | "info">("error");
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const healthFetchedRef = useRef(false);

  const sunbeamRef = useRef<HTMLDivElement>(null);
  const groomRigRef = useRef<HTMLDivElement>(null);
  const brideRef = useRef<HTMLImageElement>(null);
  const ringMaskRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<SVGSVGElement>(null);
  const flyWrapRef = useRef<HTMLDivElement>(null);
  const flySvgRef = useRef<SVGSVGElement>(null);
  const targetSlotRef = useRef<HTMLDivElement>(null);
  const emLeftGroupRef = useRef<SVGGElement>(null);
  const emLeftCircleRef = useRef<SVGCircleElement>(null);
  const emRightGroupRef = useRef<SVGGElement>(null);
  const emWeaveRef = useRef<SVGPathElement>(null);
  const emDiamondRef = useRef<SVGGElement>(null);
  const wordmarkRef = useRef<HTMLHeadingElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const divLRef = useRef<HTMLSpanElement>(null);
  const divRRef = useRef<HTMLSpanElement>(null);
  const divGemRef = useRef<HTMLSpanElement>(null);
  const sloganRef = useRef<HTMLParagraphElement>(null);
  const ctaWrapRef = useRef<HTMLDivElement>(null);
  const cvBackRef = useRef<HTMLCanvasElement>(null);
  const cvFrontRef = useRef<HTMLCanvasElement>(null);

  const replayFnRef = useRef<(() => void) | null>(null);

  const navigateSmoothly = useCallback(
    (path: string) => {
      if (isLeaving) return;
      setActiveModal(null);
      setIsLeaving(true);
      window.setTimeout(() => {
        router.push(path);
      }, 320);
    },
    [isLeaving, router],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (activeModal !== "login" || healthFetchedRef.current) return;
    healthFetchedRef.current = true;
    void getHealth().then((res) => {
      if (res) setHealth(res);
    });
  }, [activeModal]);

  useEffect(() => {
    const cvBack = cvBackRef.current;
    const cvFront = cvFrontRef.current;
    if (!cvBack || !cvFront) return;

    const ctxB = cvBack.getContext("2d");
    const ctxF = cvFront.getContext("2d");
    if (!ctxB || !ctxF) return;

    const params = new URLSearchParams(window.location.search);
    const snapParam = params.get("t");
    const snapTargetSec =
      snapParam !== null && !Number.isNaN(Number.parseFloat(snapParam))
        ? Number.parseFloat(snapParam) / 1000
        : null;

    let W = window.innerWidth;
    let H = window.innerHeight;
    let capturedRingOrigin: RingOrigin | null = null;
    let startMs = performance.now();
    let rafId: number | null = null;
    let disposed = false;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    function drawBlossom(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      rot: number,
      alpha: number,
      tilt: number,
    ) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1, 0.58 + 0.42 * Math.abs(Math.cos(tilt)));
      ctx.globalAlpha = alpha;
      for (let k = 0; k < 5; k++) {
        ctx.save();
        ctx.rotate((k * Math.PI * 2) / 5);
        ctx.fillStyle = "#FBF3E2";
        ctx.strokeStyle = "rgba(200, 159, 82, 0.62)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.66, r * 0.44, r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = "#D4A44C";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawPetal(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      rot: number,
      alpha: number,
      tilt: number,
      color: string,
    ) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(tilt)));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 0.95, -r * 0.55, r * 0.85, r * 0.7, 0, r);
      ctx.bezierCurveTo(-r * 0.85, r * 0.7, -r * 0.95, -r * 0.55, 0, -r);
      ctx.fill();
      ctx.restore();
    }

    function drawAtmosphere(t: number, originX: number, originY: number) {
      if (!ctxB || !ctxF) return;
      ctxB.clearRect(0, 0, W, H);
      ctxF.clearRect(0, 0, W, H);

      // 1. Background warm sunlit champagne bokeh orbs (fewer on mobile for smooth 60fps)
      const isMob = W <= 768;
      const bokehCount = isMob ? 8 : 16;
      for (let i = 0; i < bokehCount; i++) {
        const bx =
          ((seeded(i + 1) * W + t * (10 + seeded(i + 15) * 14)) % (W + 120)) -
          60;
        const by =
          (seeded(i + 30) * H + Math.sin(t * 0.7 + i) * 24 + H) % H;
        const br = 20 + seeded(i + 45) * 38;
        const g = ctxB.createRadialGradient(bx, by, 0, bx, by, br);
        g.addColorStop(0, "rgba(232, 198, 122, 0.26)");
        g.addColorStop(1, "rgba(232, 198, 122, 0)");
        ctxB.fillStyle = g;
        ctxB.beginPath();
        ctxB.arc(bx, by, br, 0, Math.PI * 2);
        ctxB.fill();
      }

      // 2. Continuous grand drifting bridal petals & white melati blossoms
      const pScale = isMob ? 0.65 : 1;
      const petalCount = isMob ? 22 : 48;
      const palette = ["#E8C97F", "#F2C6CE", "#EAD7AE", "#F6D8DF", "#D9AE59"];
      for (let i = 0; i < petalCount; i++) {
        const front = i % 3 === 0;
        const ctx = front ? ctxF : ctxB;
        const speedX = (front ? 48 : 26) + seeded(i + 60) * 40;
        const speedY = (front ? 24 : 13) + seeded(i + 80) * 20;
        const x =
          ((seeded(i + 100) * (W + 140) + t * speedX) % (W + 140)) - 70;
        const y =
          ((seeded(i + 150) * (H + 120) +
            t * speedY +
            Math.sin(t * 1.45 + i) * 22) %
            (H + 120)) -
          60;
        const rot = seeded(i + 200) * 6.28 + t * (seeded(i + 240) - 0.5) * 2.1;
        const tilt =
          seeded(i + 280) * 6.28 + t * (1.2 + seeded(i + 320) * 1.8);
        const isBlossom = i % 4 === 0;
        const size =
          ((front ? 7.5 : 5.2) + seeded(i + 360) * (front ? 6.0 : 4.0)) *
          pScale;
        const alpha = (front ? 0.88 : 0.68) * clamp(t / 0.5, 0.4, 1);

        if (isBlossom) {
          drawBlossom(ctx, x, y, size * 1.18, rot, alpha, tilt);
        } else {
          drawPetal(
            ctx,
            x,
            y,
            size,
            rot,
            alpha,
            tilt,
            palette[i % palette.length] ?? "#E8C97F",
          );
        }
      }

      // 3. Grand Blossom & Golden Stardust Swell as the Ring Lifts Out (t = 1.85s..4.6s)
      if (t >= 1.85 && t <= 4.6) {
        const dt = t - 1.85;
        const life = clamp(1 - dt / 2.65, 0, 1);
        const spread = easeOutCubic(clamp(dt / 1.9, 0, 1));
        for (let i = 0; i < 34; i++) {
          const ang = (i / 34) * Math.PI * 2 + seeded(i + 410) * 0.4;
          const dist =
            (32 + seeded(i + 450) * (W <= 768 ? 165 : 290)) * spread;
          const px = originX + Math.cos(ang) * dist + dt * 26;
          const py =
            originY + Math.sin(ang) * dist - dt * 44 + Math.sin(dt * 3 + i) * 8;
          const r =
            (5 + seeded(i + 490) * 6.5) * (0.45 + 0.55 * life) * pScale;
          const rot = ang + dt * 2.4;
          const tilt = i + dt * 3.1;
          if (i % 3 === 0) {
            drawBlossom(ctxF, px, py, r * 1.12, rot, life * 0.92, tilt);
          } else {
            drawPetal(
              ctxF,
              px,
              py,
              r,
              rot,
              life * 0.88,
              tilt,
              i % 2 === 0 ? "#DFB65E" : "#F3C5CE",
            );
          }
        }
      }
    }

    function renderFrame(t: number) {
      const sunbeam = sunbeamRef.current;
      const groomRig = groomRigRef.current;
      const bride = brideRef.current;
      const ringMask = ringMaskRef.current;
      const halo = haloRef.current;
      const flyWrap = flyWrapRef.current;
      const flySvg = flySvgRef.current;
      const targetSlot = targetSlotRef.current;
      const emLeftGroup = emLeftGroupRef.current;
      const emLeftCircle = emLeftCircleRef.current;
      const emRightGroup = emRightGroupRef.current;
      const emWeave = emWeaveRef.current;
      const emDiamond = emDiamondRef.current;
      const wordmark = wordmarkRef.current;
      const divider = dividerRef.current;
      const divL = divLRef.current;
      const divR = divRRef.current;
      const divGem = divGemRef.current;
      const slogan = sloganRef.current;
      const ctaWrap = ctaWrapRef.current;

      if (
        !sunbeam ||
        !groomRig ||
        !bride ||
        !ringMask ||
        !halo ||
        !flyWrap ||
        !flySvg ||
        !targetSlot ||
        !emLeftGroup ||
        !emLeftCircle ||
        !emRightGroup ||
        !emWeave ||
        !emDiamond ||
        !wordmark ||
        !divider ||
        !divL ||
        !divR ||
        !divGem ||
        !slogan ||
        !ctaWrap
      ) {
        return;
      }

      // 1. Sunlit Atmosphere
      const sunOp =
        t < 2.2
          ? lerp(0, 0.92, easeOutCubic(seg(t, 0.2, 2.0)))
          : lerp(0.92, 0.38, easeInOutCubic(seg(t, 2.2, 4.4)));
      sunbeam.style.opacity = sunOp.toFixed(3);

      // 2. Full-Bleed Anime Hands (Responsive mobile 390px math + Desktop flow)
      const isMob = W <= 768;
      const approach = easeOutQuint(seg(t, 0.0, 2.05));
      const handsFade = easeInOutCubic(seg(t, 2.15, 3.25));
      const breath = Math.sin(t * 1.5) * 0.45;

      const groomEndX = isMob ? -8.5 : -5.6;
      const brideEndX = isMob ? 15.0 : 12.2;
      const groomX = lerp(-34, groomEndX, approach) - handsFade * 3.2;
      const groomY = -52 + breath + handsFade * 2.4;
      const brideX = lerp(40, brideEndX, approach) + handsFade * 3.2;
      const brideY = -48 - breath * 0.8 + handsFade * 2.4;
      const handAlpha = clamp(seg(t, 0.0, 0.45)) * (1 - handsFade);
      const handBlur = (1 - clamp(seg(t, 0.0, 0.4))) * 2 + handsFade * 5.5;

      groomRig.style.transform = `translate(${groomX.toFixed(2)}%, ${groomY.toFixed(2)}%)`;
      groomRig.style.opacity = handAlpha.toFixed(3);
      groomRig.style.filter =
        handBlur > 0.1 ? `blur(${handBlur.toFixed(1)}px)` : "none";

      bride.style.transform = `translate(${brideX.toFixed(2)}%, ${brideY.toFixed(2)}%)`;
      bride.style.opacity = handAlpha.toFixed(3);
      bride.style.filter =
        handBlur > 0.1 ? `blur(${handBlur.toFixed(1)}px)` : "none";

      // 3. Measure EXACT Painted Ring Pixel Position from welded ringMask inside groomRig
      const mRect = ringMask.getBoundingClientRect();
      const gRect = groomRig.getBoundingClientRect();
      const liveRingX = mRect.left + mRect.width / 2;
      const liveRingY = mRect.top + mRect.height / 2;
      const liveRingDiam = Math.max(gRect.height * 0.088, 22);

      if (t <= 2.04 || !capturedRingOrigin) {
        capturedRingOrigin = { x: liveRingX, y: liveRingY, d: liveRingDiam };
      }

      // Exact Destination Coordinates = Right Ring Slot of Nikahin Emblem
      const tRect = targetSlot.getBoundingClientRect();
      const endX = tRect.left + tRect.width / 2;
      const endY = tRect.top + tRect.height / 2;
      const endDiam = tRect.width;

      // 4. SINGLE CONTINUOUS HERO RING MOTION (Zero double ring)
      const ignite = easeOutCubic(seg(t, 1.55, 2.02));
      const flight = easeInOutCubic(seg(t, 2.02, 3.32));
      const handoff = seg(t, 3.28, 3.42);

      // Keep the painted ring on the groom's hand intact (no jarring crop/mask);
      // ringMask acts purely as an invisible pixel anchor for the flying ring launch.
      ringMask.style.opacity = "0";

      const sx = capturedRingOrigin.x;
      const sy = capturedRingOrigin.y;
      const ctrlX = (sx + endX) / 2 + 24;
      const ctrlY = Math.min(sy, endY) - 56;
      const u = 1 - flight;
      const curX = u * u * sx + 2 * u * flight * ctrlX + flight * flight * endX;
      const curY = u * u * sy + 2 * u * flight * ctrlY + flight * flight * endY;

      const curScale = lerp(capturedRingOrigin.d / 56, endDiam / 56, flight);
      const rotY = lerp(56, 0, easeOutCubic(flight));
      const rotZ = lerp(16, 0, easeOutCubic(flight));

      const flyOp = ignite * (1 - handoff);
      flyWrap.style.opacity = flyOp.toFixed(3);
      flyWrap.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) scale(${curScale.toFixed(3)})`;
      flySvg.style.transform = `rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg)`;

      const haloOp =
        seg(t, 1.5, 2.05) * (1 - easeInOutCubic(seg(t, 2.55, 3.45)));
      const haloScale = lerp(0.45, 1.15, easeOutCubic(seg(t, 1.5, 2.6)));
      halo.style.opacity = haloOp.toFixed(3);
      halo.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) scale(${haloScale.toFixed(3)}) rotate(${(t * 14).toFixed(1)}deg)`;

      // 5. Seamless Handoff into Emblem Right Ring + Partner Ring Sweep + Crown Diamond
      emRightGroup.style.opacity = handoff.toFixed(3);

      const leftDraw = easeOutCubic(seg(t, 3.22, 4.05));
      emLeftGroup.style.opacity = clamp(seg(t, 3.2, 3.45)).toFixed(3);
      emLeftCircle.style.strokeDashoffset = (151 * (1 - leftDraw)).toFixed(1);
      emWeave.style.opacity = clamp(seg(t, 3.55, 3.95)).toFixed(3);

      const diaPop = easeOutCubic(seg(t, 3.48, 4.1));
      emDiamond.style.opacity = diaPop.toFixed(3);
      emDiamond.style.transform = `scale(${lerp(0.55, 1, diaPop).toFixed(3)})`;

      // 6. Grand Brand Wordmark + Divider + Slogan + Get Started CTA
      const wm = easeOutCubic(seg(t, 3.52, 4.35));
      wordmark.style.opacity = wm.toFixed(3);
      wordmark.style.transform = `translateY(${lerp(18, 0, wm).toFixed(1)}px)`;

      const dv = easeOutCubic(seg(t, 3.85, 4.55));
      divider.style.opacity = clamp(dv * 1.4).toFixed(3);
      divL.style.width = divR.style.width = `${(78 * dv).toFixed(1)}px`;
      divGem.style.transform = `rotate(45deg) scale(${dv.toFixed(3)})`;

      const sl = easeOutCubic(seg(t, 4.02, 4.72));
      slogan.style.opacity = sl.toFixed(3);
      slogan.style.transform = `translateY(${lerp(12, 0, sl).toFixed(1)}px)`;

      const ct = easeOutCubic(seg(t, 4.35, 5.05));
      ctaWrap.style.opacity = ct.toFixed(3);
      ctaWrap.style.transform = `translateY(${lerp(14, 0, ct).toFixed(1)}px)`;
      ctaWrap.classList.toggle("ready", ct > 0.85);

      // 7. Lush Layered Anime Blossoms & Petals
      drawAtmosphere(t, capturedRingOrigin.x, capturedRingOrigin.y);
    }

    function resize() {
      if (!cvBack || !cvFront) return;
      W = cvBack.width = cvFront.width = window.innerWidth;
      H = cvBack.height = cvFront.height = window.innerHeight;
      capturedRingOrigin = null;
      if (snapTargetSec !== null) {
        renderFrame(Math.min(snapTargetSec, 2.02));
        renderFrame(snapTargetSec);
      }
    }

    let lastIdleDraw = 0;
    let domSettled = false;
    function loop(now: number) {
      if (disposed) return;
      const t = (now - startMs) / 1000;
      if (t > 12) {
        // Intro & ambient petal fade complete — stop RAF so idle CPU stays 0%
        rafId = null;
        return;
      }
      if (!document.hidden) {
        if (t <= 5.25 || !domSettled) {
          renderFrame(t);
          if (t > 5.25) domSettled = true;
          lastIdleDraw = now;
        } else if (now - lastIdleDraw >= 50) {
          // Post-reveal calm ~20fps petal drift without DOM style mutations or layout reads
          lastIdleDraw = now;
          if (capturedRingOrigin) {
            drawAtmosphere(t, capturedRingOrigin.x, capturedRingOrigin.y);
          }
        }
      }
      rafId = requestAnimationFrame(loop);
    }

    replayFnRef.current = () => {
      capturedRingOrigin = null;
      domSettled = false;
      startMs = performance.now();
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener("resize", resize);
    resize();

    const bootId = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (disposed) return;
        capturedRingOrigin = null;
        if (snapTargetSec !== null) {
          renderFrame(Math.min(snapTargetSec, 2.02));
          renderFrame(snapTargetSec);
        } else if (reducedMotion) {
          renderFrame(2.02);
          renderFrame(5.2);
        } else {
          startMs = performance.now();
          rafId = requestAnimationFrame(loop);
        }
      });
    });

    return () => {
      disposed = true;
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(bootId);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const handleGoogleSignIn = async () => {
    if (isAuthLoading) return;
    setLoginNotice(null);

    if (health && !health.dbConfigured) {
      setLoginTone("info");
      setLoginNotice(
        "Database server belum terhubung di lingkungan ini. Kamu tetap bisa langsung memakai seluruh fitur Nikahin di Mode Tamu tanpa daftar.",
      );
      return;
    }

    if (health && !health.googleAuthConfigured) {
      setLoginTone("info");
      setLoginNotice(
        "Login Google OAuth belum dikonfigurasi di server (.env). Silakan masuk atau daftar dengan email di bawah, atau coba dulu tanpa daftar.",
      );
      return;
    }

    setIsAuthLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/home",
      });
      if (res?.error) {
        setLoginTone("error");
        setLoginNotice(
          res.error.message ||
            "Gagal memulai masuk dengan Google. Coba gunakan email atau lanjut tanpa daftar.",
        );
      }
    } catch {
      setLoginTone("info");
      setLoginNotice(
        "Layanan login Google belum aktif di server ini. Gunakan email atau coba dulu di Mode Tamu.",
      );
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isAuthLoading) return;

    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (!trimmedEmail || !password.trim()) {
      setLoginTone("error");
      setLoginNotice("Lengkapi email dan kata sandi terlebih dahulu.");
      return;
    }

    if (authTab === "signup" && password.length < 8) {
      setLoginTone("error");
      setLoginNotice("Kata sandi minimal 8 karakter untuk mendaftar akun baru.");
      return;
    }

    if (health && !health.dbConfigured) {
      setLoginTone("info");
      setLoginNotice(
        "Database server belum terhubung. Kamu tetap bisa klik 'Coba dulu tanpa daftar' untuk memakai Nikahin di Mode Tamu.",
      );
      return;
    }

    setLoginNotice(null);
    setIsAuthLoading(true);

    try {
      if (authTab === "signup") {
        const res = await authClient.signUp.email({
          email: trimmedEmail,
          password,
          name: trimmedName || trimmedEmail.split("@")[0] || "Pasangan Nikahin",
        });
        if (res?.error) {
          setLoginTone("error");
          setLoginNotice(
            res.error.message ||
              "Pendaftaran gagal. Pastikan email belum terdaftar.",
          );
          return;
        }
      } else {
        const res = await authClient.signIn.email({
          email: trimmedEmail,
          password,
        });
        if (res?.error) {
          setLoginTone("error");
          setLoginNotice(
            res.error.message || "Email atau kata sandi tidak sesuai.",
          );
          return;
        }
      }

      await refreshFromServer();
      navigateSmoothly("/home");
    } catch {
      setLoginTone("info");
      setLoginNotice(
        "Server autentikasi belum tersedia saat ini. Kamu tetap bisa lanjut memakai Mode Tamu.",
      );
    } finally {
      setIsAuthLoading(false);
    }
  };

  return (
    <motion.main
      className="intro-stage"
      initial={{ opacity: 1 }}
      animate={{ opacity: isLeaving ? 0 : 1, scale: isLeaving ? 0.985 : 1 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="intro-sunbeam" ref={sunbeamRef} aria-hidden="true" />
      <canvas
        ref={cvBackRef}
        className="pointer-events-none absolute inset-0 z-[2]"
        aria-hidden="true"
      />

      {/* Full-Bleed Edge-to-Edge Anime Hands */}
      <div className="intro-hands-layer" aria-hidden="true">
        <div className="intro-groom-rig" ref={groomRigRef}>
          <img
            src="/assets/intro/hand-groom.png"
            alt="Tangan mempelai pria berjas navy dan manset kemeja putih membawa cincin"
          />
          <div className="intro-ring-mask" ref={ringMaskRef} />
        </div>
        <img
          ref={brideRef}
          className="intro-hand-bride"
          src="/assets/intro/hand-bride.png"
          alt="Tangan mempelai wanita berkebaya brokat putih menyambut cincin"
        />
      </div>

      {/* Luminous Star-Flare Halo */}
      <svg
        className="intro-ring-halo"
        ref={haloRef}
        viewBox="0 0 180 180"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="haloGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFDF5" stopOpacity="0.95" />
            <stop offset="32%" stopColor="#EAD093" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#EAD093" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="90" cy="90" r="82" fill="url(#haloGrad)" />
        <path
          d="M90 16 L93.2 83.5 L164 90 L93.2 96.5 L90 164 L86.8 96.5 L16 90 L86.8 83.5 Z"
          fill="#FFF9E6"
          opacity="0.9"
        />
      </svg>

      {/* Single Continuous Hero Ring */}
      <div className="intro-flying-ring-wrap" ref={flyWrapRef} aria-hidden="true">
        <svg
          className="intro-flying-ring-svg"
          ref={flySvgRef}
          viewBox="0 0 64 64"
          fill="none"
        >
          <defs>
            <linearGradient
              id="flyGold"
              x1="8"
              y1="8"
              x2="56"
              y2="56"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#F6E4B4" />
              <stop offset="48%" stopColor="#C89F52" />
              <stop offset="100%" stopColor="#9A7124" />
            </linearGradient>
          </defs>
          <circle
            cx="32"
            cy="32"
            r="24"
            stroke="url(#flyGold)"
            strokeWidth="5.2"
          />
          <circle
            cx="32"
            cy="32"
            r="20.4"
            stroke="#FFF4D4"
            strokeWidth="1"
            opacity="0.85"
          />
        </svg>
      </div>

      {/* Final Brand Lockup */}
      <div
        className="intro-brand-lockup"
        aria-label="Nikahin — Nikahin tanpa ribet"
      >
        <div className="intro-emblem-wrap">
          <div className="intro-target-ring-slot" ref={targetSlotRef} />
          <svg
            width="132"
            height="92"
            viewBox="0 0 132 92"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="emGold"
                x1="16"
                y1="16"
                x2="114"
                y2="82"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#EAD093" />
                <stop offset="50%" stopColor="#C89F52" />
                <stop offset="100%" stopColor="#9A7124" />
              </linearGradient>
            </defs>
            <g ref={emLeftGroupRef} style={{ opacity: 0 }}>
              <circle
                ref={emLeftCircleRef}
                cx="48"
                cy="54"
                r="24"
                stroke="url(#emGold)"
                strokeWidth="5.2"
                strokeDasharray="151"
                strokeDashoffset="151"
                strokeLinecap="round"
              />
              <circle
                cx="48"
                cy="54"
                r="20.4"
                stroke="#F7E5B8"
                strokeWidth="0.9"
                opacity="0.72"
              />
            </g>
            <g ref={emRightGroupRef} style={{ opacity: 0 }}>
              <circle
                cx="80"
                cy="54"
                r="24"
                stroke="url(#emGold)"
                strokeWidth="5.2"
              />
              <circle
                cx="80"
                cy="54"
                r="20.4"
                stroke="#F7E5B8"
                strokeWidth="0.9"
                opacity="0.75"
              />
            </g>
            <path
              ref={emWeaveRef}
              d="M62 34.4 A24 24 0 0 1 71.5 59"
              stroke="url(#emGold)"
              strokeWidth="5.4"
              strokeLinecap="round"
              style={{ opacity: 0 }}
            />
            <g
              ref={emDiamondRef}
              style={{ opacity: 0, transformOrigin: "80px 24px" }}
            >
              <polygon points="80,14 88.5,22 80,30 71.5,22" fill="url(#emGold)" />
              <polygon points="80,14 88.5,22 80,22" fill="#FFF7DF" />
              <polygon points="80,14 71.5,22 80,22" fill="#EBD092" />
              <path
                d="M80 4 L81.5 10.5 L88 12 L81.5 13.5 L80 20 L78.5 13.5 L72 12 L78.5 10.5 Z"
                fill="#EAD093"
              />
            </g>
          </svg>
        </div>

        <h1 className="intro-wordmark" ref={wordmarkRef}>
          <span className="intro-wordmark-nikah">Nikah</span>
          <span className="intro-wordmark-in">in</span>
        </h1>

        <div className="intro-divider" ref={dividerRef} aria-hidden="true">
          <span className="intro-div-line" ref={divLRef} />
          <span className="intro-div-gem" ref={divGemRef} />
          <span className="intro-div-line" ref={divRRef} />
        </div>

        <p className="intro-slogan" ref={sloganRef}>
          Nikahin tanpa ribet
        </p>

        <div className="intro-cta-wrap" ref={ctaWrapRef}>
          <button
            type="button"
            className="intro-cta-btn"
            onClick={() => navigateSmoothly("/start")}
          >
            <span>Get Started</span>
            <span className="intro-cta-arrow" aria-hidden="true">
              →
            </span>
          </button>

          {/* Hairline gold divider + 2 calm links */}
          <div className="mt-1 flex flex-col items-center gap-2.5">
            <div
              className="h-px w-44 bg-gradient-to-r from-transparent via-[#C89F52]/55 to-transparent"
              aria-hidden="true"
            />
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm">
              <button
                type="button"
                onClick={() => setActiveModal("about")}
                className="min-h-[44px] px-2 font-medium text-[#4E5C75] transition-colors hover:text-[#122344]"
              >
                Tentang Nikahin
              </button>
              <span className="text-[#C89F52]/70" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => setActiveModal("login")}
                className="min-h-[44px] px-2 font-medium text-[#4E5C75] transition-colors hover:text-[#122344]"
              >
                Sudah punya akun?{" "}
                <span className="font-semibold text-[#122344] underline decoration-[#C89F52]/70 underline-offset-4">
                  Masuk
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => replayFnRef.current?.()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-medium tracking-wide text-[#727F96] transition-colors hover:text-[#122344]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Putar ulang intro
            </button>
          </div>
        </div>
      </div>

      <canvas
        ref={cvFrontRef}
        className="pointer-events-none absolute inset-0 z-[12]"
        aria-hidden="true"
      />

      {/* Stationery Modals: Tentang Nikahin & Masuk */}
      <AnimatePresence>
        {activeModal !== null && (
          <motion.div
            key="intro-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setActiveModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#101B30]/45 p-4 backdrop-blur-md"
          >
            {activeModal === "about" ? (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="about-modal-title"
                initial={{ opacity: 0, y: 18, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-lg overflow-hidden rounded-[28px] border border-[#C89F52]/35 bg-[#FFFEFC] p-6 shadow-2xl sm:p-8"
              >
                <div
                  className="pointer-events-none absolute inset-3 rounded-[20px] border border-[#C89F52]/20"
                  aria-hidden="true"
                />

                <div className="relative flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9A7124]">
                      Tentang Nikahin
                    </p>
                    <h2
                      id="about-modal-title"
                      className="mt-1 font-serif text-3xl font-semibold text-[#122344]"
                    >
                      Merencanakan hari bahagia,{" "}
                      <span className="italic text-[#9A7124]">tanpa riuh.</span>
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    aria-label="Tutup modal"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#4E5C75] transition-colors hover:bg-[#EEF2F9] hover:text-[#122344]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <p className="relative mt-3 text-sm leading-relaxed text-[#4E5C75]">
                  Nikahin menyatukan tabungan, budget, catatan survey vendor, dan
                  arah konsep pernikahan kalian dalam satu ruang tenang yang
                  nyaman dibuka berdua. Tanpa tabel rumit, tanpa drama catatan
                  tercecer di grup chat.
                </p>

                <div className="relative mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {PILLARS.map((pillar) => {
                    const Icon = pillar.icon;
                    return (
                      <div
                        key={pillar.title}
                        className="rounded-2xl border border-[#122344]/8 bg-[#F6F8FB]/80 p-3.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#122344] text-[#EAD093]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <h3 className="text-sm font-semibold text-[#122344]">
                            {pillar.title}
                          </h3>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#4E5C75]">
                          {pillar.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="relative mt-5 flex items-start gap-2.5 rounded-2xl bg-[#FBF6EA] px-4 py-3 text-xs text-[#6B4F19]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7124]" />
                  <span>
                    <strong>Mulai tanpa daftar.</strong> Data sementara tersimpan
                    privat di perangkatmu — kamu bebas menyimpannya ke akun dan
                    mengundang pasangan kapan saja.
                  </span>
                </div>

                <div className="relative mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="min-h-[44px] rounded-full px-5 text-sm font-medium text-[#4E5C75] transition-colors hover:bg-[#EEF2F9] hover:text-[#122344]"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateSmoothly("/start")}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#122344] px-6 text-sm font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-[#1E3663]"
                  >
                    <span>Mulai Sekarang</span>
                    <ArrowRight className="h-4 w-4 text-[#EAD093]" />
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="login-modal-title"
                initial={{ opacity: 0, y: 18, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-md overflow-hidden rounded-[28px] border border-[#C89F52]/35 bg-[#FFFEFC] p-6 shadow-2xl sm:p-8"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9A7124]">
                      {authTab === "signin"
                        ? "Selamat Datang Kembali"
                        : "Simpan Ruang Pernikahan"}
                    </p>
                    <h2
                      id="login-modal-title"
                      className="mt-1 font-serif text-3xl font-semibold text-[#122344]"
                    >
                      {authTab === "signin"
                        ? "Masuk ke ruang kalian"
                        : "Daftar akun Nikahin"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    aria-label="Tutup modal masuk"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#4E5C75] transition-colors hover:bg-[#EEF2F9] hover:text-[#122344] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89F52]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Mode Switcher: Masuk / Daftar */}
                <div
                  role="tablist"
                  aria-label="Pilih mode autentikasi"
                  className="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-[#EEF2F9] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authTab === "signin"}
                    onClick={() => {
                      setAuthTab("signin");
                      setLoginNotice(null);
                    }}
                    className={`min-h-[44px] rounded-xl text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89F52] ${
                      authTab === "signin"
                        ? "bg-white text-[#122344] shadow-sm"
                        : "text-[#526078] hover:text-[#122344]"
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authTab === "signup"}
                    onClick={() => {
                      setAuthTab("signup");
                      setLoginNotice(null);
                    }}
                    className={`min-h-[44px] rounded-xl text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89F52] ${
                      authTab === "signup"
                        ? "bg-white text-[#122344] shadow-sm"
                        : "text-[#526078] hover:text-[#122344]"
                    }`}
                  >
                    Daftar Baru
                  </button>
                </div>

                {/* Primary Google 1-Click CTA */}
                <button
                  type="button"
                  disabled={isAuthLoading}
                  onClick={() => void handleGoogleSignIn()}
                  className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-3 rounded-2xl border border-[#122344]/15 bg-white px-4 text-sm font-semibold text-[#122344] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C89F52]/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89F52] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.28A7.2 7.2 0 0 1 4.92 12c0-.79.14-1.56.38-2.28v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4.01-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4.01 3.1c.94-2.84 3.58-4.95 6.7-4.95Z"
                    />
                  </svg>
                  <span>
                    {authTab === "signin"
                      ? "Masuk dengan Google (1-Klik)"
                      : "Daftar dengan Google (1-Klik)"}
                  </span>
                </button>

                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[#122344]/10" />
                  <span className="text-xs font-medium text-[#66738A]">
                    atau pakai email
                  </span>
                  <span className="h-px flex-1 bg-[#122344]/10" />
                </div>

                <form onSubmit={(e) => void handleEmailAuth(e)} className="space-y-3.5">
                  {authTab === "signup" && (
                    <div>
                      <label
                        htmlFor="intro-login-name"
                        className="mb-1.5 block text-xs font-semibold text-[#122344]"
                      >
                        Nama Panggilan
                      </label>
                      <input
                        id="intro-login-name"
                        type="text"
                        autoComplete="name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Mis. Raka"
                        className="min-h-[44px] w-full rounded-xl border border-[#122344]/15 bg-[#F6F8FB]/70 px-3.5 text-sm text-[#101B30] placeholder:text-[#7A869B] focus:border-[#C89F52] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C89F52]/40"
                      />
                    </div>
                  )}
                  <div>
                    <label
                      htmlFor="intro-login-email"
                      className="mb-1.5 block text-xs font-semibold text-[#122344]"
                    >
                      Email
                    </label>
                    <input
                      id="intro-login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="raka@contoh.id"
                      className="min-h-[44px] w-full rounded-xl border border-[#122344]/15 bg-[#F6F8FB]/70 px-3.5 text-sm text-[#101B30] placeholder:text-[#7A869B] focus:border-[#C89F52] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C89F52]/40"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="intro-login-password"
                      className="mb-1.5 block text-xs font-semibold text-[#122344]"
                    >
                      Kata Sandi
                    </label>
                    <input
                      id="intro-login-password"
                      type="password"
                      autoComplete={
                        authTab === "signin" ? "current-password" : "new-password"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        authTab === "signup" ? "Minimal 8 karakter" : "••••••••"
                      }
                      className="min-h-[44px] w-full rounded-xl border border-[#122344]/15 bg-[#F6F8FB]/70 px-3.5 text-sm text-[#101B30] placeholder:text-[#7A869B] focus:border-[#C89F52] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C89F52]/40"
                    />
                  </div>

                  {loginNotice && (
                    <p
                      role="alert"
                      className={`rounded-xl px-3.5 py-2.5 text-xs font-medium leading-relaxed ${
                        loginTone === "info"
                          ? "bg-[#FBF6EA] text-[#6B4F19]"
                          : "bg-[#FFF1F2] text-[#BE123C]"
                      }`}
                    >
                      {loginNotice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isAuthLoading}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#122344] px-4 text-sm font-semibold text-white shadow-md transition-colors hover:bg-[#1E3663] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89F52] disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {isAuthLoading && (
                      <Loader2 className="h-4 w-4 animate-spin text-[#EAD093]" />
                    )}
                    <span>
                      {authTab === "signin"
                        ? "Masuk ke Beranda"
                        : "Buat Akun & Sinkronkan"}
                    </span>
                  </button>
                </form>

                <p className="mt-4 text-center text-xs text-[#526078]">
                  Ingin lihat-lihat dulu?{" "}
                  <button
                    type="button"
                    onClick={() => navigateSmoothly("/start")}
                    className="min-h-[44px] px-1 font-semibold text-[#122344] underline decoration-[#C89F52] underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89F52]"
                  >
                    Coba dulu tanpa daftar
                  </button>
                </p>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.main>
  );
}
