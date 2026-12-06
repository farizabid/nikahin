"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface UseSpotlight3DOptions {
  /** Max 3D tilt angle in degrees along X/Y axes (default: 5.5) */
  maxTiltDeg?: number;
  /** Scale of the focused/spotlighted card (default: 1.03) */
  focusScale?: number;
  /** Scale of background cards while one card is spotlighted (default: 0.97) */
  dimScale?: number;
  /** Spring damping factor for transform interpolation (default: 0.11) */
  ease?: number;
  /** Spring damping factor for specular light position (default: 0.14) */
  lightEase?: number;
  /** Disable 3D tilt manually */
  disabled?: boolean;
}

interface SpringState {
  rx: number;
  ry: number;
  trx: number;
  try: number;
  sc: number;
  tsc: number;
  lx: number;
  ly: number;
  tlx: number;
  tly: number;
}

function createInitialSpring(): SpringState {
  return {
    rx: 0,
    ry: 0,
    trx: 0,
    try: 0,
    sc: 1,
    tsc: 1,
    lx: 50,
    ly: 50,
    tlx: 50,
    tly: 50,
  };
}

export function useSpotlight3D(options: UseSpotlight3DOptions = {}) {
  const {
    maxTiltDeg = 5.5,
    focusScale = 1.03,
    dimScale = 0.97,
    ease = 0.11,
    lightEase = 0.14,
    disabled = false,
  } = options;

  const [motionDisabled, setMotionDisabled] = useState(false);

  const surfacesRef = useRef<Map<string, HTMLElement>>(new Map());
  const springsRef = useRef<Map<string, SpringState>>(new Map());
  const rafIdRef = useRef<number | null>(null);
  const focusedIdRef = useRef<string | null>(null);

  const isDisabled = disabled || motionDisabled;

  const getSpring = useCallback((id: string): SpringState => {
    let spring = springsRef.current.get(id);
    if (!spring) {
      spring = createInitialSpring();
      springsRef.current.set(id, spring);
    }
    return spring;
  }, []);

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const clearAllStyles = useCallback(() => {
    surfacesRef.current.forEach((el) => {
      el.style.transform = "";
      el.style.removeProperty("--lx");
      el.style.removeProperty("--ly");
    });
    springsRef.current.forEach((s) => {
      s.rx = 0;
      s.ry = 0;
      s.trx = 0;
      s.try = 0;
      s.sc = 1;
      s.tsc = 1;
      s.lx = 50;
      s.ly = 50;
      s.tlx = 50;
      s.tly = 50;
    });
  }, []);

  const startLoop = useCallback(() => {
    if (isDisabled || typeof window === "undefined") return;
    if (rafIdRef.current !== null) return;

    const tick = () => {
      let stillMoving = false;

      surfacesRef.current.forEach((el, id) => {
        const s = getSpring(id);

        s.rx += (s.trx - s.rx) * ease;
        s.ry += (s.try - s.ry) * ease;
        s.sc += (s.tsc - s.sc) * ease;
        s.lx += (s.tlx - s.lx) * lightEase;
        s.ly += (s.tly - s.ly) * lightEase;

        const moving =
          Math.abs(s.trx - s.rx) > 0.012 ||
          Math.abs(s.try - s.ry) > 0.012 ||
          Math.abs(s.tsc - s.sc) > 0.0006 ||
          Math.abs(s.tlx - s.lx) > 0.12 ||
          Math.abs(s.tly - s.ly) > 0.12;

        if (moving) {
          stillMoving = true;
        } else {
          s.rx = s.trx;
          s.ry = s.try;
          s.sc = s.tsc;
          s.lx = s.tlx;
          s.ly = s.tly;
        }

        const isIdentity =
          Math.abs(s.rx) < 0.01 &&
          Math.abs(s.ry) < 0.01 &&
          Math.abs(s.sc - 1) < 0.0005;

        if (isIdentity && focusedIdRef.current === null) {
          el.style.transform = "";
        } else {
          el.style.transform = `scale(${s.sc.toFixed(4)}) rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg)`;
        }
        el.style.setProperty("--lx", `${s.lx.toFixed(1)}%`);
        el.style.setProperty("--ly", `${s.ly.toFixed(1)}%`);
      });

      if (stillMoving) {
        rafIdRef.current = window.requestAnimationFrame(tick);
      } else {
        rafIdRef.current = null;
      }
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
  }, [ease, getSpring, isDisabled, lightEase]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarseMq = window.matchMedia("(pointer: coarse)");

    const syncPreference = () => {
      const nextDisabled = reducedMq.matches || coarseMq.matches;
      setMotionDisabled(nextDisabled);
      if (nextDisabled) {
        stopLoop();
        clearAllStyles();
      }
    };

    syncPreference();

    const onBlur = () => {
      stopLoop();
      focusedIdRef.current = null;
      clearAllStyles();
    };

    reducedMq.addEventListener("change", syncPreference);
    coarseMq.addEventListener("change", syncPreference);
    window.addEventListener("blur", onBlur);

    return () => {
      stopLoop();
      reducedMq.removeEventListener("change", syncPreference);
      coarseMq.removeEventListener("change", syncPreference);
      window.removeEventListener("blur", onBlur);
    };
  }, [clearAllStyles, stopLoop]);

  const registerSurface = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) {
        surfacesRef.current.set(id, el);
      } else {
        surfacesRef.current.delete(id);
        springsRef.current.delete(id);
      }
    },
    [],
  );

  const setFocusedId = useCallback(
    (id: string | null) => {
      focusedIdRef.current = id;
      if (isDisabled) return;

      surfacesRef.current.forEach((_, itemId) => {
        const s = getSpring(itemId);
        if (!id) {
          s.trx = 0;
          s.try = 0;
          s.tsc = 1;
          s.tlx = 50;
          s.tly = 50;
        } else if (itemId === id) {
          s.tsc = focusScale;
        } else {
          s.trx = 0;
          s.try = 0;
          s.tsc = dimScale;
        }
      });

      startLoop();
    },
    [dimScale, focusScale, getSpring, isDisabled, startLoop],
  );

  const handlePointerMove = useCallback(
    (
      id: string,
      clientX: number,
      clientY: number,
      boundsElement: HTMLElement,
    ) => {
      if (isDisabled) return;
      const rect = boundsElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const s = getSpring(id);

      s.try = (px - 0.5) * (maxTiltDeg * 2);
      s.trx = (0.5 - py) * (maxTiltDeg * 2);
      s.tlx = px * 100;
      s.tly = py * 100;

      startLoop();
    },
    [getSpring, isDisabled, maxTiltDeg, startLoop],
  );

  const resetAll = useCallback(() => {
    focusedIdRef.current = null;
    if (isDisabled) {
      clearAllStyles();
      return;
    }
    surfacesRef.current.forEach((_, itemId) => {
      const s = getSpring(itemId);
      s.trx = 0;
      s.try = 0;
      s.tsc = 1;
      s.tlx = 50;
      s.tly = 50;
    });
    startLoop();
  }, [clearAllStyles, getSpring, isDisabled, startLoop]);

  return {
    registerSurface,
    setFocusedId,
    handlePointerMove,
    resetAll,
    isMotionDisabled: isDisabled,
  };
}
