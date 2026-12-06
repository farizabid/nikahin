"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Calendar, Plus, Receipt, Wallet } from "lucide-react";
import type { PaymentType } from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import {
  cn,
  formatCompactIDR,
  formatIDR,
  formatIndoDate,
  parseMoneyInput,
  todayIsoDate,
} from "@/lib/utils";

const PAYMENT_BADGE: Record<PaymentType, string> = {
  dp: "DP",
  termin: "Termin",
  lunas: "Lunas",
  harian: "Harian",
};

export default function BudgetPage() {
  const { snapshot, budgetSummary, addExpense } = useGuestWorkspace();

  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<string>("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(
    snapshot.budgetCategories[0]?.id ?? "cat_venue",
  );
  const [amountRaw, setAmountRaw] = useState("10.000.000");
  const [paymentType, setPaymentType] = useState<PaymentType>("dp");
  const [expenseDate, setExpenseDate] = useState(todayIsoDate());
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const categoryNameById = new Map(
    snapshot.budgetCategories.map((c) => [c.id, c.name]),
  );

  const filteredExpenses =
    selectedCategoryFilter === "all"
      ? snapshot.expenses
      : snapshot.expenses.filter(
          (exp) => exp.categoryId === selectedCategoryFilter,
        );

  const handleSubmitExpense = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amount = parseMoneyInput(amountRaw);
    const res = addExpense({
      categoryId,
      title: title.trim() || "Pembayaran vendor pernikahan",
      amount,
      paymentType,
      expenseDate,
      note: note.trim(),
    });
    if (!res.ok) {
      setFeedback(res.error ?? "Gagal mencatat pengeluaran.");
      return;
    }
    setTitle("");
    setNote("");
    setShowAddForm(false);
    setFeedback("Pengeluaran berhasil dicatat ke pos budget.");
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent-dark">
            Pilar 2 · Budget &amp; Pengeluaran
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-primary sm:text-5xl">
            Alokasi &amp; Realisasi
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-semibold text-white shadow-spatial-soft transition-transform hover:-translate-y-0.5 hover:bg-brand-primary-soft"
        >
          <Plus className="h-4 w-4 text-brand-accent-light" />
          <span>Catat Pengeluaran</span>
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

      {/* Add Expense Card */}
      {showAddForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmitExpense}
          className="spatial-surface rounded-[28px] border border-brand-accent/35 p-6"
        >
          <h2 className="font-serif text-2xl font-semibold text-brand-primary">
            Catat Pengeluaran Baru
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="exp-title"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Judul Pengeluaran
              </label>
              <input
                id="exp-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Mis. Termin 1 Katering"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="exp-amount"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Nominal (Rp)
              </label>
              <input
                id="exp-amount"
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
                htmlFor="exp-cat"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Pos Budget
              </label>
              <select
                id="exp-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm font-medium text-ink-primary focus:border-brand-accent focus:outline-none"
              >
                {snapshot.budgetCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="exp-type"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Jenis Pembayaran
              </label>
              <select
                id="exp-type"
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value as PaymentType)}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm font-medium text-ink-primary focus:border-brand-accent focus:outline-none"
              >
                <option value="dp">DP / Uang Muka</option>
                <option value="termin">Termin</option>
                <option value="lunas">Lunas</option>
                <option value="harian">Harian</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="exp-date"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Tanggal
              </label>
              <input
                id="exp-date"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="exp-note"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Catatan
              </label>
              <input
                id="exp-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Opsional"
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
              Simpan Pengeluaran
            </button>
          </div>
        </motion.form>
      )}

      {/* Top Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="spatial-surface rounded-[26px] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Total Pagu Budget
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-brand-primary tabular-nums">
            {formatIDR(budgetSummary.totalAllocated)}
          </p>
        </div>
        <div className="spatial-surface rounded-[26px] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Realisasi Terpakai ({budgetSummary.spentPercent}%)
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-brand-accent-dark tabular-nums">
            {formatIDR(budgetSummary.totalSpent)}
          </p>
        </div>
        <div className="spatial-surface rounded-[26px] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            {budgetSummary.isOverbudget ? "Melebihi Pagu" : "Sisa Pagu Aman"}
          </p>
          <p
            className={cn(
              "mt-2 font-serif text-3xl font-semibold tabular-nums",
              budgetSummary.isOverbudget
                ? "text-semantic-danger"
                : "text-semantic-ok",
            )}
          >
            {formatIDR(budgetSummary.totalRemaining)}
          </p>
        </div>
      </section>

      {/* Category Progress Bars (Borderless) */}
      <section className="spatial-surface rounded-[30px] p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <Wallet className="h-5 w-5 text-brand-accent-dark" />
          <h2 className="font-serif text-2xl font-semibold text-brand-primary">
            Pagu Per Pos Kategori
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          {budgetSummary.categories.map((cat) => {
            const pct = Math.min(100, cat.spentPercent);
            const tone = cat.isOverbudget
              ? "bg-semantic-danger"
              : cat.spentPercent >= 80
                ? "bg-semantic-warn"
                : "bg-brand-primary";
            return (
              <div
                key={cat.id}
                className="rounded-2xl bg-brand-tint/55 p-4 transition-colors hover:bg-brand-tint/85"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-brand-primary">
                    {cat.name}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums",
                      cat.isOverbudget
                        ? "bg-semantic-danger/12 text-semantic-danger"
                        : cat.spentPercent >= 80
                          ? "bg-semantic-warn/15 text-semantic-warn"
                          : "bg-semantic-ok/12 text-semantic-ok",
                    )}
                  >
                    {cat.spentPercent}%
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-brand-primary/10">
                  <div
                    className={cn("h-full rounded-full transition-all", tone)}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-ink-secondary tabular-nums">
                  <span>Terpakai {formatCompactIDR(cat.spentAmount)}</span>
                  <span>Pagu {formatCompactIDR(cat.allocatedAmount)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Expense List */}
      <section className="spatial-surface rounded-[30px] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl font-semibold text-brand-primary">
            Riwayat Pengeluaran
          </h2>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategoryFilter("all")}
              className={cn(
                "min-h-[38px] rounded-full px-3.5 text-xs font-semibold transition-colors",
                selectedCategoryFilter === "all"
                  ? "bg-brand-primary text-white"
                  : "bg-brand-tint text-ink-secondary hover:text-brand-primary",
              )}
            >
              Semua
            </button>
            {snapshot.budgetCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryFilter(cat.id)}
                className={cn(
                  "min-h-[38px] rounded-full px-3.5 text-xs font-semibold transition-colors",
                  selectedCategoryFilter === cat.id
                    ? "bg-brand-primary text-white"
                    : "bg-brand-tint text-ink-secondary hover:text-brand-primary",
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 divide-y divide-brand-primary/[0.07]">
          {filteredExpenses.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-secondary">
              Belum ada pengeluaran di pos kategori ini.
            </p>
          ) : (
            filteredExpenses.map((exp) => (
              <div
                key={exp.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-tint text-brand-primary">
                    <Receipt className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink-primary">
                      {exp.title}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                      <span className="rounded-full bg-brand-accent-tint px-2.5 py-0.5 font-semibold text-brand-accent-dark">
                        {PAYMENT_BADGE[exp.paymentType]}
                      </span>
                      <span>
                        {categoryNameById.get(exp.categoryId) ?? "Lainnya"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatIndoDate(exp.expenseDate)}
                      </span>
                    </div>
                  </div>
                </div>

                <span className="text-base font-bold text-brand-primary tabular-nums">
                  -{formatIDR(exp.amount)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
