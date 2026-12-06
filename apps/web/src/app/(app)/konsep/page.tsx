"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  Link2,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { SafeHttpUrlSchema } from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import { THEME_PRESETS, getThemeMeta } from "@/lib/themes";
import { cn } from "@/lib/utils";

const MAX_REFERENCE_LINKS = 20;

function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return "tautan";
  }
}

export default function KonsepPage() {
  const {
    snapshot,
    isHydrated,
    mode,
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

  // ST-09: Safe Reference Links (strict http:// or https:// via SafeHttpUrlSchema)
  const [newLinkInput, setNewLinkInput] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkSavedNotice, setLinkSavedNotice] = useState(false);

  const referenceLinks = snapshot.concept.referenceLinks ?? [];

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

  const handleAddReferenceLink = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLinkError(null);

    const trimmed = newLinkInput.trim();
    if (!trimmed) {
      setLinkError("Masukkan tautan referensi terlebih dahulu.");
      return;
    }

    if (/^(?:javascript|data|vbscript):/i.test(trimmed)) {
      setLinkError(
        "Tautan ditolak demi keamanan. Hanya protokol http:// atau https:// yang diizinkan (bukan javascript:).",
      );
      return;
    }

    const validated = SafeHttpUrlSchema.safeParse(trimmed);
    if (!validated.success) {
      setLinkError(
        validated.error.issues[0]?.message ??
          "URL tidak valid. Wajib diawali http:// atau https://.",
      );
      return;
    }

    if (referenceLinks.includes(validated.data)) {
      setLinkError("Tautan referensi ini sudah tersimpan di daftar.");
      return;
    }

    if (referenceLinks.length >= MAX_REFERENCE_LINKS) {
      setLinkError(`Maksimal ${MAX_REFERENCE_LINKS} tautan referensi tersimpan.`);
      return;
    }

    updateConcept({
      referenceLinks: [...referenceLinks, validated.data],
    });
    setNewLinkInput("");
    setLinkSavedNotice(true);
    window.setTimeout(() => setLinkSavedNotice(false), 2400);
  };

  const handleRemoveReferenceLink = (urlToRemove: string) => {
    updateConcept({
      referenceLinks: referenceLinks.filter((url) => url !== urlToRemove),
    });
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
        {mode === "guest" && (
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-primary/15 bg-white px-4 text-xs font-semibold text-ink-secondary transition-colors hover:border-brand-accent hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Kosongkan Ruang Tamu</span>
          </button>
        )}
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
                  "flex flex-col items-start rounded-[24px] border p-4 text-left transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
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
              className="min-h-[48px] rounded-full bg-brand-primary px-7 text-sm font-semibold text-white shadow-spatial-soft transition-transform hover:-translate-y-0.5 hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              Simpan Konsep Pernikahan
            </button>
          </div>
        </form>
      </section>

      {/* ST-09: Safe Reference Links (Pinterest / IG / Web) */}
      <section className="spatial-surface rounded-[30px] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Link2 className="h-5 w-5 text-brand-accent-dark" />
            <div>
              <h2 className="font-serif text-2xl font-semibold text-brand-primary">
                Tautan Referensi &amp; Inspirasi
              </h2>
              <p className="text-xs text-ink-secondary">
                Simpan papan Pinterest, reels Instagram, atau artikel referensi
                dekorasi &amp; busana (hanya tautan aman http:// atau https://).
              </p>
            </div>
          </div>
          {linkSavedNotice && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-semantic-ok/12 px-3.5 py-1.5 text-xs font-semibold text-semantic-ok">
              <Check className="h-3.5 w-3.5" />
              Tautan ditambahkan
            </span>
          )}
        </div>

        <form
          onSubmit={handleAddReferenceLink}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
          <div className="flex-1">
            <label htmlFor="concept-ref-link" className="sr-only">
              Tambah tautan referensi http atau https
            </label>
            <input
              id="concept-ref-link"
              type="text"
              inputMode="url"
              value={newLinkInput}
              onChange={(e) => {
                setNewLinkInput(e.target.value);
                if (linkError) setLinkError(null);
              }}
              placeholder="https://pinterest.com/pin/... atau https://instagram.com/p/..."
              className="min-h-[48px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/40"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-brand-primary px-6 text-sm font-semibold text-white shadow-spatial-soft transition-colors hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <Plus className="h-4 w-4 text-brand-accent-light" />
            <span>Tambah Tautan</span>
          </button>
        </form>

        {linkError && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-medium text-[#BE123C]"
          >
            {linkError}
          </p>
        )}

        {referenceLinks.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-brand-primary/15 bg-brand-tint/35 px-5 py-6 text-center text-xs text-ink-secondary">
            Belum ada tautan referensi. Tempelkan tautan Pinterest, Instagram,
            atau moodboard web untuk dikumpulkan bersama pasangan.
          </div>
        ) : (
          <ul className="mt-5 space-y-2.5">
            {referenceLinks.map((link) => {
              const safeCheck = SafeHttpUrlSchema.safeParse(link);
              if (!safeCheck.success) return null;
              const safeUrl = safeCheck.data;
              const host = extractHostname(safeUrl);

              return (
                <li
                  key={safeUrl}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-brand-primary/10 bg-white px-4 py-2.5 shadow-sm"
                >
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-xl pr-2 transition-colors hover:text-brand-accent-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                  >
                    <span className="shrink-0 rounded-full bg-brand-accent-tint px-2.5 py-1 text-[11px] font-semibold text-brand-accent-dark">
                      {host}
                    </span>
                    <span className="truncate text-xs font-medium text-brand-primary sm:text-sm">
                      {safeUrl}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  </a>

                  <button
                    type="button"
                    onClick={() => handleRemoveReferenceLink(safeUrl)}
                    aria-label={`Hapus tautan ${safeUrl}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-[#FFF1F2] hover:text-[#BE123C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
