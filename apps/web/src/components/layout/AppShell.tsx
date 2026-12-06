"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Home,
  Palette,
  PiggyBank,
  Plus,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { MilestoneCelebration } from "@/components/features/home/MilestoneCelebration";
import { QuickRecordModal } from "@/components/features/home/QuickRecordModal";
import { CoupleInviteModal } from "@/components/features/home/CoupleInviteModal";
import { AiConciergePanel } from "@/components/features/ai/AiConciergePanel";
import { useGuestWorkspace } from "@/lib/guest-store";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/home", label: "Beranda", icon: Home },
  { href: "/tabungan", label: "Tabungan", icon: PiggyBank },
  { href: "/budget", label: "Budget", icon: Wallet },
  { href: "/vendor", label: "Vendor", icon: Building2 },
  { href: "/konsep", label: "Konsep", icon: Palette },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { mode, memberCount } = useGuestWorkspace();
  const [quickOpen, setQuickOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [aiSheetOpen, setAiSheetOpen] = useState(false);

  const logoHref = pathname === "/home" ? "/" : "/home";
  const isAuthenticated = mode === "authenticated";
  const statusPillText = isAuthenticated
    ? memberCount >= 2
      ? "Tersinkron berdua · Ruang pasangan"
      : "Tersinkron · Undang pasangan →"
    : "Mode tamu · Simpan & undang pasangan →";

  return (
    <div className="relative min-h-screen overflow-x-clip bg-canvas pb-28 text-ink-primary md:pb-32">
      {/* Subtle Ambient Spatial Wash */}
      <div
        className="pointer-events-none fixed inset-0 -z-0 opacity-85"
        style={{
          background:
            "radial-gradient(60% 42% at 15% 0%, var(--brand-tint), transparent 68%), radial-gradient(48% 38% at 90% 8%, var(--brand-accent-tint), transparent 72%)",
        }}
        aria-hidden="true"
      />

      {/* Slim Floating Top Bar — ZERO Left Sidebar! */}
      <header className="sticky top-0 z-40 border-b border-brand-primary/[0.06] bg-canvas/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={logoHref}
              title={
                pathname === "/home"
                  ? "Kembali ke layar intro Nikahin"
                  : "Ke Beranda Nikahin"
              }
              className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-full pr-1"
            >
              <svg viewBox="0 0 88 52" className="h-6 w-auto sm:h-7" fill="none" aria-hidden="true">
                <circle cx="31" cy="28" r="17" stroke="var(--brand-accent)" strokeWidth="3.6" />
                <circle cx="57" cy="28" r="17" stroke="var(--brand-primary)" strokeWidth="2.8" />
                <path d="M57 5 L61.5 10.5 L57 15 L52.5 10.5 Z" fill="var(--brand-accent)" />
              </svg>
              <span className="font-serif text-xl font-semibold tracking-tight text-brand-primary sm:text-2xl">
                Nikah<span className="italic text-brand-accent">in</span>
              </span>
            </Link>

            {/* Dynamic Session / Guest Pill */}
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="hidden min-h-[38px] items-center gap-2 rounded-full border border-brand-border-accent bg-white/85 px-3.5 text-xs font-medium text-ink-secondary shadow-sm transition-colors hover:bg-brand-accent-tint hover:text-brand-primary lg:inline-flex"
            >
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  isAuthenticated ? "bg-emerald-500" : "bg-brand-accent",
                )}
              />
              <span>{statusPillText}</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Compact Mobile Invite Icon */}
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              aria-label="Mode tamu: simpan dan undang pasangan"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-brand-border-accent bg-white/90 text-brand-primary shadow-sm lg:hidden"
            >
              <Users className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-brand-primary/15 bg-white/95 px-3.5 text-xs font-semibold text-brand-primary shadow-sm transition-all hover:border-brand-accent hover:bg-brand-accent-tint sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4 text-brand-accent-dark" />
              <span className="hidden sm:inline">Catat Cepat</span>
              <span className="sm:hidden">Catat</span>
            </button>

            <button
              type="button"
              onClick={() => setAiSheetOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-brand-primary to-brand-primary-soft px-3.5 text-xs font-semibold text-white shadow-jewel transition-transform hover:-translate-y-0.5 sm:px-4 sm:text-sm"
            >
              <Sparkles className="h-4 w-4 text-brand-accent-light" />
              <span className="hidden md:inline">Tanya AI · Bantu Catat</span>
              <span className="md:hidden">AI</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="relative z-10 mx-auto max-w-[1380px] px-4 pt-5 sm:px-6 lg:px-10 lg:pt-7">
        {children}
      </main>

      {/* Desktop Floating Liquid-Glass Navigation Dock + AI Orb */}
      <nav
        aria-label="Navigasi utama Nikahin"
        className="fixed bottom-5 left-1/2 z-40 hidden -translate-x-1/2 items-center gap-3 md:flex"
      >
        <div className="glass-dock flex items-center gap-1 rounded-full p-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
                  active
                    ? "text-white"
                    : "text-ink-secondary hover:text-brand-primary",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="dock-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-brand-primary shadow-md"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setAiSheetOpen(true)}
          aria-label="Buka Asisten AI Nikahin"
          className="flex h-14 w-14 items-center justify-center rounded-full border border-brand-accent-light/60 bg-gradient-to-br from-brand-primary via-brand-primary-soft to-brand-primary text-brand-accent-light shadow-jewel transition-transform hover:scale-105"
        >
          <Sparkles className="h-5 w-5" />
        </button>
      </nav>

      {/* Mobile Floating Liquid-Glass Dock with Raised Center AI Orb (390px-safe, 0 overflow) */}
      <nav
        aria-label="Navigasi mobile Nikahin"
        className="fixed inset-x-2.5 bottom-3 z-40 mx-auto max-w-[420px] md:hidden"
      >
        <div className="glass-dock relative grid grid-cols-5 items-center rounded-[26px] px-1.5 py-1.5">
          {NAV_ITEMS.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-colors",
                  active ? "text-white" : "text-ink-secondary",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="dock-pill-mobile"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0.5 rounded-2xl bg-brand-primary"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10 truncate">{item.label}</span>
              </Link>
            );
          })}

          {/* Raised Center AI Orb */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setAiSheetOpen(true)}
              aria-label="Buka Asisten AI Nikahin"
              className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-brand-primary via-brand-primary-soft to-brand-primary text-brand-accent-light shadow-jewel active:scale-95"
            >
              <Sparkles className="h-5 w-5" />
            </button>
          </div>

          {NAV_ITEMS.slice(2, 4).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-colors",
                  active ? "text-white" : "text-ink-secondary",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="dock-pill-mobile"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0.5 rounded-2xl bg-brand-primary"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10 truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global AI Concierge Sheet (Mobile & Quick Trigger from Top Bar/Orb) */}
      <AnimatePresence>
        {aiSheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAiSheetOpen(false)}
            className="fixed inset-0 z-[55] flex items-end justify-center bg-[#101B30]/40 backdrop-blur-sm md:items-center md:justify-end md:p-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Asisten Nikahin"
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-t-[28px] border border-brand-border-accent bg-white/95 p-5 shadow-2xl backdrop-blur-xl md:rounded-[28px]"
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <QuickRecordModal open={quickOpen} onClose={() => setQuickOpen(false)} />
      <CoupleInviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
      />
      <MilestoneCelebration />
    </div>
  );
}
