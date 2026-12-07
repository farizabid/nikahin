"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Building2,
  Home,
  Palette,
  PiggyBank,
  Plus,
  Receipt,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { MilestoneCelebration } from "@/components/features/home/MilestoneCelebration";
import { QuickRecordModal } from "@/components/features/home/QuickRecordModal";
import { CoupleInviteModal } from "@/components/features/home/CoupleInviteModal";
import { SakuraSidePetals } from "@/components/features/home/SakuraSidePetals";
import { AiConciergePanel } from "@/components/features/ai/AiConciergePanel";
import { useGuestWorkspace } from "@/lib/guest-store";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/home", label: "Beranda", icon: Home },
  { href: "/tabungan", label: "Tabungan", icon: PiggyBank },
  { href: "/budget", label: "Budget", icon: Wallet },
  { href: "/pengeluaran", label: "Pengeluaran", shortLabel: "Bayar", icon: Receipt },
  { href: "/vendor", label: "Vendor", icon: Building2 },
  { href: "/konsep", label: "Konsep", icon: Palette },
] as const;

const MOBILE_PRIMARY_NAV = [
  NAV_ITEMS[0], // Beranda
  NAV_ITEMS[1], // Tabungan
  NAV_ITEMS[2], // Budget
  NAV_ITEMS[3], // Pengeluaran (Bayar)
] as const;

