"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Building2, MapPin, Plus, Star } from "lucide-react";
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

export default function VendorPage() {
  const { snapshot, addVendor, updateVendorStatus } = useGuestWorkspace();
  const [statusFilter, setStatusFilter] = useState<VendorStatus | "all">("all");
  const [showAddForm, setShowAddForm] = useState(false);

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
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-semibold text-white shadow-spatial-soft transition-transform hover:-translate-y-0.5 hover:bg-brand-primary-soft"
        >
          <Plus className="h-4 w-4 text-brand-accent-light" />
          <span>Tambah Vendor</span>
        </button>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-2xl border border-brand-border-accent bg-brand-accent-tint/90 px-4 py-3 text-sm font-medium text-brand-primary">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold text-brand-accent-dark underline"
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
            "min-h-[42px] rounded-full px-4 text-xs font-semibold transition-colors sm:text-sm",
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
                "min-h-[42px] rounded-full px-4 text-xs font-semibold transition-colors sm:text-sm",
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
          {filteredVendors.map((vendor) => (
            <article
              key={vendor.id}
              className="spatial-surface flex flex-col overflow-hidden rounded-[28px]"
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
                  <h2 className="font-serif text-2xl font-semibold leading-tight text-brand-primary">
                    {vendor.name}
                  </h2>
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

                <div className="mt-5 border-t border-brand-primary/[0.08] pt-3.5">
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
                    className="min-h-[42px] w-full rounded-xl border border-brand-primary/15 bg-brand-tint/60 px-3 text-xs font-semibold text-brand-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                  >
                    {VENDOR_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
