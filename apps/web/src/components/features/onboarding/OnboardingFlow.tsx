"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Calendar, MapPin, Sparkles, Users } from "lucide-react";
import { OnboardingProfileSchema } from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import { formatIndoDate } from "@/lib/utils";
import { AltarWalkAnimation } from "./AltarWalkAnimation";

export function OnboardingFlow() {
  const router = useRouter();
  const { snapshot, isHydrated, updateProfile } = useGuestWorkspace();

  const normalizeDefaultName = (name: string, placeholder: string) =>
    name === placeholder ? "" : name;

  const [partnerA, setPartnerA] = useState(() =>
    normalizeDefaultName(snapshot.profile.partnerAName, "Pasangan A"),
  );
  const [partnerB, setPartnerB] = useState(() =>
    normalizeDefaultName(snapshot.profile.partnerBName, "Pasangan B"),
  );
  const [targetDate, setTargetDate] = useState(
    snapshot.profile.targetDate ?? "",
  );
  const [isDateUnsure, setIsDateUnsure] = useState(
    snapshot.profile.isDateUnsure,
  );
  const [city, setCity] = useState(snapshot.profile.city ?? "");
  const [guestEstimateRaw, setGuestEstimateRaw] = useState(
    snapshot.profile.guestEstimate != null
      ? String(snapshot.profile.guestEstimate)
      : "",
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrated) return;
    setPartnerA(normalizeDefaultName(snapshot.profile.partnerAName, "Pasangan A"));
    setPartnerB(normalizeDefaultName(snapshot.profile.partnerBName, "Pasangan B"));
    setTargetDate(snapshot.profile.targetDate ?? "");
    setIsDateUnsure(snapshot.profile.isDateUnsure);
    setCity(snapshot.profile.city ?? "");
    setGuestEstimateRaw(
      snapshot.profile.guestEstimate != null
        ? String(snapshot.profile.guestEstimate)
        : "",
    );
  }, [
    isHydrated,
    snapshot.profile.partnerAName,
    snapshot.profile.partnerBName,
    snapshot.profile.targetDate,
    snapshot.profile.isDateUnsure,
    snapshot.profile.city,
    snapshot.profile.guestEstimate,
  ]);

  const previewA = partnerA.trim() || "Raka";
  const previewB = partnerB.trim() || "Nadia";
  const previewDate = isDateUnsure
    ? "Menyusul tanggal terbaik"
    : formatIndoDate(targetDate);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedGuests = guestEstimateRaw.trim();
    let parsedGuestEstimate: number | null = null;
    if (trimmedGuests !== "") {
      const num = Number(trimmedGuests);
      if (!Number.isInteger(num) || num < 0) {
        setErrorMsg("Perkiraan jumlah tamu harus berupa angka bulat 0 atau lebih.");
        return;
      }
      parsedGuestEstimate = num;
    }

    const payload = {
      partnerAName: partnerA.trim(),
      partnerBName: partnerB.trim(),
      targetDate: isDateUnsure || !targetDate ? null : targetDate,
      isDateUnsure,
      city: city.trim(),
      guestEstimate: parsedGuestEstimate,
      themeTitle: snapshot.concept.themeTitle,
    };

    const parsed = OnboardingProfileSchema.safeParse(payload);
    if (!parsed.success) {
      setErrorMsg(
        parsed.error.issues[0]?.message ?? "Lengkapi nama kalian terlebih dahulu.",
      );
      return;
    }

    setErrorMsg(null);
    updateProfile(parsed.data);
    router.push("/home");
  };

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip bg-canvas">
      {/* Animated Makoto Shinkai Semi-Silhouette Groom (Jas) & Bride (Kebaya Putih) Walking Down the Altar */}
      <AltarWalkAnimation />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-[1380px] flex-col px-4 py-5 sm:px-6 lg:px-10 lg:py-7">
        {/* Top Navigation */}
        <header className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-white/80 hover:text-brand-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali</span>
          </Link>

          <Link
            href="/"
            className="flex items-center gap-2.5"
            aria-label="Nikahin Beranda Intro"
          >
            <svg viewBox="0 0 88 52" className="h-7 w-auto" fill="none" aria-hidden="true">
              <circle cx="31" cy="28" r="17" stroke="var(--brand-accent)" strokeWidth="3.4" />
              <circle cx="57" cy="28" r="17" stroke="var(--brand-primary)" strokeWidth="2.8" />
              <path d="M57 5 L61.5 10.5 L57 15 L52.5 10.5 Z" fill="var(--brand-accent)" />
            </svg>
            <span className="font-serif text-2xl font-semibold tracking-tight text-brand-primary">
              Nikah<span className="italic text-brand-accent">in</span>
            </span>
          </Link>

          <span className="hidden rounded-full bg-brand-accent-tint px-3.5 py-1.5 text-xs font-medium text-brand-accent-dark sm:inline-flex">
            Tanpa daftar · 30 detik
          </span>
        </header>

        {/* Panoramic Framing: Left Form (4 cols) · OPEN CENTER ANIME COUPLE & PELAMINAN (4 cols) · Right Midnight Navy Card (4 cols) */}
        <main className="my-auto grid grid-cols-1 items-start gap-6 pb-20 pt-4 sm:pb-24 lg:grid-cols-12 lg:items-center lg:gap-6 lg:pb-12 lg:pt-2">
          {/* Live Invitation Preview Card — Solid Midnight Navy with Gold Stationery Frame */}
          <motion.section
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Pratinjau Kartu Pernikahan"
            className="order-1 lg:order-2 lg:col-span-4 lg:col-start-9"
          >
            <div className="relative overflow-hidden rounded-[28px] border border-[#EAD093]/40 bg-[#122344]/[0.96] p-6 text-white shadow-[0_28px_70px_-24px_rgba(18,35,68,0.68)] sm:bg-[#122344]/90 sm:p-7 sm:backdrop-blur-md">
              {/* Hairline Gold Stationery Frame */}
              <div
                className="pointer-events-none absolute inset-3.5 rounded-[22px] border border-[#EAD093]/35"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-5 rounded-[17px] border border-[#EAD093]/18"
                aria-hidden="true"
              />
              {/* Soft Champagne Glow */}
              <div
                className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full opacity-35 blur-3xl"
                style={{ background: "radial-gradient(circle, #EAD093, transparent 70%)" }}
                aria-hidden="true"
              />

              <div className="relative flex flex-col items-center py-4 text-center sm:py-8">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EAD093]/35 bg-white/5 px-3.5 py-1 text-[11px] font-medium uppercase tracking-[0.22em] text-[#EAD093]">
                  <Sparkles className="h-3 w-3" />
                  Ruang Pernikahan
                </span>

                <p className="mt-5 text-xs uppercase tracking-[0.26em] text-white/65">
                  Save The Date
                </p>

                <motion.h2
                  key={`${previewA}-${previewB}`}
                  initial={{ opacity: 0.75, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="mt-3 break-words font-script text-5xl leading-tight text-[#F7E5B8] sm:text-6xl"
                >
                  {previewA} &amp; {previewB}
                </motion.h2>

                <div
                  className="my-5 flex items-center gap-3"
                  aria-hidden="true"
                >
                  <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#C89F52]" />
                  <span className="h-1.5 w-1.5 rotate-45 bg-[#EAD093]" />
                  <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#C89F52]" />
                </div>

                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-xs font-medium text-white/90 sm:bg-white/10 sm:text-sm sm:backdrop-blur-sm">
                  <Calendar className="h-3.5 w-3.5 text-[#EAD093]" />
                  <span>{previewDate}</span>
                </div>

                {(city.trim() || guestEstimateRaw.trim()) && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-[#F7E5B8]/90">
                    {city.trim() && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1">
                        <MapPin className="h-3 w-3 text-[#EAD093]" />
                        {city.trim()}
                      </span>
                    )}
                    {guestEstimateRaw.trim() && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 tabular-nums">
                        <Users className="h-3 w-3 text-[#EAD093]" />
                        ± {guestEstimateRaw.trim()} tamu
                      </span>
                    )}
                  </div>
                )}

                <p className="mt-6 max-w-[240px] text-xs leading-relaxed text-white/65">
                  Pratinjau ini langsung hidup di beranda kalian bersama
                  countdown &amp; ring dana pernikahan.
                </p>
              </div>
            </div>
          </motion.section>

          {/* Calm 3-Field Form — Left 4 cols so the entire center anime couple & pelaminan stay 100% open! */}
          <motion.section
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="order-2 lg:order-1 lg:col-span-4"
          >
            <div className="rounded-[28px] border border-white/85 bg-white/[0.95] p-6 shadow-[0_24px_64px_-24px_rgba(18,35,68,0.24)] sm:bg-white/[0.86] sm:p-7 sm:backdrop-blur-md">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent-dark">
                Langkah Awal
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight text-brand-primary sm:text-5xl">
                Siapkan ruang tenang{" "}
                <span className="italic text-brand-accent-dark">
                  untuk kalian berdua.
                </span>
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink-secondary">
                Cukup isi tiga hal sederhana ini. Semua bisa diubah lagi kapan
                saja di beranda.
              </p>

              <form onSubmit={handleSubmit} className="mt-7 space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="partner-a-name"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-ink-secondary"
                    >
                      Namamu
                    </label>
                    <input
                      id="partner-a-name"
                      name="partnerAName"
                      type="text"
                      required
                      maxLength={80}
                      value={partnerA}
                      onChange={(e) => setPartnerA(e.target.value)}
                      placeholder="Contoh: Raka"
                      className="min-h-[48px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-base font-medium text-ink-primary placeholder:text-ink-muted/70 transition-colors focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="partner-b-name"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-ink-secondary"
                    >
                      Nama pasanganmu
                    </label>
                    <input
                      id="partner-b-name"
                      name="partnerBName"
                      type="text"
                      required
                      maxLength={80}
                      value={partnerB}
                      onChange={(e) => setPartnerB(e.target.value)}
                      placeholder="Contoh: Nadia"
                      className="min-h-[48px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-base font-medium text-ink-primary placeholder:text-ink-muted/70 transition-colors focus:border-brand-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="wedding-target-date"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-ink-secondary"
                  >
                    Rencana tanggal pernikahan
                  </label>
                  <input
                    id="wedding-target-date"
                    name="targetDate"
                    type="date"
                    disabled={isDateUnsure}
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="min-h-[48px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-base font-medium text-ink-primary transition-colors focus:border-brand-accent focus:outline-none disabled:cursor-not-allowed disabled:bg-brand-tint/60 disabled:text-ink-muted"
                  />

                  <label className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-ink-secondary select-none">
                    <input
                      type="checkbox"
                      checked={isDateUnsure}
                      onChange={(e) => setIsDateUnsure(e.target.checked)}
                      className="h-5 w-5 rounded-md border-brand-primary/25 accent-brand-primary"
                    />
                    <span>Belum menentukan tanggal pasti</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="wedding-city"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-ink-secondary"
                    >
                      Kota rencana acara{" "}
                      <span className="font-normal normal-case tracking-normal text-ink-muted">
                        (opsional)
                      </span>
                    </label>
                    <input
                      id="wedding-city"
                      name="city"
                      type="text"
                      maxLength={120}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Jakarta / Bandung"
                      className="min-h-[48px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-base font-medium text-ink-primary placeholder:text-ink-muted/70 transition-colors focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="wedding-guest-estimate"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-ink-secondary"
                    >
                      Perkiraan tamu{" "}
                      <span className="font-normal normal-case tracking-normal text-ink-muted">
                        (opsional)
                      </span>
                    </label>
                    <input
                      id="wedding-guest-estimate"
                      name="guestEstimate"
                      type="number"
                      min={0}
                      max={100000}
                      step={1}
                      inputMode="numeric"
                      value={guestEstimateRaw}
                      onChange={(e) => setGuestEstimateRaw(e.target.value)}
                      placeholder="300"
                      className="min-h-[48px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-base font-medium text-ink-primary tabular-nums placeholder:text-ink-muted/70 transition-colors focus:border-brand-accent focus:outline-none"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <p
                    role="alert"
                    className="rounded-xl bg-semantic-danger/10 px-4 py-2.5 text-sm font-medium text-semantic-danger"
                  >
                    {errorMsg}
                  </p>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-brand-primary px-8 text-sm font-semibold tracking-wide text-white shadow-[0_16px_36px_-14px_rgba(18,35,68,0.55)] transition-all hover:-translate-y-0.5 hover:bg-brand-primary-soft sm:w-auto sm:text-base"
                  >
                    <span>Masuk ke Beranda</span>
                    <ArrowRight className="h-4 w-4 text-brand-accent-light" />
                  </button>
                </div>
              </form>
            </div>
          </motion.section>
        </main>
      </div>
    </div>
  );
}
