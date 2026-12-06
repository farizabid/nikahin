"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Check,
  PencilLine,
  PiggyBank,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { SavingSource } from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import {
  formatCompactIDR,
  formatIDR,
  formatIndoDate,
  parseMoneyInput,
  todayIsoDate,
} from "@/lib/utils";
import { TwinRingHalo } from "@/components/features/home/TwinRingHalo";

export default function TabunganPage() {
  const {
    snapshot,
    savingsSummary,
    budgetSummary,
    addSavingEntry,
    updateSavingGoal,
  } = useGuestWorkspace();

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(
    snapshot.savingGoalAmount.toLocaleString("id-ID"),
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [amountRaw, setAmountRaw] = useState("5.000.000");
  const [source, setSource] = useState<SavingSource>("joint");
  const [entryDate, setEntryDate] = useState(todayIsoDate());
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const sourceLabel = (s: SavingSource): string => {
    switch (s) {
      case "partner_a":
        return snapshot.profile.partnerAName;
      case "partner_b":
        return snapshot.profile.partnerBName;
      case "joint":
        return "Tabungan Bersama";
      case "other":
        return "Bonus / Keluarga";
    }
  };

  const handleSaveGoal = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = parseMoneyInput(goalInput);
    const res = updateSavingGoal(parsed);
    if (!res.ok) {
      setFeedback(res.error ?? "Target tabungan harus lebih dari Rp 0.");
      return;
    }
    setEditingGoal(false);
    setFeedback("Target dana tabungan berhasil diperbarui.");
  };

  const handleAddSaving = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = parseMoneyInput(amountRaw);
    const res = addSavingEntry({
      amount: parsed,
      source,
      entryDate,
      note: note.trim() || "Setoran tabungan pernikahan",
    });
    if (!res.ok) {
      setFeedback(res.error ?? "Gagal mencatat setoran.");
      return;
    }
    setNote("");
    setShowAddForm(false);
    setFeedback(
      res.crossedMilestone
        ? `Setoran tercatat & menembus milestone ${res.crossedMilestone}%!`
        : "Setoran tabungan berhasil dicatat.",
    );
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent-dark">
            Pilar 1 · Tabungan Pernikahan
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-primary sm:text-5xl">
            Progres Dana Berdua
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-semibold text-white shadow-spatial-soft transition-transform hover:-translate-y-0.5 hover:bg-brand-primary-soft"
        >
          <Plus className="h-4 w-4 text-brand-accent-light" />
          <span>Catat Setoran</span>
        </button>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-2xl border border-brand-border-accent bg-brand-accent-tint/90 px-4 py-3 text-sm font-medium text-brand-primary">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-accent-dark" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold text-brand-accent-dark underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Quick Add Saving Drawer Card */}
      {showAddForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleAddSaving}
          className="spatial-surface rounded-[28px] border border-brand-accent/35 p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-2xl font-semibold text-brand-primary">
              Catat Setoran Baru
            </h2>
            <span className="rounded-full bg-brand-accent-tint px-3 py-1 text-xs font-semibold text-brand-accent-dark">
              Tip: Coba setor Rp 5.000.000 untuk lihat Selebrasi Melati 75%!
            </span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="sav-amount"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Nominal (Rp)
              </label>
              <input
                id="sav-amount"
                type="text"
                inputMode="numeric"
                value={amountRaw}
                onChange={(e) => {
                  const num = parseMoneyInput(e.target.value);
                  setAmountRaw(num > 0 ? num.toLocaleString("id-ID") : "");
                }}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="sav-source"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Sumber Dana
              </label>
              <select
                id="sav-source"
                value={source}
                onChange={(e) => setSource(e.target.value as SavingSource)}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm font-medium text-ink-primary focus:border-brand-accent focus:outline-none"
              >
                <option value="joint">Tabungan Bersama</option>
                <option value="partner_a">
                  {snapshot.profile.partnerAName}
                </option>
                <option value="partner_b">
                  {snapshot.profile.partnerBName}
                </option>
                <option value="other">Bonus / Keluarga</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sav-date"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Tanggal Setoran
              </label>
              <input
                id="sav-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="sav-note"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Catatan
              </label>
              <input
                id="sav-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Mis. Setoran bulan ini"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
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
              Simpan Setoran
            </button>
          </div>
        </motion.form>
      )}

      {/* Summary Surface */}
      <section className="spatial-surface grid grid-cols-1 items-center gap-8 rounded-[32px] p-6 sm:p-8 lg:grid-cols-12">
        <div className="flex justify-center lg:col-span-4">
          <TwinRingHalo
            savingsPercent={savingsSummary.progressPercent}
            budgetPercent={budgetSummary.spentPercent}
            statusLabel={
              savingsSummary.isGoalReached ? "Target Tercapai" : "On Track"
            }
            statusTone="ok"
          />
        </div>

        <div className="space-y-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
                Total Tabungan Terkumpul
              </p>
              <p className="mt-1 font-serif text-4xl font-semibold text-brand-primary tabular-nums sm:text-5xl">
                {formatIDR(savingsSummary.totalSaved)}
              </p>
            </div>

            {editingGoal ? (
              <form
                onSubmit={handleSaveGoal}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Target dana baru"
                  value={goalInput}
                  onChange={(e) => {
                    const num = parseMoneyInput(e.target.value);
                    setGoalInput(num > 0 ? num.toLocaleString("id-ID") : "");
                  }}
                  className="min-h-[44px] w-44 rounded-full border border-brand-accent bg-white px-4 text-sm font-semibold text-brand-primary tabular-nums focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-brand-primary px-4 text-xs font-semibold text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  Simpan
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGoalInput(
                    snapshot.savingGoalAmount.toLocaleString("id-ID"),
                  );
                  setEditingGoal(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-border-accent bg-white px-4 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-accent-tint"
              >
                <PencilLine className="h-3.5 w-3.5 text-brand-accent-dark" />
                <span>
                  Target: {formatCompactIDR(savingsSummary.goalAmount)}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-brand-tint/70 p-4">
              <p className="text-xs font-medium text-ink-secondary">
                Sisa Menuju Target
              </p>
              <p className="mt-1 text-lg font-bold text-brand-primary tabular-nums">
                {formatIDR(savingsSummary.remainingAmount)}
              </p>
            </div>
            <div className="rounded-2xl bg-brand-tint/70 p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                <TrendingUp className="h-3.5 w-3.5 text-brand-accent-dark" />
                Rata-Rata / Bulan
              </p>
              <p className="mt-1 text-lg font-bold text-brand-primary tabular-nums">
                {formatIDR(savingsSummary.monthlyAverage)}
              </p>
            </div>
            <div className="rounded-2xl bg-brand-accent-tint p-4">
              <p className="text-xs font-medium text-brand-accent-dark">
                Proyeksi Tercapai
              </p>
              <p className="mt-1 text-lg font-bold text-brand-primary tabular-nums">
                {savingsSummary.isGoalReached
                  ? "Sudah Tercapai"
                  : savingsSummary.estimatedMonthsRemaining !== null
                    ? `± ${savingsSummary.estimatedMonthsRemaining} bulan lagi`
                    : "Belum ada setoran"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Saving History */}
      <section className="spatial-surface rounded-[30px] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-brand-primary">
              Riwayat Setoran
            </h2>
            <p className="text-xs text-ink-secondary">
              {snapshot.savingEntries.length} catatan setoran tersimpan rapi
            </p>
          </div>
        </div>

        <div className="mt-5 divide-y divide-brand-primary/[0.07]">
          {snapshot.savingEntries.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-accent-tint text-brand-accent-dark">
                  <PiggyBank className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink-primary">
                    {entry.note}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                    <span className="rounded-full bg-brand-tint px-2.5 py-0.5 font-medium text-brand-primary">
                      {sourceLabel(entry.source)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatIndoDate(entry.entryDate)}
                    </span>
                  </div>
                </div>
              </div>

              <span className="text-base font-bold text-semantic-ok tabular-nums">
                +{formatIDR(entry.amount)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
