"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Check,
  GitCompareArrows,
  MapPin,
  Plus,
  Star,
  X,
} from "lucide-react";
import { VENDOR_STATUSES, type VendorStatus } from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import { cn, formatIDR, parseMoneyInput } from "@/lib/utils";

const STATUS_LABELS: Record<VendorStatus, string> = {
  to_survey: "To Survey",
  scheduled: "Terjadwal",
  surveyed: "Sudah Survey",
  shortlist: "Shortlist",
  deal: "Deal",
  rejected: "Ditolak",
};

const MAX_COMPARE_VENDORS = 3;

export default function VendorPage() {
  const { snapshot, addVendor, updateVendorStatus } = useGuestWorkspace();
  const [statusFilter, setStatusFilter] = useState<VendorStatus | "all">("all");
  const [showAddForm, setShowAddForm] = useState(false);

  // ST-08: Compare 2-3 vendors side-by-side
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Venue & Gedung");
  const [city, setCity] = useState("Jakarta");
  const [priceRaw, setPriceRaw] = useState("45.000.000");
  const [status, setStatus] = useState<VendorStatus>("to_survey");
  const [notes, setNotes] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredVendors =
    statusFilter === "all"
      ? snapshot.vendors
      : snapshot.vendors.filter((v) => v.status === statusFilter);

  const selectedVendors = useMemo(
    () =>
      selectedCompareIds
        .map((id) => snapshot.vendors.find((v) => v.id === id))
        .filter((v): v is (typeof snapshot.vendors)[number] => Boolean(v)),
    [selectedCompareIds, snapshot.vendors],
  );

  useEffect(() => {
    if (!showCompareModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowCompareModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCompareModal]);

  const toggleCompareVendor = (vendorId: string) => {
    setSelectedCompareIds((prev) => {
      if (prev.includes(vendorId)) {
        return prev.filter((id) => id !== vendorId);
      }
      if (prev.length >= MAX_COMPARE_VENDORS) {
        setFeedback(
          `Maksimal ${MAX_COMPARE_VENDORS} vendor dapat dibandingkan sekaligus.`,
        );
        return prev;
      }
      return [...prev, vendorId];
    });
  };

  const handleAddVendor = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = addVendor({
      name: name.trim(),
      category,
      city,
      quotedPrice: parseMoneyInput(priceRaw),
      rating: 4.8,
      status,
      notes,
    });
    if (!res.ok) {
      setFeedback(res.error ?? "Gagal menambah vendor.");
      return;
    }
    setName("");
    setNotes("");
    setShowAddForm(false);
    setFeedback("Vendor baru berhasil masuk daftar survey.");
  };

  const lowestQuotedPrice = useMemo(() => {
    const priced = selectedVendors
      .map((v) => v.quotedPrice)
      .filter((p) => p > 0);
    if (priced.length < 2) return null;
    const min = Math.min(...priced);
    const max = Math.max(...priced);
    return min < max ? min : null;
  }, [selectedVendors]);

  const highestRating = useMemo(() => {
    if (selectedVendors.length < 2) return null;
    const ratings = selectedVendors.map((v) => v.rating);
    const max = Math.max(...ratings);
    const min = Math.min(...ratings);
    return max > min ? max : null;
  }, [selectedVendors]);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent-dark">
            Pilar 3 · Vendor Potensial &amp; Survey
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-primary sm:text-5xl">
            Kurasi Kandidat Terbaik
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {selectedVendors.length > 0 && (
            <button
              type="button"
              disabled={selectedVendors.length < 2}
              onClick={() => setShowCompareModal(true)}
              className={cn(
                "inline-flex min-h-[46px] items-center gap-2 rounded-full px-5 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
                selectedVendors.length >= 2
                  ? "border border-brand-accent bg-brand-accent-tint text-brand-primary shadow-sm hover:-translate-y-0.5 hover:bg-brand-accent/25"
                  : "cursor-not-allowed border border-brand-primary/12 bg-white/80 text-ink-muted",
              )}
            >
              <GitCompareArrows className="h-4 w-4 text-brand-accent-dark" />
              <span>Bandingkan ({selectedVendors.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-semibold text-white shadow-spatial-soft transition-transform hover:-translate-y-0.5 hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <Plus className="h-4 w-4 text-brand-accent-light" />
            <span>Tambah Vendor</span>
          </button>
        </div>
      </div>

      {/* ST-08 Comparison Selection Bar */}
      {selectedVendors.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-border-accent bg-white/95 px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
            <span className="font-semibold text-brand-primary">
              Dipilih untuk komparasi ({selectedVendors.length}/{MAX_COMPARE_VENDORS}):
            </span>
            {selectedVendors.map((v) => (
              <span
                key={v.id}
                className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-1 font-medium text-brand-primary"
              >
                {v.name}
                <button
                  type="button"
                  onClick={() => toggleCompareVendor(v.id)}
                  aria-label={`Hapus ${v.name} dari perbandingan`}
                  className="ml-0.5 rounded-full p-0.5 text-ink-muted hover:text-brand-primary"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {selectedVendors.length === 1 && (
              <span className="text-brand-accent-dark">
                Pilih minimal 1 vendor lagi untuk mulai membandingkan.
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCompareIds([])}
              className="min-h-[40px] rounded-full px-3 text-xs font-semibold text-ink-secondary hover:bg-brand-tint hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              Reset
            </button>
            <button
              type="button"
              disabled={selectedVendors.length < 2}
              onClick={() => setShowCompareModal(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              <GitCompareArrows className="h-3.5 w-3.5 text-brand-accent-light" />
              <span>Bandingkan ({selectedVendors.length})</span>
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="flex items-center justify-between rounded-2xl border border-brand-border-accent bg-brand-accent-tint/90 px-4 py-3 text-sm font-medium text-brand-primary">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="min-h-[40px] px-2 text-xs font-semibold text-brand-accent-dark underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Add Vendor Form */}
      {showAddForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleAddVendor}
          className="spatial-surface rounded-[28px] border border-brand-accent/35 p-6"
        >
          <h2 className="font-serif text-2xl font-semibold text-brand-primary">
            Tambah Kandidat Vendor
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="ven-name"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Nama Vendor
              </label>
              <input
                id="ven-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Taman Melati Ballroom"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ven-category"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Kategori
              </label>
              <select
                id="ven-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm font-medium text-ink-primary focus:border-brand-accent focus:outline-none"
              >
                {snapshot.budgetCategories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
                <option value="Dokumentasi">Dokumentasi</option>
                <option value="WO & MC">WO &amp; MC</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ven-city"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Kota / Area
              </label>
              <input
                id="ven-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Jakarta / Bandung"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ven-price"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Estimasi Paket (Rp)
              </label>
              <input
                id="ven-price"
                type="text"
                inputMode="numeric"
                value={priceRaw}
                onChange={(e) => {
                  const num = parseMoneyInput(e.target.value);
                  setPriceRaw(num > 0 ? num.toLocaleString("id-ID") : "");
                }}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ven-status"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Tahap Pipeline
              </label>
              <select
                id="ven-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as VendorStatus)}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm font-medium text-ink-primary focus:border-brand-accent focus:outline-none"
              >
                {VENDOR_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ven-notes"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Catatan Survey
              </label>
              <input
                id="ven-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Kelebihan / hal penting..."
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] rounded-full px-5 text-sm font-medium text-ink-secondary hover:bg-brand-tint"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-full bg-brand-primary px-6 text-sm font-semibold text-white hover:bg-brand-primary-soft"
            >
              Simpan Vendor
            </button>
          </div>
        </motion.form>
      )}

      {/* 6-Stage Pipeline Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={cn(
            "min-h-[44px] rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:text-sm",
            statusFilter === "all"
              ? "bg-brand-primary text-white shadow-sm"
              : "bg-white/90 text-ink-secondary hover:text-brand-primary",
          )}
        >
          Semua ({snapshot.vendors.length})
        </button>
        {VENDOR_STATUSES.map((st) => {
          const count = snapshot.vendors.filter((v) => v.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "min-h-[44px] rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:text-sm",
                statusFilter === st
                  ? "bg-brand-primary text-white shadow-sm"
                  : "bg-white/90 text-ink-secondary hover:text-brand-primary",
              )}
            >
              {STATUS_LABELS[st]} ({count})
            </button>
          );
        })}
      </div>

      {/* Vendor Gallery */}
      {filteredVendors.length === 0 ? (
        <div className="spatial-surface rounded-[28px] p-10 text-center">
          <p className="font-serif text-2xl font-semibold text-brand-primary">
            Belum ada vendor di tahap ini
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            Tambahkan kandidat baru atau pindahkan tahap vendor yang sudah ada.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredVendors.map((vendor) => {
            const isSelected = selectedCompareIds.includes(vendor.id);
            const isMaxedOut =
              !isSelected && selectedCompareIds.length >= MAX_COMPARE_VENDORS;

            return (
              <article
                key={vendor.id}
                className={cn(
                  "spatial-surface flex flex-col overflow-hidden rounded-[28px] transition-all",
                  isSelected &&
                    "ring-2 ring-brand-accent ring-offset-2 ring-offset-canvas",
                )}
              >
                {vendor.photoUrl ? (
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    <img
                      src={vendor.photoUrl}
                      alt={vendor.name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between">
                      <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-semibold text-white">
                        {vendor.category}
                      </span>
                      <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#F7E5B8]">
                        <Star className="h-3 w-3 fill-[#EAD093] text-[#EAD093]" />
                        {vendor.rating.toFixed(1)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between bg-gradient-to-br from-brand-primary to-brand-primary-soft px-5 py-5 text-white">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12 text-brand-accent-light">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-accent-light">
                        {vendor.category}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-brand-accent-light">
                      <Star className="h-3 w-3 fill-current" />
                      {vendor.rating.toFixed(1)}
                    </span>
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-serif text-2xl font-semibold leading-tight text-brand-primary">
                        {vendor.name}
                      </h2>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-brand-accent-dark" />
                        {vendor.city || "Lokasi menyusul"}
                      </span>
                      <span className="font-bold text-brand-primary tabular-nums">
                        {formatIDR(vendor.quotedPrice)}
                      </span>
                    </div>
                    {vendor.notes && (
                      <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
                        {vendor.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 space-y-3 border-t border-brand-primary/[0.08] pt-3.5">
                    <div>
                      <label
                        htmlFor={`status-${vendor.id}`}
                        className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted"
                      >
                        Tahap Survey
                      </label>
                      <select
                        id={`status-${vendor.id}`}
                        value={vendor.status}
                        onChange={(e) =>
                          updateVendorStatus(
                            vendor.id,
                            e.target.value as VendorStatus,
                          )
                        }
                        className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-brand-tint/60 px-3 text-xs font-semibold text-brand-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                      >
                        {VENDOR_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* ST-08 Checkbox Toggle for Comparison */}
                    <label
                      htmlFor={`compare-${vendor.id}`}
                      className={cn(
                        "flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors",
                        isSelected
                          ? "border-brand-accent bg-brand-accent-tint/80 text-brand-primary"
                          : isMaxedOut
                            ? "cursor-not-allowed border-brand-primary/10 bg-brand-tint/30 text-ink-muted opacity-65"
                            : "border-brand-primary/12 bg-white text-ink-secondary hover:border-brand-accent/60 hover:text-brand-primary",
                      )}
                    >
                      <span className="inline-flex items-center gap-2">
                        <input
                          id={`compare-${vendor.id}`}
                          type="checkbox"
                          checked={isSelected}
                          disabled={isMaxedOut}
                          onChange={() => toggleCompareVendor(vendor.id)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-md border transition-colors",
                            isSelected
                              ? "border-brand-primary bg-brand-primary text-brand-accent-light"
                              : "border-brand-primary/30 bg-white",
                          )}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span>
                          {isSelected
                            ? "Dipilih untuk dibandingkan"
                            : "Pilih untuk bandingkan"}
                        </span>
                      </span>
                      <GitCompareArrows className="h-3.5 w-3.5 text-brand-accent-dark" />
                    </label>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ST-08 Side-by-Side Comparison Modal (Desktop Table + Mobile Cards) */}
      <AnimatePresence>
        {showCompareModal && selectedVendors.length >= 2 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCompareModal(false)}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#101B30]/50 p-3 backdrop-blur-sm sm:p-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="vendor-compare-title"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-[28px] border border-brand-border-accent bg-white shadow-2xl"
            >
              {/* Modal Header */}
              <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-brand-primary/10 bg-white/95 px-5 py-4 backdrop-blur-md sm:px-7">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-accent-dark">
                    Komparasi Kandidat · ST-08
                  </p>
                  <h2
                    id="vendor-compare-title"
                    className="font-serif text-2xl font-semibold text-brand-primary sm:text-3xl"
                  >
                    Bandingkan {selectedVendors.length} Vendor
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCompareModal(false)}
                  aria-label="Tutup komparasi vendor"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-primary transition-colors hover:bg-brand-accent-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-5 sm:p-7">
                {/* Desktop Side-by-Side Matrix */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-brand-primary/10">
                        <th className="w-40 pb-4 pr-4 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                          Kriteria
                        </th>
                        {selectedVendors.map((v) => (
                          <th key={v.id} className="pb-4 px-3 align-top">
                            <div className="rounded-2xl border border-brand-primary/10 bg-brand-tint/45 p-3.5">
                              <span className="inline-block rounded-full bg-brand-accent-tint px-2.5 py-0.5 text-[10px] font-semibold text-brand-accent-dark">
                                {v.category}
                              </span>
                              <p className="mt-1.5 font-serif text-xl font-semibold text-brand-primary">
                                {v.name}
                              </p>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-primary/[0.08] text-sm">
                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Harga Penawaran
                        </th>
                        {selectedVendors.map((v) => (
                          <td key={v.id} className="px-3 py-4 align-top">
                            <p className="text-base font-bold text-brand-primary tabular-nums">
                              {formatIDR(v.quotedPrice)}
                            </p>
                            {lowestQuotedPrice !== null &&
                              v.quotedPrice === lowestQuotedPrice && (
                                <span className="mt-1 inline-block rounded-full bg-semantic-ok/12 px-2 py-0.5 text-[10px] font-semibold text-semantic-ok">
                                  Paling Hemat
                                </span>
                              )}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Rating
                        </th>
                        {selectedVendors.map((v) => (
                          <td key={v.id} className="px-3 py-4 align-top">
                            <div className="inline-flex items-center gap-1.5 font-semibold text-brand-primary">
                              <Star className="h-4 w-4 fill-brand-accent text-brand-accent" />
                              <span className="tabular-nums">
                                {v.rating.toFixed(1)} / 5.0
                              </span>
                            </div>
                            {highestRating !== null &&
                              v.rating === highestRating && (
                                <span className="ml-2 inline-block rounded-full bg-brand-accent-tint px-2 py-0.5 text-[10px] font-semibold text-brand-accent-dark">
                                  Tertinggi
                                </span>
                              )}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Status
                        </th>
                        {selectedVendors.map((v) => (
                          <td key={v.id} className="px-3 py-4 align-top">
                            <span className="inline-flex rounded-full bg-brand-primary px-3 py-1 text-xs font-semibold text-white">
                              {STATUS_LABELS[v.status]}
                            </span>
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Kota
                        </th>
                        {selectedVendors.map((v) => (
                          <td
                            key={v.id}
                            className="px-3 py-4 align-top text-ink-primary"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-brand-accent-dark" />
                              {v.city || "Lokasi menyusul"}
                            </span>
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Catatan
                        </th>
                        {selectedVendors.map((v) => (
                          <td
                            key={v.id}
                            className="px-3 py-4 align-top text-xs leading-relaxed text-ink-secondary"
                          >
                            {v.notes || "Belum ada catatan survey."}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Comparison Cards (390px-safe, 0 horizontal overflow) */}
                <div className="space-y-4 md:hidden">
                  {selectedVendors.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-brand-border-accent bg-brand-tint/35 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded-full bg-brand-accent-tint px-2.5 py-0.5 text-[10px] font-semibold text-brand-accent-dark">
                            {v.category}
                          </span>
                          <h3 className="mt-1 font-serif text-xl font-semibold text-brand-primary">
                            {v.name}
                          </h3>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-brand-primary shadow-sm">
                          <Star className="h-3.5 w-3.5 fill-brand-accent text-brand-accent" />
                          {v.rating.toFixed(1)}
                        </span>
                      </div>

                      <dl className="mt-3 space-y-2 border-t border-brand-primary/10 pt-3 text-xs">
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-muted">Harga Penawaran</dt>
                          <dd className="flex items-center gap-1.5 font-bold text-brand-primary tabular-nums">
                            {lowestQuotedPrice !== null &&
                              v.quotedPrice === lowestQuotedPrice && (
                                <span className="rounded-full bg-semantic-ok/12 px-2 py-0.5 text-[10px] font-semibold text-semantic-ok">
                                  Hemat
                                </span>
                              )}
                            {formatIDR(v.quotedPrice)}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-muted">Status</dt>
                          <dd className="font-semibold text-brand-primary">
                            {STATUS_LABELS[v.status]}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-muted">Kota</dt>
                          <dd className="font-medium text-ink-primary">
                            {v.city || "Lokasi menyusul"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted">Catatan</dt>
                          <dd className="mt-1 leading-relaxed text-ink-secondary">
                            {v.notes || "Belum ada catatan survey."}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
