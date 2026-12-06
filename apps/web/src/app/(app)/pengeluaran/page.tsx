"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";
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

export default function PengeluaranPage() {
  const { snapshot, budgetSummary, addExpense, deleteExpense } =
    useGuestWorkspace();

  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<string>("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(
    snapshot.budgetCategories[0]?.id ?? "cat_venue",
  );
  const [amountRaw, setAmountRaw] = useState("");
  const [paymentType, setPaymentType] = useState<PaymentType>("dp");
  const [expenseDate, setExpenseDate] = useState(todayIsoDate());
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const categoryNameById = new Map(
    snapshot.budgetCategories.map((c) => [c.id, c.name]),
  );

  const effectiveCategoryId = snapshot.budgetCategories.some(
    (c) => c.id === categoryId,
  )
    ? categoryId
    : (snapshot.budgetCategories[0]?.id ?? "");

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
      categoryId: effectiveCategoryId,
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
    setAmountRaw("");
    setNote("");
    setShowAddForm(false);
    setFeedback("Pengeluaran berhasil dicatat.");
  };

  const handleDelete = (expId: string, expTitle: string) => {
    const res = deleteExpense(expId);
    if (!res.ok) {
      setFeedback(res.error ?? "Gagal menghapus pengeluaran.");
      return;
    }
    setFeedback(`Pengeluaran "${expTitle}" dihapus.`);
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent-dark">
            Realisasi Transaksi · DP, Termin &amp; Pelunasan
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-primary sm:text-5xl">
            Pengeluaran
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Catat semua pembayaran vendor &amp; kebutuhan acara. Untuk mengatur
            pagu maksimal tiap kategori, buka menu{" "}
            <Link
              href="/budget"
              className="font-semibold text-brand-primary underline decoration-brand-accent underline-offset-4 hover:text-brand-accent-dark"
            >
              Budget
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/budget"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-brand-primary/15 bg-white px-5 text-sm font-semibold text-brand-primary shadow-sm transition-colors hover:border-brand-accent hover:bg-brand-accent-tint"
          >
            <span>Atur Target Budget</span>
            <ArrowRight className="h-4 w-4 text-brand-accent-dark" />
          </Link>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-semibold text-white shadow-spatial-soft transition-transform hover:-translate-y-0.5 hover:bg-brand-primary-soft"
          >
            <Plus className="h-4 w-4 text-brand-accent-light" />
            <span>Catat Pengeluaran</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between rounded-2xl border border-brand-border-accent bg-brand-accent-tint/90 px-4 py-3 text-sm font-medium text-brand-primary"
        >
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

      {/* Add Expense Form */}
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
                placeholder="Mis. DP Gedung atau Termin 1 Katering"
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
                required
                value={amountRaw}
                onChange={(e) => {
                  const num = parseMoneyInput(e.target.value);
                  setAmountRaw(num > 0 ? num.toLocaleString("id-ID") : "");
                }}
                placeholder="Mis. 5.000.000"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="exp-cat"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Kategori Budget
              </label>
              <select
                id="exp-cat"
                value={effectiveCategoryId}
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
            Total Pengeluaran ({snapshot.expenses.length} Transaksi)
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-brand-accent-dark tabular-nums">
            {formatIDR(budgetSummary.totalSpent)}
          </p>
        </div>
        <div className="spatial-surface rounded-[26px] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Total Target Budget
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-brand-primary tabular-nums">
            {formatIDR(budgetSummary.totalAllocated)}
          </p>
        </div>
        <div className="spatial-surface rounded-[26px] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            {budgetSummary.isOverbudget ? "Melebihi Budget" : "Sisa Budget Aman"}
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

      {/* Expense History */}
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
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-ink-secondary">
                Belum ada pengeluaran tercatat di kategori ini.
              </p>
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white hover:bg-brand-primary-soft"
              >
                <Plus className="h-3.5 w-3.5 text-brand-accent-light" />
                <span>Catat Pengeluaran Pertama</span>
              </button>
            </div>
          ) : (
            filteredExpenses.map((exp) => (
              <div
                key={exp.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-tint text-brand-primary">
                    <Receipt className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-primary">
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
                    {exp.note && (
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {exp.note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-brand-primary tabular-nums">
                    -{formatIDR(exp.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(exp.id, exp.title)}
                    aria-label={`Hapus pengeluaran ${exp.title}`}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-semantic-danger/10 hover:text-semantic-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {budgetSummary.categories.length > 0 && (
          <div className="mt-6 border-t border-brand-primary/10 pt-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Ringkasan Pemakaian Per Kategori
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {budgetSummary.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-2xl bg-brand-tint/50 px-3.5 py-2.5 text-xs tabular-nums"
                >
                  <p className="truncate font-semibold text-brand-primary">
                    {cat.name}
                  </p>
                  <p className="mt-0.5 text-ink-secondary">
                    {formatCompactIDR(cat.spentAmount)} /{" "}
                    {formatCompactIDR(cat.allocatedAmount)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
