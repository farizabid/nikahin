"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  Link2,
  ListChecks,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  SwatchBook,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { SafeHttpUrlSchema } from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import { THEME_PRESETS, getThemeMeta } from "@/lib/themes";
import { cn } from "@/lib/utils";

const MAX_REFERENCE_LINKS = 20;
const MAX_PALETTE_HEXES = 6;
const MAX_PRIORITIES = 10;
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

const PRESET_COLOR_SWATCHES = [
  { hex: "#122344", label: "Midnight Navy" },
  { hex: "#C89F52", label: "Champagne Gold" },
  { hex: "#5F7A61", label: "Sage Leaf" },
  { hex: "#F5F1E8", label: "Warm Ivory" },
  { hex: "#6B1D2F", label: "Deep Burgundy" },
  { hex: "#D8A39D", label: "Blush Rose" },
  { hex: "#B85D3B", label: "Terracotta" },
  { hex: "#5B7C99", label: "Dusty Blue" },
] as const;

const PRIORITY_SUGGESTIONS = [
  "Katering enak",
  "Foto & Video cinematic",
  "Dekorasi intimate",
  "Lokasi mudah diakses",
  "Musik & MC hangat",
  "Busana nyaman dipakai",
] as const;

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

  // ST-09 AC1: Structured Color Palette (max 6) & Event Priorities (max 10)
  const [pickerHex, setPickerHex] = useState("#C89F52");
  const [paletteError, setPaletteError] = useState<string | null>(null);
  const [priorityInput, setPriorityInput] = useState("");
  const [priorityError, setPriorityError] = useState<string | null>(null);

  const referenceLinks = snapshot.concept.referenceLinks ?? [];
  const paletteHexes = snapshot.concept.paletteHexes ?? [];
  const priorities = snapshot.concept.priorities ?? [];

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

  const handleAddPaletteHex = (rawHex: string) => {
    setPaletteError(null);
    const normalized = rawHex.trim().toUpperCase();
    const withHash = normalized.startsWith("#") ? normalized : `#${normalized}`;
    if (!HEX_COLOR_REGEX.test(withHash)) {
      setPaletteError("Format warna hex harus 6 digit (contoh: #C89F52).");
      return;
    }
    if (paletteHexes.some((h) => h.toUpperCase() === withHash)) {
      setPaletteError(`Warna ${withHash} sudah ada di palet kalian.`);
      return;
    }
    if (paletteHexes.length >= MAX_PALETTE_HEXES) {
      setPaletteError(`Maksimal ${MAX_PALETTE_HEXES} warna dalam palet acara.`);
      return;
    }
    updateConcept({ paletteHexes: [...paletteHexes, withHash] });
  };

  const handleRemovePaletteHex = (hexToRemove: string) => {
    setPaletteError(null);
    updateConcept({
      paletteHexes: paletteHexes.filter(
        (h) => h.toUpperCase() !== hexToRemove.toUpperCase(),
      ),
    });
  };

  const handleAddPriority = (rawText: string) => {
    setPriorityError(null);
    const clean = rawText.trim().slice(0, 120);
    if (!clean) {
      setPriorityError("Tuliskan poin prioritas terlebih dahulu.");
      return;
    }
    if (priorities.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      setPriorityError("Prioritas ini sudah ada di daftar kalian.");
      return;
    }
    if (priorities.length >= MAX_PRIORITIES) {
      setPriorityError(`Maksimal ${MAX_PRIORITIES} prioritas utama acara.`);
      return;
    }
    updateConcept({ priorities: [...priorities, clean] });
    setPriorityInput("");
  };

  const handleRemovePriority = (itemToRemove: string) => {
    setPriorityError(null);
    updateConcept({
      priorities: priorities.filter((item) => item !== itemToRemove),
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

      {/* ST-09 AC1: Structured Color Palette (max 6) & Event Priorities (max 10) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Palet Warna Acara */}
        <section className="spatial-surface rounded-[30px] p-6 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <SwatchBook className="h-5 w-5 text-brand-accent-dark" />
              <div>
                <h2 className="font-serif text-2xl font-semibold text-brand-primary">
                  Palet Warna Acara
                </h2>
                <p className="text-xs text-ink-secondary">
                  Pilih hingga {MAX_PALETTE_HEXES} warna utama untuk dekorasi &amp;
                  seragam keluarga ({paletteHexes.length}/{MAX_PALETTE_HEXES}).
                </p>
              </div>
            </div>
          </div>

          {/* Preset Swatches */}
          <div className="mt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Swatch Preset Pernikahan
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESET_COLOR_SWATCHES.map((swatch) => {
                const alreadyAdded = paletteHexes.some(
                  (h) => h.toUpperCase() === swatch.hex.toUpperCase(),
                );
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() =>
                      alreadyAdded
                        ? handleRemovePaletteHex(swatch.hex)
                        : handleAddPaletteHex(swatch.hex)
                    }
                    className={cn(
                      "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
                      alreadyAdded
                        ? "border-brand-primary bg-brand-tint text-brand-primary"
                        : "border-brand-primary/15 bg-white text-ink-secondary hover:border-brand-accent hover:text-brand-primary",
                    )}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-black/15"
                      style={{ backgroundColor: swatch.hex }}
                      aria-hidden="true"
                    />
                    <span>{swatch.label}</span>
                    {alreadyAdded && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color Picker */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddPaletteHex(pickerHex);
            }}
            className="mt-4 flex flex-wrap items-center gap-2.5"
          >
            <label htmlFor="concept-color-picker" className="sr-only">
              Pilih warna kustom
            </label>
            <input
              id="concept-color-picker"
              type="color"
              value={HEX_COLOR_REGEX.test(pickerHex) ? pickerHex : "#C89F52"}
              onChange={(e) => setPickerHex(e.target.value.toUpperCase())}
              className="h-11 w-14 cursor-pointer rounded-xl border border-brand-primary/15 bg-white p-1"
            />
            <input
              type="text"
              aria-label="Kode warna hex"
              value={pickerHex}
              maxLength={7}
              onChange={(e) => {
                setPickerHex(e.target.value.toUpperCase());
                if (paletteError) setPaletteError(null);
              }}
              placeholder="#C89F52"
              className="min-h-[44px] w-28 rounded-xl border border-brand-primary/15 bg-white px-3 font-mono text-xs font-semibold text-brand-primary focus:border-brand-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={paletteHexes.length >= MAX_PALETTE_HEXES}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5 text-brand-accent-light" />
              <span>Tambah Warna</span>
            </button>
          </form>

          {paletteError && (
            <p
              role="alert"
              className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {paletteError}
            </p>
          )}

          {/* Active Palette Chips */}
          <div className="mt-4">
            {paletteHexes.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-brand-primary/15 bg-brand-tint/35 px-4 py-4 text-center text-xs text-ink-secondary">
                Belum ada warna tersimpan. Pilih swatch preset atau warna kustom
                di atas.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {paletteHexes.map((hex) => (
                  <span
                    key={hex}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-primary/15 bg-white pl-2.5 pr-1 text-xs font-semibold text-brand-primary shadow-sm"
                  >
                    <span
                      className="h-5 w-5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                      aria-hidden="true"
                    />
                    <span className="font-mono">{hex.toUpperCase()}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePaletteHex(hex)}
                      aria-label={`Hapus warna ${hex}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Prioritas Utama Acara */}
        <section className="spatial-surface rounded-[30px] p-6 sm:p-7">
          <div className="flex items-center gap-2.5">
            <ListChecks className="h-5 w-5 text-brand-accent-dark" />
            <div>
              <h2 className="font-serif text-2xl font-semibold text-brand-primary">
                Prioritas Utama Acara
              </h2>
              <p className="text-xs text-ink-secondary">
                Daftar hal terpenting agar alokasi budget &amp; saran AI tetap
                fokus ({priorities.length}/{MAX_PRIORITIES}).
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddPriority(priorityInput);
            }}
            className="mt-4 flex flex-col gap-2.5 sm:flex-row"
          >
            <label htmlFor="concept-priority-input" className="sr-only">
              Tambah prioritas acara
            </label>
            <input
              id="concept-priority-input"
              type="text"
              maxLength={120}
              value={priorityInput}
              onChange={(e) => {
                setPriorityInput(e.target.value);
                if (priorityError) setPriorityError(null);
              }}
              placeholder="Mis. Katering enak & cukup untuk semua tamu"
              className="min-h-[46px] flex-1 rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={priorities.length >= MAX_PRIORITIES}
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-brand-primary px-5 text-xs font-semibold text-white transition-colors hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4 text-brand-accent-light" />
              <span>Tambah</span>
            </button>
          </form>

          {/* Quick Priority Suggestions */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {PRIORITY_SUGGESTIONS.map((suggestion) => {
              const exists = priorities.some(
                (p) => p.toLowerCase() === suggestion.toLowerCase(),
              );
              return (
                <button
                  key={suggestion}
                  type="button"
                  disabled={exists || priorities.length >= MAX_PRIORITIES}
                  onClick={() => handleAddPriority(suggestion)}
                  className={cn(
                    "inline-flex min-h-[38px] items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
                    exists
                      ? "border-brand-primary/10 bg-brand-tint/60 text-ink-muted"
                      : "border-brand-primary/15 bg-white text-brand-primary hover:border-brand-accent hover:bg-brand-accent-tint/50",
                  )}
                >
                  {exists ? (
                    <Check className="h-3 w-3 text-semantic-ok" />
                  ) : (
                    <Plus className="h-3 w-3 text-brand-accent-dark" />
                  )}
                  <span>{suggestion}</span>
                </button>
              );
            })}
          </div>

          {priorityError && (
            <p
              role="alert"
              className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {priorityError}
            </p>
          )}

          {/* Saved Priority Chips */}
          <div className="mt-4">
            {priorities.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-brand-primary/15 bg-brand-tint/35 px-4 py-4 text-center text-xs text-ink-secondary">
                Belum ada prioritas tercatat. Ketuk saran cepat di atas atau
                tulis prioritas utama kalian.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {priorities.map((item) => (
                  <span
                    key={item}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-brand-border-accent bg-brand-accent-tint/55 pl-3.5 pr-1 text-xs font-semibold text-brand-primary"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePriority(item)}
                      aria-label={`Hapus prioritas ${item}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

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
