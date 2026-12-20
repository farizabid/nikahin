"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  MapPin,
  Sparkles,
  Star,
  Wallet,
} from "lucide-react";
import { getCountdownParts } from "@repo/domain";
import { useGuestWorkspace } from "@/lib/guest-store";
import {
  getLocalMediaUrl,
  tryPresignedR2DownloadUrl,
} from "@/lib/media-store";
import { THEME_PRESETS, getThemeMeta } from "@/lib/themes";
import { cn, formatCompactIDR, formatIDR, formatIndoDate } from "@/lib/utils";
import { TwinRingHalo } from "./TwinRingHalo";
import { AiConciergePanel } from "@/components/features/ai/AiConciergePanel";

const STATUS_LABEL_MAP: Record<string, string> = {
  to_survey: "To Survey",
  scheduled: "Terjadwal",
  surveyed: "Sudah Survey",
  shortlist: "Shortlist",
  deal: "Deal",
  rejected: "Ditolak",
};

/**
 * Isolated 1-second countdown widget so ticking seconds NEVER re-render the rest of HomeDashboard.
 */
function WeddingCountdown({ targetDateIso }: { targetDateIso: string | null }) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!targetDateIso) return;
    const id = window.setInterval(() => {
      if (!document.hidden) {
        setNow(new Date());
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetDateIso]);

  const countdown = getCountdownParts(targetDateIso, now);

  if (!countdown.hasDate || countdown.isPast) {
    return (
      <Link
        href="/start"
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-border-accent bg-white/95 px-5 text-xs font-semibold text-brand-primary shadow-sm transition-colors hover:bg-brand-accent-tint"
      >
        <span>Atur rencana tanggal pernikahan</span>
        <ArrowUpRight className="h-3.5 w-3.5 text-brand-accent-dark" />
      </Link>
    );
  }

  return (
    <div className="space-y-2.5">
      <p className="hidden font-serif text-xl font-semibold text-brand-primary lg:block">
        {countdown.days} hari lagi menuju Hari-H
      </p>
      <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
        {[
          { value: String(countdown.days), label: "hari", highlight: true },
          {
            value: String(countdown.hours).padStart(2, "0"),
            label: "jam",
            highlight: false,
          },
          {
            value: String(countdown.minutes).padStart(2, "0"),
            label: "mnt",
            highlight: false,
          },
          {
            value: String(countdown.seconds).padStart(2, "0"),
            label: "dtk",
            highlight: false,
          },
        ].map((unit) => (
          <div
            key={unit.label}
            className={cn(
              "flex min-w-0 flex-col items-center rounded-2xl border px-2 py-2.5 shadow-sm sm:min-w-[70px] sm:px-3.5 sm:backdrop-blur-md",
              unit.highlight
                ? "border-brand-accent/60 bg-brand-primary text-white"
                : "border-brand-primary/10 bg-white/95 text-brand-primary",
            )}
          >
            <span className="font-serif text-xl font-semibold leading-none tabular-nums sm:text-2xl">
              {unit.value}
            </span>
            <span
              className={cn(
                "mt-1 text-[10px] font-medium",
                unit.highlight ? "text-brand-accent-light" : "text-ink-muted",
              )}
            >
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomeDashboard() {
  const {
    snapshot,
    mode,
    weddingId,
    savingsSummary,
    budgetSummary,
    setThemePreset,
  } = useGuestWorkspace();

  const targetDateIso = snapshot.profile.isDateUnsure
    ? null
    : snapshot.profile.targetDate;
  const activeTheme = getThemeMeta(snapshot.concept.themePreset);

  const featuredVendors = useMemo(
    () => snapshot.vendors.slice(0, 2),
    [snapshot.vendors],
  );

  // Hydrate cover photo/video URLs for featured vendors from IndexedDB or presigned storage
  const [vendorCoverUrls, setVendorCoverUrls] = useState<
    Record<string, string>
  >({});
  const coverUrlsRef = useRef<Record<string, string>>({});
  coverUrlsRef.current = vendorCoverUrls;
  const inflightCoversRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;

    for (const vendor of featuredVendors) {
      if (vendor.photoUrl) continue;
      const mediaList = vendor.surveyMedia ?? [];
      const coverItem =
        mediaList.find((m) => m.kind === "image") ??
        mediaList.find((m) => m.kind === "video");
      if (!coverItem) continue;
      if (
        coverUrlsRef.current[coverItem.id] ||
        inflightCoversRef.current.has(coverItem.id)
      ) {
        continue;
      }

      inflightCoversRef.current.add(coverItem.id);
      void (async () => {
        try {
          let resolvedUrl: string | null = coverItem.url ?? null;
          if (!resolvedUrl && coverItem.localMediaId) {
            resolvedUrl = await getLocalMediaUrl(coverItem.localMediaId);
          }
          if (
            !resolvedUrl &&
            coverItem.storageKey &&
            mode === "authenticated" &&
            weddingId
          ) {
            resolvedUrl = await tryPresignedR2DownloadUrl(
              weddingId,
              coverItem.storageKey,
            );
          }
          if (!cancelled && resolvedUrl) {
            setVendorCoverUrls((prev) =>
              prev[coverItem.id] === resolvedUrl
                ? prev
                : { ...prev, [coverItem.id]: resolvedUrl },
            );
          }
        } finally {
          inflightCoversRef.current.delete(coverItem.id);
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [featuredVendors, mode, weddingId]);

  useEffect(() => {
    return () => {
      for (const url of Object.values(coverUrlsRef.current)) {
        if (url.startsWith("blob:")) {
          URL.revokeObjectURL(url);
        }
      }
    };
  }, []);
  const actualCashBalance = savingsSummary.totalSaved - budgetSummary.totalSpent;
  const fundingGap = budgetSummary.totalAllocated - savingsSummary.totalSaved;
  const isCashNegative = actualCashBalance < 0;
  const isSavingsCoveringBudget =
    budgetSummary.totalAllocated > 0 &&
    savingsSummary.totalSaved >= budgetSummary.totalAllocated;
  const statusTone = budgetSummary.isOverbudget || isCashNegative
    ? "danger"
    : savingsSummary.progressPercent >= 50
      ? "ok"
      : "warn";
  const statusLabel = budgetSummary.isOverbudget
    ? "Perlu Cek Budget"
    : isCashNegative
      ? "Kas Tabungan Minus"
      : savingsSummary.isGoalReached
        ? "Target Tercapai"
        : savingsSummary.totalSaved === 0
          ? "Mulai Menabung"
          : "On Track";

  return (
    <div className="relative space-y-6 lg:space-y-7">
      {/* 1. Full-Width Hero Melati-Gold Romantis (Matches Penpot V2-D & V2-M 1-to-1) */}
      <section className="relative overflow-hidden rounded-[28px] border border-brand-border-accent bg-white shadow-spatial sm:rounded-[32px]">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-95"
          style={{
            backgroundImage: "url('/assets/home/melati-banner.jpg')",
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(68% 82% at 50% 50%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.84) 58%, rgba(255,255,255,0.34) 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col items-center gap-6 px-4 py-7 text-center sm:px-10 sm:py-9 lg:flex-row lg:items-center lg:justify-between lg:px-20 lg:py-10 lg:text-left">
          <div className="min-w-0 max-w-full">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-border-accent bg-white/90 px-3.5 py-1 text-[11px] font-semibold tracking-wide text-brand-accent-dark shadow-sm">
              <Sparkles className="h-3 w-3 text-brand-accent" />
              Hari Bahagia Kalian
            </span>

            <h1 className="mt-2.5 break-words font-script text-5xl leading-tight text-brand-primary sm:text-6xl lg:text-7xl">
              {snapshot.profile.partnerAName} &amp;{" "}
              {snapshot.profile.partnerBName}
            </h1>

            <p className="mt-1 text-xs font-medium text-ink-secondary sm:text-sm">
              {targetDateIso
                ? `${formatIndoDate(snapshot.profile.targetDate)} · `
                : ""}
              {snapshot.concept.themeTitle || activeTheme.name}
            </p>
          </div>

          <div
            className="hidden h-28 w-px shrink-0 bg-brand-border-accent/80 lg:block"
            aria-hidden="true"
          />

          {/* Live Ticking Countdown — isolated so 1s ticks never re-render Beranda */}
          <div className="w-full max-w-[310px] shrink-0 lg:w-auto lg:max-w-none">
            <WeddingCountdown targetDateIso={targetDateIso} />
          </div>
        </div>
      </section>

      {/* Main 12-Col Spatial Grid below Hero */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-7">
        {/* Left Spatial Canvas (8 cols on lg+) */}
        <div className="min-w-0 space-y-6 lg:col-span-8 lg:space-y-7">
          {/* 2. Permukaan Dana Borderless (Twin-Ring Halo + Alokasi & Realisasi Budget) */}
          <section className="spatial-surface rounded-[28px] p-5 sm:rounded-[32px] sm:p-7">
          <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
            {/* Left: Twin-Ring Gold Progress Halo */}
            <div className="flex flex-col items-center md:col-span-5">
              <TwinRingHalo
                savingsPercent={savingsSummary.progressPercent}
                budgetPercent={budgetSummary.spentPercent}
                statusLabel={statusLabel}
                statusTone={statusTone}
              />

              <div className="mt-5 grid w-full max-w-[260px] grid-cols-2 gap-3 rounded-2xl bg-brand-tint/65 p-3 text-center">
                <div>
                  <p className="text-[11px] font-medium text-ink-muted">
                    Terkumpul
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-brand-primary tabular-nums">
                    {formatCompactIDR(savingsSummary.totalSaved)}
                  </p>
                </div>
                <div className="border-l border-brand-primary/10">
                  <p className="text-[11px] font-medium text-ink-muted">
                    Target Dana
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-brand-accent-dark tabular-nums">
                    {formatCompactIDR(savingsSummary.goalAmount)}
                  </p>
                </div>
              </div>

              {/* ST-06 AC1 & AC3: Sisa Kas Tabungan Aktual & Indikator Kecukupan Dana vs Budget */}
              <div className="mt-3 w-full max-w-[260px] space-y-2">
                <div
                  className={cn(
                    "rounded-2xl border px-3.5 py-2.5 text-left",
                    isCashNegative
                      ? "border-rose-200 bg-rose-50/90"
                      : "border-brand-primary/10 bg-white/90",
                  )}
                >
                  <p
                    className={cn(
                      "flex items-center gap-1.5 text-[11px] font-semibold",
                      isCashNegative ? "text-rose-700" : "text-ink-secondary",
                    )}
                  >
                    {isCashNegative ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                    ) : (
                      <Wallet className="h-3.5 w-3.5 shrink-0 text-brand-accent-dark" />
                    )}
                    <span>Sisa Kas Tabungan Aktual</span>
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-base font-bold tabular-nums",
                      isCashNegative ? "text-rose-600" : "text-brand-primary",
                    )}
                  >
                    {formatIDR(actualCashBalance)}
                  </p>
                  {isCashNegative && (
                    <p className="mt-0.5 text-[11px] font-medium text-rose-600">
                      Pengeluaran melebihi total tabungan masuk
                    </p>
                  )}
                </div>

                {fundingGap > 0 ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-left">
                    <p className="text-[11px] font-semibold text-amber-900">
                      Kekurangan Dana vs Budget
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-amber-800 tabular-nums">
                      {formatIDR(fundingGap)}
                    </p>
                  </div>
                ) : isSavingsCoveringBudget ? (
                  <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-left text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    <span>Tabungan sudah cukup menutup total budget</span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Right: Alokasi & Realisasi Budget (Borderless thin bars) */}
            <div className="md:col-span-7">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-accent-dark">
                    Alokasi &amp; Realisasi Budget
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-brand-primary sm:text-3xl">
                    {formatCompactIDR(budgetSummary.totalSpent)}{" "}
                    <span className="text-base font-sans font-normal text-ink-secondary">
                      dari {formatCompactIDR(budgetSummary.totalAllocated)}
                    </span>
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/tabungan"
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-brand-tint px-3.5 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-accent-tint"
                  >
                    <span>Tabungan</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/budget"
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-brand-tint px-3.5 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-accent-tint"
                  >
                    <span>Budget</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/pengeluaran"
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-brand-tint px-3.5 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-accent-tint"
                  >
                    <span>Pengeluaran</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                {budgetSummary.categories.map((cat) => {
                  const pct = Math.min(100, cat.spentPercent);
                  const categoryStatus = cat.isOverbudget
                    ? "over"
                    : cat.spentPercent >= 80
                      ? "warning"
                      : "safe";
                  const barColor =
                    categoryStatus === "over"
                      ? "bg-rose-600"
                      : categoryStatus === "warning"
                        ? "bg-amber-500"
                        : "bg-brand-primary";
                  const badgeStyle =
                    categoryStatus === "over"
                      ? "bg-rose-100 text-rose-700"
                      : categoryStatus === "warning"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800";
                  const badgeLabel =
                    categoryStatus === "over"
                      ? "Overbudget"
                      : categoryStatus === "warning"
                        ? "Mendekati Limit"
                        : "Aman";
                  return (
                    <div key={cat.id} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-semibold text-ink-primary">
                            {cat.name}
                          </span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                              badgeStyle,
                            )}
                          >
                            {badgeLabel}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-ink-secondary tabular-nums">
                          <strong className="font-semibold text-brand-primary">
                            {formatCompactIDR(cat.spentAmount)}
                          </strong>{" "}
                          / {formatCompactIDR(cat.allocatedAmount)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-brand-primary/[0.08]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{
                            duration: 0.75,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={cn("h-full rounded-full", barColor)}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="text-ink-muted">
                          Realisasi {cat.spentPercent}%
                        </span>
                        <span
                          className={cn(
                            "font-medium",
                            cat.remainingAmount < 0
                              ? "font-semibold text-rose-600"
                              : "text-ink-secondary",
                          )}
                        >
                          Sisa Budget: {formatIDR(cat.remainingAmount)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="mt-5 text-xs text-ink-secondary">
                Sisa budget tersedia:{" "}
                <strong className="font-semibold text-brand-primary tabular-nums">
                  {formatCompactIDR(budgetSummary.totalRemaining)}
                </strong>{" "}
                · Proyeksi tabungan:{" "}
                <strong className="font-semibold text-brand-accent-dark tabular-nums">
                  {savingsSummary.isGoalReached
                    ? "Sudah tercapai!"
                    : savingsSummary.estimatedMonthsRemaining !== null
                      ? `± ${savingsSummary.estimatedMonthsRemaining} bulan lagi`
                      : "Mulai setor rutin"}
                </strong>
              </p>
              </div>
            </div>
          </section>

          {/* 3. Vendor & Survey Shortlist (Real Photography Cards) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div>
                <p className="text-xs font-medium text-brand-accent-dark">
                  Vendor &amp; Survey Shortlist
                </p>
                <h2 className="font-serif text-2xl font-semibold text-brand-primary">
                  Kandidat Pilihan Kalian
                </h2>
              </div>
              <Link
                href="/vendor"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-xs font-semibold text-brand-primary transition-colors hover:bg-white/80"
              >
                <span>Lihat semua ({snapshot.vendors.length})</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {featuredVendors.length === 0 ? (
              <Link
                href="/vendor"
                className="spatial-surface flex min-h-[132px] flex-col items-center justify-center rounded-[24px] border border-dashed border-brand-border-accent px-6 py-8 text-center transition-colors hover:bg-brand-accent-tint/30"
              >
                <p className="font-serif text-xl font-semibold text-brand-primary">
                  Belum ada vendor tercatat
                </p>
                <p className="mt-1 max-w-md text-xs text-ink-secondary">
                  Tambahkan kandidat venue, katering, atau MUA hasil survey kalian
                  lengkap dengan foto, video, dan perbandingan harga.
                </p>
                <span className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-white">
                  <span>Tambah Vendor Pertama</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-brand-accent-light" />
                </span>
              </Link>
            ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {featuredVendors.map((vendor) => {
                const mediaList = vendor.surveyMedia ?? [];
                const firstPhoto = mediaList.find((m) => m.kind === "image");
                const firstVideo = mediaList.find((m) => m.kind === "video");
                const resolvedPhoto =
                  vendor.photoUrl ||
                  (firstPhoto
                    ? (vendorCoverUrls[firstPhoto.id] ?? firstPhoto.url)
                    : undefined);
                const resolvedVideo =
                  !resolvedPhoto && firstVideo
                    ? (vendorCoverUrls[firstVideo.id] ?? firstVideo.url)
                    : undefined;

                return (
                <Link
                  key={vendor.id}
                  href="/vendor"
                  className="group relative aspect-[16/10] overflow-hidden rounded-[24px] bg-gradient-to-br from-brand-primary to-brand-primary-soft shadow-spatial-soft"
                >
                  {resolvedPhoto ? (
                    <img
                      src={resolvedPhoto}
                      alt={`${vendor.name} — ${vendor.category}`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : resolvedVideo ? (
                    <video
                      src={resolvedVideo}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-primary via-brand-primary-soft to-brand-accent-dark/70"
                      aria-hidden="true"
                    >
                      <Sparkles className="h-8 w-8 text-brand-accent-light/50" />
                    </div>
                  )}
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D182D]/75 via-[#0D182D]/15 to-transparent"
                    aria-hidden="true"
                  />

                  <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
                    <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-semibold text-white">
                      {STATUS_LABEL_MAP[vendor.status] ?? vendor.status}
                    </span>
                    <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#F7E5B8]">
                      <Star className="h-3 w-3 fill-[#EAD093] text-[#EAD093]" />
                      {vendor.rating.toFixed(1)}
                    </span>
                  </div>

                  <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/95 px-3.5 py-2.5 text-brand-primary shadow-sm sm:bg-white/92 sm:backdrop-blur-md">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="truncate font-serif text-lg font-semibold leading-tight">
                        {vendor.name}
                      </h3>
                      <span className="shrink-0 text-xs font-semibold text-brand-accent-dark tabular-nums">
                        {formatCompactIDR(vendor.quotedPrice)}
                      </span>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-ink-secondary">
                      <MapPin className="h-3 w-3 shrink-0 text-brand-accent" />
                      <span className="truncate">
                        {vendor.category}
                        {vendor.city ? ` · ${vendor.city}` : ""}
                      </span>
                    </p>
                  </div>
                </Link>
                );
              })}
            </div>
            )}
          </section>
        </div>

        {/* Right Spatial Column (4 cols on lg+): Asisten Nikahin + Live 4 Theme Swatches */}
        <aside
          aria-label="Asisten Nikahin dan Konsep"
          className="min-w-0 space-y-6 lg:col-span-4"
        >
          {/* Floating Panel: Asisten Nikahin (Desktop & Tablet Large) */}
          <div className="spatial-surface hidden rounded-[28px] p-5 lg:block">
            <AiConciergePanel />
          </div>

          {/* Konsep & Moodboard — 4 Live Theme Presets with Circular Ripple */}
          <section className="spatial-surface rounded-[28px] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-brand-accent-dark">
                  Konsep &amp; Moodboard
                </p>
                <h2 className="mt-0.5 font-serif text-2xl font-semibold text-brand-primary">
                  Suasana Pernikahan
                </h2>
              </div>
              <Link
                href="/konsep"
                className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-brand-tint px-3 text-xs font-semibold text-brand-primary hover:bg-brand-accent-tint"
              >
                <span>Ubah</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
              Ketuk lingkaran warna untuk ganti nuansa se-aplikasi dengan efek riak.
            </p>

            <div className="mt-5 grid grid-cols-4 gap-2.5">
              {THEME_PRESETS.map((preset) => {
                const isActive = snapshot.concept.themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={(e) =>
                      setThemePreset(preset.id, e.clientX, e.clientY)
                    }
                    aria-label={`Pilih tema ${preset.name}`}
                    aria-pressed={isActive}
                    className="group flex flex-col items-center gap-2 text-center"
                  >
                    <span
                      className={cn(
                        "relative flex h-11 w-11 items-center justify-center rounded-full shadow-md transition-transform duration-300 group-hover:scale-105 sm:h-12 sm:w-12",
                        isActive
                          ? "ring-2 ring-brand-primary ring-offset-2 ring-offset-white"
                          : "ring-1 ring-black/10",
                      )}
                      style={{ background: preset.swatchGradient }}
                    >
                      {isActive && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/95 text-brand-primary shadow">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        "text-[11px] leading-tight",
                        isActive
                          ? "font-semibold text-brand-primary"
                          : "font-medium text-ink-secondary",
                      )}
                    >
                      {preset.shortName}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl bg-brand-tint/70 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold text-brand-primary">
                  {activeTheme.name}
                </span>
                <span className="shrink-0 font-medium text-brand-accent-dark tabular-nums">
                  ± {snapshot.concept.guestEstimate} tamu
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                {snapshot.concept.styleNote}
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