const MOBILE_SECONDARY_NAV = [
  NAV_ITEMS[4], // Vendor
  NAV_ITEMS[5], // Konsep
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { mode, memberCount, syncError, clearSyncError } = useGuestWorkspace();
  const [quickOpen, setQuickOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [aiSheetOpen, setAiSheetOpen] = useState(false);
  const [aiSheetMounted, setAiSheetMounted] = useState(false);

  const openAiSheet = () => {
    setAiSheetMounted(true);
    setAiSheetOpen(true);
  };

  useEffect(() => {
    if (!aiSheetOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAiSheetOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [aiSheetOpen]);

  const logoHref = pathname === "/home" ? "/" : "/home";
  const isAuthenticated = mode === "authenticated";
  const statusPillText = isAuthenticated
    ? memberCount >= 2
      ? "Tersinkron berdua · Ruang pasangan"
      : "Tersinkron · Undang pasangan →"
    : "Mode tamu · Simpan & undang pasangan →";

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip bg-canvas text-ink-primary">
      {/* Subtle Ambient Spatial Wash */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 -z-0 opacity-85"
        style={{
          height: "100lvh",
          transform: "translate3d(0, 0, 0)",
          background:
            "radial-gradient(60% 42% at 15% 0%, var(--brand-tint), transparent 68%), radial-gradient(48% 38% at 90% 8%, var(--brand-accent-tint), transparent 72%)",
        }}
        aria-hidden="true"
      />

      {/* Ambient Falling Sakura Petals (Pure GPU CSS, Left & Right margins across ALL app tabs) */}
      <SakuraSidePetals />

      {/* Solid Fixed Top Bar — 100% opaque on Mobile & Desktop, hosts Desktop Nav so ZERO floating bottom bar overlaps content */}
      <header
        className="fixed inset-x-0 top-0 z-30 border-b border-brand-primary/10 bg-canvas shadow-[0_4px_18px_-12px_rgba(16,27,48,0.16)]"
        style={{
          backgroundColor: "var(--bg-canvas)",
          transform: "translate3d(0, 0, 0)",
          backfaceVisibility: "hidden",
        }}
      >
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-2 px-4 sm:px-6 lg:gap-3 lg:px-8 xl:px-10">
          {/* Left: Brand Wordmark */}
          <div className="flex min-w-0 shrink-0 items-center gap-2 lg:gap-3">
            <Link
              href={logoHref}
              title={
                pathname === "/home"
                  ? "Kembali ke layar intro Nikahin"
                  : "Ke Beranda Nikahin"
              }
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full pr-1 lg:gap-2"
            >
              <svg viewBox="0 0 88 52" className="h-5 w-auto sm:h-6 lg:h-7" fill="none" aria-hidden="true">
                <circle cx="31" cy="28" r="17" stroke="var(--brand-accent)" strokeWidth="3.6" />
                <circle cx="57" cy="28" r="17" stroke="var(--brand-primary)" strokeWidth="2.8" />
                <path d="M57 5 L61.5 10.5 L57 15 L52.5 10.5 Z" fill="var(--brand-accent)" />
              </svg>
              <span className="font-serif text-lg font-semibold tracking-tight text-brand-primary sm:text-xl lg:text-2xl">
                Nikah<span className="italic text-brand-accent">in</span>
              </span>
            </Link>
          </div>

          {/* Center (Desktop md+): Clean Horizontal Pill Navigation — ZERO bottom overlap on cards & ZERO clipping on narrow md! */}
          <nav
            aria-label="Navigasi utama Nikahin"
            className="hidden min-w-0 items-center gap-0.5 rounded-full border border-brand-primary/10 bg-white/95 p-1 shadow-sm md:flex lg:gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const compactLabel =
                "shortLabel" in item ? item.shortLabel : item.label;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold transition-colors lg:px-3 lg:text-[13px] xl:px-3.5",
                    active
                      ? "bg-brand-primary text-white shadow-sm"
                      : "text-ink-secondary hover:bg-brand-tint hover:text-brand-primary",
                  )}
                >
                  <Icon className="hidden h-4 w-4 shrink-0 lg:block" />
                  <span className="lg:hidden">{compactLabel}</span>
                  <span className="hidden lg:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Session/Invite + Quick Record + Desktop AI Button */}
          <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              aria-label={statusPillText}
              title={statusPillText}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-brand-border-accent bg-white text-brand-primary shadow-sm transition-colors hover:bg-brand-accent-tint xl:w-auto xl:gap-2 xl:px-3.5"
            >
              <span
                className={cn(
                  "absolute right-2 top-2 h-2 w-2 rounded-full xl:static",
                  isAuthenticated ? "bg-emerald-500" : "bg-brand-accent",
                )}
              />
              <Users className="h-4 w-4 xl:hidden" />
              <span className="hidden text-xs font-medium text-ink-secondary xl:inline">
                {isAuthenticated
                  ? memberCount >= 2
                    ? "Tersinkron berdua"
                    : "Undang pasangan"
                  : "Mode tamu"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-brand-primary/15 bg-white px-3 text-xs font-semibold text-brand-primary shadow-sm transition-colors hover:border-brand-accent hover:bg-brand-accent-tint lg:px-4 lg:text-sm"
            >
              <Plus className="h-4 w-4 text-brand-accent-dark" />
              <span className="hidden lg:inline">Catat Cepat</span>
              <span className="lg:hidden">Catat</span>
            </button>

            {/* Desktop AI Trigger (hidden on mobile because mobile has dedicated raised center AI Orb in bottom bar) */}
            <button
              type="button"
              onClick={openAiSheet}
              className="hidden min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-brand-primary to-brand-primary-soft px-3 text-xs font-semibold text-white shadow-jewel transition-transform hover:-translate-y-0.5 md:inline-flex lg:gap-2 lg:px-4 lg:text-sm"
            >
              <Sparkles className="h-4 w-4 text-brand-accent-light" />
              <span className="hidden lg:inline">Tanya AI</span>
              <span className="lg:hidden">AI</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas — NO z-index stacking context so page modals/drawers (z-[70]) paint cleanly above top/bottom bars */}
      <main className="relative mx-auto max-w-[1380px] px-4 pb-28 pt-20 sm:px-6 sm:pt-24 md:pb-14 lg:px-10">
        {/* Mobile Quick Sub-Menu Strip (non-sticky, scrolls naturally) so Vendor & Konsep are always 1 tap away */}
        <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1 md:hidden">
          {MOBILE_SECONDARY_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                  active
                    ? "border-brand-primary bg-brand-primary text-white"
                    : "border-brand-primary/15 bg-white text-brand-primary",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
        {children}
      </main>

      {/* Mobile Solid Full-Width Bottom Navigation Bar (Flush bottom: 0, zero peeking gap, symmetric 5 slots with center AI Orb) */}
      <nav
        aria-label="Navigasi mobile Nikahin"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-primary/10 bg-white shadow-[0_-6px_24px_-12px_rgba(16,27,48,0.16)] md:hidden"
        style={{
          backgroundColor: "#ffffff",
          paddingBottom: "env(safe-area-inset-bottom)",
          transform: "translate3d(0, 0, 0)",
          backfaceVisibility: "hidden",
        }}
      >
        <div className="mx-auto grid max-w-[460px] grid-cols-5 items-center px-2 py-1.5">
          {MOBILE_PRIMARY_NAV.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-colors",
                  active
                    ? "bg-brand-primary text-white shadow-sm"
                    : "text-ink-secondary",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}

          {/* Raised Center AI Orb */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={openAiSheet}
              aria-label="Buka Asisten AI Nikahin"
              className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-br from-brand-primary via-brand-primary-soft to-brand-primary text-brand-accent-light shadow-jewel active:scale-95"
            >
              <Sparkles className="h-5 w-5" />
            </button>
          </div>

          {MOBILE_PRIMARY_NAV.slice(2, 4).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const mobileLabel = "shortLabel" in item ? item.shortLabel : item.label;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-colors",
                  active
                    ? "bg-brand-primary text-white shadow-sm"
                    : "text-ink-secondary",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="max-w-full truncate">{mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global AI Concierge Sheet (Mobile & Quick Trigger from Top Bar/Orb — stays mounted after first open so chat state is preserved) */}
      {aiSheetMounted && (
        <div
          aria-hidden={!aiSheetOpen}
          onClick={() => setAiSheetOpen(false)}
          className={cn(
            "fixed inset-0 z-[70] flex items-end justify-center bg-[#101B30]/40 backdrop-blur-sm transition-opacity duration-200 md:items-center md:justify-end md:p-6",
            aiSheetOpen
              ? "visible pointer-events-auto opacity-100"
              : "invisible pointer-events-none opacity-0",
          )}
        >
          <div
            role="dialog"
            aria-modal={aiSheetOpen}
            aria-label="Asisten Nikahin"
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "relative w-full max-w-md rounded-t-[28px] border border-brand-border-accent bg-white/95 p-5 shadow-2xl backdrop-blur-xl transition-transform duration-200 ease-out md:rounded-[28px]",
              aiSheetOpen ? "translate-y-0" : "translate-y-6",
            )}
          >
            <button
              type="button"
              onClick={() => setAiSheetOpen(false)}
              aria-label="Tutup Asisten Nikahin"
              className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-brand-tint hover:text-brand-primary"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="pr-10">
              <AiConciergePanel compact />
            </div>
          </div>
        </div>
      )}

      <QuickRecordModal open={quickOpen} onClose={() => setQuickOpen(false)} />
      <CoupleInviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
      />
      <MilestoneCelebration />

      {/* Non-intrusive Sync Error Toast Banner */}
      <AnimatePresence>
        {syncError && (
          <motion.div
            role="alert"
            aria-live="assertive"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed right-4 top-20 z-[70] flex w-[calc(100vw-2rem)] max-w-sm items-start gap-3 rounded-2xl border border-rose-200 bg-white/95 p-3.5 text-rose-900 shadow-spatial backdrop-blur-md sm:right-6"
          >
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-rose-900">
                Sinkronisasi tertunda
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-rose-700">
                {syncError}
              </p>
            </div>
            <button
              type="button"
              onClick={clearSyncError}
              aria-label="Tutup notifikasi"
              className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
