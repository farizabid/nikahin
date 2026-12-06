"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  PencilLine,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { useGuestWorkspace } from "@/lib/guest-store";
import { cn, formatCompactIDR, formatIDR, parseMoneyInput } from "@/lib/utils";

export default function BudgetPage() {
  const {
    snapshot,
    budgetSummary,
    savingsSummary,
    addBudgetCategory,
    updateBudgetCategory,
    deleteBudgetCategory,
    updateSavingGoal,
  } = useGuestWorkspace();

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAmountRaw, setNewAmountRaw] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAmountRaw, setEditAmountRaw] = useState("");
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  const expenseCountByCat = new Map<string, number>();
  for (const exp of snapshot.expenses) {
    expenseCountByCat.set(
      exp.categoryId,
      (expenseCountByCat.get(exp.categoryId) ?? 0) + 1,
    );
  }

  const startEdit = (catId: string, name: string, allocatedAmount: number) => {
    setEditingId(catId);
    setEditName(name);
    setEditAmountRaw(
      allocatedAmount > 0 ? allocatedAmount.toLocaleString("id-ID") : "",
    );
    setFeedback(null);
  };

  const handleSaveEdit = (catId: string) => {
    const amount = editAmountRaw.trim() ? parseMoneyInput(editAmountRaw) : 0;
    const res = updateBudgetCategory(catId, {
      name: editName.trim(),
      allocatedAmount: amount,
    });
    if (!res.ok) {
      setFeedback({
        tone: "error",
        text: res.error ?? "Gagal memperbarui target dana kategori.",
      });
      return;
    }
    setEditingId(null);
    setFeedback({
      tone: "ok",
      text: `Target dana kategori "${editName.trim()}" disimpan (${formatIDR(amount)}).`,
    });
  };

  const handleAddCategory = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amount = newAmountRaw.trim() ? parseMoneyInput(newAmountRaw) : 0;
    const res = addBudgetCategory({
      name: newName.trim(),
      allocatedAmount: amount,
    });
    if (!res.ok) {
      setFeedback({
        tone: "error",
        text: res.error ?? "Gagal menambah kategori budget.",
      });
      return;
    }
    setFeedback({
      tone: "ok",
      text: `Kategori "${newName.trim()}" ditambahkan dengan target ${formatIDR(amount)}.`,
    });
    setNewName("");
    setNewAmountRaw("");
    setShowAddCategory(false);
  };

  const handleDeleteCategory = (catId: string, name: string) => {
    const res = deleteBudgetCategory(catId);
    if (!res.ok) {
      setFeedback({
        tone: "error",
        text: res.error ?? "Kategori tidak dapat dihapus.",
      });
      return;
    }
    if (editingId === catId) setEditingId(null);
    setFeedback({
      tone: "ok",
      text: `Kategori "${name}" berhasil dihapus.`,
    });
  };

  const handleSyncSavingGoal = () => {
    if (budgetSummary.totalAllocated <= 0) {
      setFeedback({
        tone: "error",
        text: "Isi target dana minimal satu kategori terlebih dahulu.",
      });
      return;
    }
    const res = updateSavingGoal(budgetSummary.totalAllocated);
    if (!res.ok) {
      setFeedback({
        tone: "error",
        text: res.error ?? "Gagal menyamakan target tabungan.",
      });
      return;
    }
    setFeedback({
      tone: "ok",
      text: `Target tabungan disamakan dengan total budget (${formatIDR(budgetSummary.totalAllocated)}).`,
    });
  };

  const gapToBudget = budgetSummary.totalAllocated - savingsSummary.totalSaved;

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent-dark">
            Perencanaan Dana · Pagu Per Kategori Vendor
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-primary sm:text-5xl">
            Budget Pernikahan
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Atur target dana maksimal untuk tiap kategori vendor. Pencatatan
            transaksi realisasi ada di menu{" "}
            <Link
              href="/pengeluaran"
              className="font-semibold text-brand-primary underline decoration-brand-accent underline-offset-4 hover:text-brand-accent-dark"
            >
              Pengeluaran
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/pengeluaran"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-brand-primary/15 bg-white px-5 text-sm font-semibold text-brand-primary shadow-sm transition-colors hover:border-brand-accent hover:bg-brand-accent-tint"
          >
            <span>Lihat Pengeluaran</span>
            <ArrowRight className="h-4 w-4 text-brand-accent-dark" />
          </Link>
          <button
            type="button"
            onClick={() => setShowAddCategory((prev) => !prev)}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-semibold text-white shadow-spatial-soft transition-transform hover:-translate-y-0.5 hover:bg-brand-primary-soft"
          >
            <Plus className="h-4 w-4 text-brand-accent-light" />
            <span>Tambah Kategori</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={cn(
            "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium",
            feedback.tone === "error"
              ? "border-semantic-danger/30 bg-semantic-danger/10 text-semantic-danger"
              : "border-brand-border-accent bg-brand-accent-tint/90 text-brand-primary",
          )}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="shrink-0 text-xs font-semibold underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Add Category Form */}
      {showAddCategory && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleAddCategory}
          className="spatial-surface rounded-[28px] border border-brand-accent/35 p-6"
        >
          <h2 className="font-serif text-2xl font-semibold text-brand-primary">
            Tambah Kategori Vendor Baru
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-cat-name"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Nama Kategori Vendor
              </label>
              <input
                id="new-cat-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Mis. Cincin & Seserahan, WO, Hiburan"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="new-cat-amount"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Target Dana (Rp)
              </label>
              <input
                id="new-cat-amount"
                type="text"
                inputMode="numeric"
                value={newAmountRaw}
                onChange={(e) => {
                  const num = parseMoneyInput(e.target.value);
                  setNewAmountRaw(num > 0 ? num.toLocaleString("id-ID") : "");
                }}
                placeholder="Mis. 15.000.000"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddCategory(false)}
              className="min-h-[44px] rounded-full px-5 text-sm font-medium text-ink-secondary hover:bg-brand-tint"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-full bg-brand-primary px-6 text-sm font-semibold text-white hover:bg-brand-primary-soft"
            >
              Simpan Kategori
            </button>
          </div>
        </motion.form>
      )}

      {/* Top Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="spatial-surface rounded-[26px] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Total Target Budget ({snapshot.budgetCategories.length} Kategori)
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-brand-primary tabular-nums">
            {formatIDR(budgetSummary.totalAllocated)}
          </p>
          {budgetSummary.totalAllocated > 0 &&
            budgetSummary.totalAllocated !== savingsSummary.goalAmount && (
              <button
                type="button"
                onClick={handleSyncSavingGoal}
                className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-brand-accent-tint px-3.5 text-xs font-semibold text-brand-accent-dark transition-colors hover:bg-brand-accent/25"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Samakan Target Tabungan</span>
              </button>
            )}
        </div>

        <div className="spatial-surface rounded-[26px] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Tabungan Terkumpul
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-brand-accent-dark tabular-nums">
            {formatIDR(savingsSummary.totalSaved)}
          </p>
          <p className="mt-1.5 text-xs text-ink-secondary tabular-nums">
            Target Tabungan: {formatCompactIDR(savingsSummary.goalAmount)}
          </p>
        </div>

        <div className="spatial-surface rounded-[26px] p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            {gapToBudget > 0 ? "Kekurangan Dana vs Budget" : "Dana Siap vs Budget"}
          </p>
          <p
            className={cn(
              "mt-2 font-serif text-3xl font-semibold tabular-nums",
              gapToBudget > 0 ? "text-brand-primary" : "text-semantic-ok",
            )}
          >
            {formatIDR(Math.abs(gapToBudget))}
          </p>
          <p className="mt-1.5 text-xs text-ink-secondary tabular-nums">
            Realisasi keluar: {formatCompactIDR(budgetSummary.totalSpent)} (
            {budgetSummary.spentPercent}%)
          </p>
        </div>
      </section>

      {/* Per-Category Target Allocation Editor */}
      <section className="spatial-surface rounded-[30px] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-5 w-5 text-brand-accent-dark" />
            <div>
              <h2 className="font-serif text-2xl font-semibold text-brand-primary">
                Target Dana Per Kategori Vendor
              </h2>
              <p className="text-xs text-ink-secondary">
                Klik tombol ubah di setiap kategori untuk menentukan pagu
                maksimalnya.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {budgetSummary.categories.map((cat) => {
            const isEditing = editingId === cat.id;
            const sharePct =
              budgetSummary.totalAllocated > 0
                ? Math.round(
                    (cat.allocatedAmount / budgetSummary.totalAllocated) * 100,
                  )
                : 0;
            const spentPct = Math.min(100, cat.spentPercent);
            const expenseCount = expenseCountByCat.get(cat.id) ?? 0;
            const tone = cat.isOverbudget
              ? "bg-semantic-danger"
              : cat.spentPercent >= 80
                ? "bg-semantic-warn"
                : "bg-brand-primary";

            return (
              <div
                key={cat.id}
                className={cn(
                  "rounded-2xl border p-4 transition-colors",
                  isEditing
                    ? "border-brand-accent bg-white shadow-sm"
                    : "border-brand-primary/10 bg-brand-tint/45 hover:bg-brand-tint/75",
                )}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveEdit(cat.id);
                    }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`edit-name-${cat.id}`}
                          className="mb-1 block text-[11px] font-semibold text-brand-primary"
                        >
                          Nama Kategori
                        </label>
                        <input
                          id={`edit-name-${cat.id}`}
                          type="text"
                          required
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-white px-3 text-sm font-medium text-ink-primary focus:border-brand-accent focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`edit-amt-${cat.id}`}
                          className="mb-1 block text-[11px] font-semibold text-brand-primary"
                        >
                          Target Dana (Rp)
                        </label>
                        <input
                          id={`edit-amt-${cat.id}`}
                          type="text"
                          inputMode="numeric"
                          autoFocus
                          value={editAmountRaw}
                          onChange={(e) => {
                            const num = parseMoneyInput(e.target.value);
                            setEditAmountRaw(
                              num > 0 ? num.toLocaleString("id-ID") : "",
                            );
                          }}
                          placeholder="0"
                          className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-white px-3 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-xs font-semibold text-ink-secondary hover:bg-brand-tint"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Batal</span>
                      </button>
                      <button
                        type="submit"
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-white hover:bg-brand-primary-soft"
                      >
                        <Check className="h-3.5 w-3.5 text-brand-accent-light" />
                        <span>Simpan Target</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-brand-primary">
                          {cat.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                          Target:{" "}
                          <strong className="font-bold text-brand-primary">
                            {formatIDR(cat.allocatedAmount)}
                          </strong>{" "}
                          {budgetSummary.totalAllocated > 0 && (
                            <span className="text-ink-muted">
                              ({sharePct}% dari total)
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            startEdit(cat.id, cat.name, cat.allocatedAmount)
                          }
                          aria-label={`Atur target dana ${cat.name}`}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-brand-primary/15 bg-white px-3 text-xs font-semibold text-brand-primary transition-colors hover:border-brand-accent hover:bg-brand-accent-tint"
                        >
                          <PencilLine className="h-3.5 w-3.5 text-brand-accent-dark" />
                          <span>Atur</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat.id, cat.name)}
                          disabled={expenseCount > 0}
                          title={
                            expenseCount > 0
                              ? `Dipakai oleh ${expenseCount} pengeluaran`
                              : `Hapus kategori ${cat.name}`
                          }
                          aria-label={`Hapus kategori ${cat.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-semantic-danger/10 hover:text-semantic-danger disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-brand-primary/10">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          tone,
                        )}
                        style={{ width: `${spentPct}%` }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs text-ink-secondary tabular-nums">
                      <span>
                        Terpakai {formatCompactIDR(cat.spentAmount)} (
                        {cat.spentPercent}%)
                      </span>
                      <span
                        className={cn(
                          "font-semibold",
                          cat.isOverbudget
                            ? "text-semantic-danger"
                            : "text-semantic-ok",
                        )}
                      >
                        {cat.isOverbudget
                          ? `Lebih ${formatCompactIDR(Math.abs(cat.remainingAmount))}`
                          : `Sisa ${formatCompactIDR(cat.remainingAmount)}`}
                      </span>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
