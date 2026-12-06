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
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import type { SavingEntry, SavingSource } from "@repo/validation";
import type { SavingSourceKey, SavingsPaceStatus } from "@repo/domain";
import { useGuestWorkspace } from "@/lib/guest-store";
import {
  cn,
  formatCompactIDR,
  formatIDR,
  formatIndoDate,
  parseMoneyInput,
  todayIsoDate,
} from "@/lib/utils";
import { TwinRingHalo } from "@/components/features/home/TwinRingHalo";

const PACE_META: Record<
  SavingsPaceStatus,
  { label: string; haloTone: "ok" | "warn" | "danger"; badgeClass: string }
> = {
  achieved: {
    label: "Target Tercapai",
    haloTone: "ok",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  on_track: {
    label: "On Track",
    haloTone: "ok",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  accelerate: {
    label: "Perlu Percepat",
    haloTone: "warn",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  unset: {
    label: "Belum Atur Target",
    haloTone: "warn",
    badgeClass: "border-brand-primary/15 bg-brand-tint text-ink-secondary",
  },
};

export default function TabunganPage() {
  const {
    snapshot,
    savingsSummary,
    budgetSummary,
    addSavingEntry,
    updateSavingEntry,
    deleteSavingEntry,
    updateSavingGoal,
  } = useGuestWorkspace();

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(
    snapshot.savingGoalAmount.toLocaleString("id-ID"),
  );
  const [goalTargetDate, setGoalTargetDate] = useState(
    snapshot.profile.isDateUnsure ? "" : (snapshot.profile.targetDate ?? ""),
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [amountRaw, setAmountRaw] = useState("5.000.000");
  const [source, setSource] = useState<SavingSource>("joint");
  const [entryDate, setEntryDate] = useState(todayIsoDate());
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Inline edit & 2-click delete state for saving entries
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editAmountRaw, setEditAmountRaw] = useState("");
  const [editSource, setEditSource] = useState<SavingSource>("joint");
  const [editDate, setEditDate] = useState(todayIsoDate());
  const [editNote, setEditNote] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const paceInfo = PACE_META[savingsSummary.paceStatus];

  const sourceLabel = (s: SavingSourceKey): string => {
    switch (s) {
      case "partner_a":
        return snapshot.profile.partnerAName;
      case "partner_b":
        return snapshot.profile.partnerBName;
      case "joint":
        return "Tabungan Bersama";
      case "other":
        return "Lainnya";
    }
  };

  const handleSaveGoal = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = goalInput.trim() === "" ? 0 : parseMoneyInput(goalInput);
    const nextDate = goalTargetDate.trim() ? goalTargetDate.trim() : null;
    const res = updateSavingGoal(parsed, nextDate);
    if (!res.ok) {
      setFeedback(res.error ?? "Target tabungan tidak valid.");
      return;
    }
    setEditingGoal(false);
    setFeedback(
      parsed === 0
        ? "Target dana direset ke Rp 0 (belum atur target)."
        : "Target dana & tanggal tabungan berhasil diperbarui.",
    );
  };

  const startEditEntry = (entry: SavingEntry) => {
    setConfirmDeleteId(null);
    setEditingEntryId(entry.id);
    setEditAmountRaw(entry.amount.toLocaleString("id-ID"));
    setEditSource(entry.source);
    setEditDate(entry.entryDate.slice(0, 10));
    setEditNote(entry.note);
  };

  const handleSaveEditEntry = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingEntryId) return;
    const parsed = parseMoneyInput(editAmountRaw);
    if (parsed <= 0) {
      setFeedback("Nominal setoran harus lebih dari Rp 0.");
      return;
    }
    const res = updateSavingEntry(editingEntryId, {
      amount: parsed,
      source: editSource,
      entryDate: editDate,
      note: editNote.trim() || "Setoran tabungan pernikahan",
    });
    if (!res.ok) {
      setFeedback(res.error ?? "Gagal memperbarui setoran.");
      return;
    }
    setEditingEntryId(null);
    setFeedback("Catatan setoran berhasil diperbarui.");
  };

  const handleConfirmDeleteEntry = (entryId: string) => {
    const res = deleteSavingEntry(entryId);
    if (!res.ok) {
      setFeedback(res.error ?? "Gagal menghapus setoran.");
      return;
    }
    setConfirmDeleteId(null);
    if (editingEntryId === entryId) {
      setEditingEntryId(null);
    }
    setFeedback("Catatan setoran telah dihapus.");
  };

  const contributionRows: Array<{
    key: SavingSourceKey;
    label: string;
    amount: number;
    pct: number;
  }> = (["partner_a", "partner_b", "joint", "other"] as const).map((key) => {
    const amount = savingsSummary.sourceBreakdown[key] ?? 0;
    const pct =
      savingsSummary.totalSaved > 0
        ? Math.round((amount * 100) / savingsSummary.totalSaved)
        : 0;
    return {
      key,
      label: sourceLabel(key),
      amount,
      pct,
    };
  });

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
            statusLabel={paceInfo.label}
            statusTone={paceInfo.haloTone}
          />
        </div>

        <div className="space-y-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
                  Total Tabungan Terkumpul
                </p>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                    paceInfo.badgeClass,
                  )}
                >
                  {paceInfo.label}
                </span>
                {savingsSummary.surplusAmount > 0 && (
                  <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 tabular-nums">
                    Surplus +{formatIDR(savingsSummary.surplusAmount)}
                  </span>
                )}
              </div>
              <p className="mt-1 font-serif text-4xl font-semibold text-brand-primary tabular-nums sm:text-5xl">
                {formatIDR(savingsSummary.totalSaved)}
              </p>
              {savingsSummary.recommendedMonthlyAmount !== null &&
                savingsSummary.recommendedMonthlyAmount > 0 && (
                  <p className="mt-1.5 text-xs font-semibold text-brand-accent-dark tabular-nums">
                    Perlu nabung{" "}
                    {formatIDR(savingsSummary.recommendedMonthlyAmount)} / bulan
                    {savingsSummary.monthsUntilTarget !== null
                      ? ` (${savingsSummary.monthsUntilTarget} bulan menuju target)`
                      : ""}
                  </p>
                )}
            </div>

            {editingGoal ? (
              <form
                onSubmit={handleSaveGoal}
                className="w-full max-w-md space-y-2.5 rounded-2xl border border-brand-border-accent bg-white/95 p-3.5 shadow-sm sm:w-auto"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="goal-amount-input"
                      className="mb-1 block text-[11px] font-semibold text-brand-primary"
                    >
                      Target Dana (Rp, boleh 0)
                    </label>
                    <input
                      id="goal-amount-input"
                      type="text"
                      inputMode="numeric"
                      aria-label="Target dana baru"
                      value={goalInput}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d]/g, "");
                        if (raw === "") {
                          setGoalInput("");
                          return;
                        }
                        const num = Number.parseInt(raw, 10);
                        setGoalInput(
                          Number.isFinite(num) ? num.toLocaleString("id-ID") : "0",
                        );
                      }}
                      placeholder="0"
                      className="min-h-[44px] w-full rounded-xl border border-brand-accent bg-white px-3.5 text-sm font-semibold text-brand-primary tabular-nums focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="goal-date-input"
                      className="mb-1 block text-[11px] font-semibold text-brand-primary"
                    >
                      Target Tanggal (opsional)
                    </label>
                    <input
                      id="goal-date-input"
                      type="date"
                      aria-label="Target tanggal tabungan"
                      value={goalTargetDate}
                      onChange={(e) => setGoalTargetDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-brand-primary/20 bg-white px-3 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingGoal(false)}
                    className="min-h-[44px] rounded-full px-3.5 text-xs font-semibold text-ink-secondary hover:bg-brand-tint"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-brand-primary px-4 text-xs font-semibold text-white hover:bg-brand-primary-soft"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Simpan Target
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGoalInput(
                    snapshot.savingGoalAmount.toLocaleString("id-ID"),
                  );
                  setGoalTargetDate(
                    snapshot.profile.isDateUnsure
                      ? ""
                      : (snapshot.profile.targetDate ?? ""),
                  );
                  setEditingGoal(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-border-accent bg-white px-4 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-accent-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                <PencilLine className="h-3.5 w-3.5 text-brand-accent-dark" />
                <span>
                  Target:{" "}
                  {savingsSummary.goalAmount > 0
                    ? formatCompactIDR(savingsSummary.goalAmount)
                    : "Belum diatur"}
                  {!snapshot.profile.isDateUnsure && snapshot.profile.targetDate
                    ? ` · ${formatIndoDate(snapshot.profile.targetDate)}`
                    : ""}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-brand-tint/70 p-4">
              <p className="text-xs font-medium text-ink-secondary">
                {savingsSummary.surplusAmount > 0
                  ? "Surplus di Atas Target"
                  : "Sisa Menuju Target"}
              </p>
              <p
                className={cn(
                  "mt-1 text-lg font-bold tabular-nums",
                  savingsSummary.surplusAmount > 0
                    ? "text-emerald-700"
                    : "text-brand-primary",
                )}
              >
                {savingsSummary.surplusAmount > 0
                  ? `+${formatIDR(savingsSummary.surplusAmount)}`
                  : formatIDR(savingsSummary.remainingAmount)}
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
                {savingsSummary.paceStatus === "unset"
                  ? "Atur target dulu"
                  : savingsSummary.isGoalReached
                    ? "Target Tercapai"
                    : savingsSummary.estimatedMonthsRemaining !== null
                      ? `± ${savingsSummary.estimatedMonthsRemaining} bulan lagi`
                      : "Belum ada setoran"}
              </p>
              {savingsSummary.estimatedTargetMonthLabel &&
                !savingsSummary.isGoalReached && (
                  <p className="mt-0.5 text-[11px] font-semibold text-brand-accent-dark">
                    Estimasi tercapai: {savingsSummary.estimatedTargetMonthLabel}
                  </p>
                )}
            </div>
          </div>

          {/* ST-03: Ringkasan Kontribusi per Sumber */}
          <div className="rounded-2xl border border-brand-primary/10 bg-white/85 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Kontribusi per Sumber
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {contributionRows.map((row) => (
                <div key={row.key} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-brand-primary">
                      {row.label}
                    </span>
                    <span className="shrink-0 font-medium text-ink-secondary tabular-nums">
                      <strong className="font-semibold text-brand-primary">
                        {formatIDR(row.amount)}
                      </strong>{" "}
                      ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-primary/[0.08]">
                    <div
                      className="h-full rounded-full bg-brand-accent transition-all duration-500"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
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

        {snapshot.savingEntries.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-brand-primary/15 bg-brand-tint/35 px-5 py-8 text-center text-sm text-ink-secondary">
            Belum ada catatan setoran. Klik tombol{" "}
            <strong className="font-semibold text-brand-primary">
              Catat Setoran
            </strong>{" "}
            di atas untuk mulai mencatat tabungan pernikahan kalian.
          </div>
        ) : (
          <div className="mt-5 divide-y divide-brand-primary/[0.07]">
            {snapshot.savingEntries.map((entry) => {
              const isEditing = editingEntryId === entry.id;
              const isConfirmingDelete = confirmDeleteId === entry.id;

              if (isEditing) {
                return (
                  <form
                    key={entry.id}
                    onSubmit={handleSaveEditEntry}
                    className="space-y-3 py-4"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label
                          htmlFor={`edit-sav-amount-${entry.id}`}
                          className="mb-1 block text-[11px] font-semibold text-brand-primary"
                        >
                          Nominal (Rp)
                        </label>
                        <input
                          id={`edit-sav-amount-${entry.id}`}
                          type="text"
                          inputMode="numeric"
                          value={editAmountRaw}
                          onChange={(e) => {
                            const num = parseMoneyInput(e.target.value);
                            setEditAmountRaw(
                              num > 0 ? num.toLocaleString("id-ID") : "",
                            );
                          }}
                          className="min-h-[44px] w-full rounded-xl border border-brand-primary/20 bg-white px-3 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`edit-sav-source-${entry.id}`}
                          className="mb-1 block text-[11px] font-semibold text-brand-primary"
                        >
                          Sumber Dana
                        </label>
                        <select
                          id={`edit-sav-source-${entry.id}`}
                          value={editSource}
                          onChange={(e) =>
                            setEditSource(e.target.value as SavingSource)
                          }
                          className="min-h-[44px] w-full rounded-xl border border-brand-primary/20 bg-white px-3 text-sm font-medium text-ink-primary focus:border-brand-accent focus:outline-none"
                        >
                          <option value="joint">Tabungan Bersama</option>
                          <option value="partner_a">
                            {snapshot.profile.partnerAName}
                          </option>
                          <option value="partner_b">
                            {snapshot.profile.partnerBName}
                          </option>
                          <option value="other">Lainnya</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`edit-sav-date-${entry.id}`}
                          className="mb-1 block text-[11px] font-semibold text-brand-primary"
                        >
                          Tanggal
                        </label>
                        <input
                          id={`edit-sav-date-${entry.id}`}
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl border border-brand-primary/20 bg-white px-3 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`edit-sav-note-${entry.id}`}
                          className="mb-1 block text-[11px] font-semibold text-brand-primary"
                        >
                          Catatan
                        </label>
                        <input
                          id={`edit-sav-note-${entry.id}`}
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl border border-brand-primary/20 bg-white px-3 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingEntryId(null)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-4 text-xs font-semibold text-ink-secondary hover:bg-brand-tint"
                      >
                        <X className="h-3.5 w-3.5" />
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white hover:bg-brand-primary-soft"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Simpan Perubahan
                      </button>
                    </div>
                  </form>
                );
              }

              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-accent-tint text-brand-accent-dark">
                      <PiggyBank className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink-primary">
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

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-base font-bold text-semantic-ok tabular-nums">
                      +{formatIDR(entry.amount)}
                    </span>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmDeleteEntry(entry.id)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-rose-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                        >
                          Yakin Hapus?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex min-h-[44px] items-center rounded-full bg-brand-tint px-3 text-xs font-semibold text-ink-secondary hover:text-brand-primary"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditEntry(entry)}
                          aria-label={`Edit setoran ${entry.note}`}
                          className="flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-brand-tint hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                        >
                          <PencilLine className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEntryId(null);
                            setConfirmDeleteId(entry.id);
                          }}
                          aria-label={`Hapus setoran ${entry.note}`}
                          className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
