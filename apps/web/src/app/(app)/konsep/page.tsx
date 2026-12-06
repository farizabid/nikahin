"use client";

import { useEffect, useState } from "react";
import { Check, Palette, RotateCcw, Sparkles, Users } from "lucide-react";
import { useGuestWorkspace } from "@/lib/guest-store";
import { THEME_PRESETS, getThemeMeta } from "@/lib/themes";
import { cn } from "@/lib/utils";

export default function KonsepPage() {
  const {
    snapshot,
    isHydrated,
    setThemePreset,
    updateConcept,
    resetDemoData,
  } = useGuestWorkspace();

  const [themeTitle, setThemeTitle] = useState(snapshot.concept.themeTitle);
  const [guestEstimate, setGuestEstimate] = useState(
    String(snapshot.concept.guestEstimate),
  );
  const [styleNote, setStyleNote] = useState(snapshot.concept.styleNote);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!isHydrated) return;
    setThemeTitle(snapshot.concept.themeTitle);
    setGuestEstimate(String(snapshot.concept.guestEstimate));
    setStyleNote(snapshot.concept.styleNote);
  }, [
    isHydrated,
    snapshot.concept.themeTitle,
    snapshot.concept.guestEstimate,
    snapshot.concept.styleNote,
  ]);

  const activeTheme = getThemeMeta(snapshot.concept.themePreset);

  const handleSaveConcept = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsedGuests = Number.parseInt(guestEstimate.replace(/[^\d]/g, ""), 10);
    updateConcept({
      themeTitle: themeTitle.trim() || activeTheme.name,
      guestEstimate:
        Number.isFinite(parsedGuests) && parsedGuests >= 0 ? parsedGuests : 0,
      styleNote: styleNote.trim(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent-dark">
            Pilar 4 · Konsep &amp; Moodboard
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-primary sm:text-5xl">
            Atmosfer Hari Bahagia
          </h1>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-primary/15 bg-white px-4 text-xs font-semibold text-ink-secondary transition-colors hover:border-brand-accent hover:text-brand-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Data Demo</span>
        </button>
      </div>

      {/* 4 Live Theme Presets with Circular Ripple */}
      <section className="spatial-surface rounded-[30px] p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <Palette className="h-5 w-5 text-brand-accent-dark" />
          <div>
            <h2 className="font-serif text-2xl font-semibold text-brand-primary">
              4 Preset Tema Hidup
            </h2>
            <p className="text-xs text-ink-secondary">
              Klik salah satu palet untuk langsung mengubah tema seluruh
              aplikasi dengan transisi circular ripple.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {THEME_PRESETS.map((preset) => {
            const active = snapshot.concept.themePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={(e) => setThemePreset(preset.id, e.clientX, e.clientY)}
                className={cn(
                  "flex flex-col items-start rounded-[24px] border p-4 text-left transition-all hover:-translate-y-0.5",
                  active
                    ? "border-brand-primary bg-brand-tint/70 shadow-spatial-soft"
                    : "border-brand-primary/10 bg-white hover:border-brand-accent/60",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className="h-12 w-12 rounded-full shadow-md ring-2 ring-white"
                    style={{ background: preset.swatchGradient }}
                  />
                  {active && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-primary px-2.5 py-1 text-[11px] font-semibold text-white">
                      <Check className="h-3 w-3" />
                      Aktif
                    </span>
                  )}
                </div>
                <h3 className="mt-4 font-serif text-xl font-semibold text-brand-primary">
                  {preset.name}
                </h3>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {preset.subtitle}
                </p>
                <div className="mt-3 flex items-center gap-2 text-[11px] font-medium text-ink-muted">
                  <span>{preset.primaryHex}</span>
                  <span>·</span>
                  <span>{preset.accentHex}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Concept Editor Form */}
      <section className="spatial-surface rounded-[30px] p-6 sm:p-8">
        <form onSubmit={handleSaveConcept} className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-brand-primary">
                Detail Konsep Acara
              </h2>
              <p className="text-xs text-ink-secondary">
                Judul ini juga tampil lembut di hero beranda kalian.
              </p>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-semantic-ok/12 px-3.5 py-1.5 text-xs font-semibold text-semantic-ok">
                <Sparkles className="h-3.5 w-3.5" />
                Tersimpan
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="concept-title"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Judul Konsep &amp; Adat
              </label>
              <input
                id="concept-title"
                type="text"
                maxLength={120}
                value={themeTitle}
                onChange={(e) => setThemeTitle(e.target.value)}
                placeholder="Mis. Intimate Garden & Modern Javanese"
                className="min-h-[48px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-medium text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="concept-guests"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-brand-primary"
              >
                <Users className="h-3.5 w-3.5 text-brand-accent-dark" />
                Estimasi Tamu
              </label>
              <input
                id="concept-guests"
                type="number"
                min={0}
                max={100000}
                value={guestEstimate}
                onChange={(e) => setGuestEstimate(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="concept-notes"
              className="mb-1.5 block text-xs font-semibold text-brand-primary"
            >
              Catatan Suasana &amp; Prioritas Acara
            </label>
            <textarea
              id="concept-notes"
              rows={4}
              maxLength={1000}
              value={styleNote}
              onChange={(e) => setStyleNote(e.target.value)}
              placeholder="Tuliskan nuansa dekorasi, warna busana, alur akad-resepsi, atau hal paling penting bagi kalian..."
              className="w-full rounded-2xl border border-brand-primary/15 bg-white p-4 text-sm leading-relaxed text-ink-primary focus:border-brand-accent focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[48px] rounded-full bg-brand-primary px-7 text-sm font-semibold text-white shadow-spatial-soft transition-transform hover:-translate-y-0.5 hover:bg-brand-primary-soft"
            >
              Simpan Konsep Pernikahan
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
