"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PiggyBank, Wallet, X } from "lucide-react";
import type { PaymentType, SavingSource } from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import { cn, parseMoneyInput, todayIsoDate } from "@/lib/utils";

type QuickTab = "saving" | "expense";

export function QuickRecordModal({
  open,
  onClose,
  initialTab = "saving",
}: {
  open: boolean;
  onClose: () => void;
  initialTab?: QuickTab;
}) {
  const { snapshot, addSavingEntry, addExpense } = useGuestWorkspace();
  const [tab, setTab] = useState<QuickTab>(initialTab);
  const [amountRaw, setAmountRaw] = useState("5.000.000");
  const [source, setSource] = useState<SavingSource>("joint");
  const [categoryId, setCategoryId] = useState(
    () => snapshot.budgetCategories[0]?.id ?? "",
  );
  const [paymentType, setPaymentType] = useState<PaymentType>("dp");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [entryDate, setEntryDate] = useState(todayIsoDate());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (snapshot.budgetCategories.length === 0) {
      if (categoryId !== "") setCategoryId("");
      return;
    }
    const exists = snapshot.budgetCategories.some((cat) => cat.id === categoryId);
    if (!exists) {
      setCategoryId(snapshot.budgetCategories[0]?.id ?? "");
    }
  }, [snapshot.budgetCategories, categoryId]);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleAmountChange = (raw: string) => {
    const num = parseMoneyInput(raw);
    setAmountRaw(num > 0 ? num.toLocaleString("id-ID") : "");
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amount = parseMoneyInput(amountRaw);
    if (amount <= 0) {
      setError("Masukkan nominal lebih dari Rp 0.");
      return;
    }

    if (tab === "saving") {
      const res = addSavingEntry({
        amount,
        source,
        entryDate,
        note: note.trim() || "Setoran tabungan pernikahan",
      });
      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan setoran.");
        return;
      }
    } else {
      const resolvedCategoryId =
        categoryId || snapshot.budgetCategories[0]?.id || "";
      if (!resolvedCategoryId) {
        setError("Tambahkan pos budget terlebih dahulu sebelum mencatat pengeluaran.");
        return;
      }
      const cleanTitle = title.trim() || "Pembayaran vendor pernikahan";
      const res = addExpense({
        categoryId: resolvedCategoryId,
        title: cleanTitle,
        amount,
        paymentType,
        expenseDate: entryDate,
        note: note.trim(),
      });
      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan pengeluaran.");
        return;
      }
    }

    setError(null);
    setTitle("");
    setNote("");
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[#101B30]/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-record-title"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] border border-brand-border-accent bg-white p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-accent-dark">
                  Catat Cepat
                </p>
                <h2
                  id="quick-record-title"
                  className="font-serif text-2xl font-semibold text-brand-primary"
                >
                  Perbarui dana kalian
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup form catat cepat"
                className="flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-brand-tint hover:text-brand-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-brand-tint p-1">
              <button
                type="button"
                onClick={() => setTab("saving")}
                className={cn(
                  "flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-xs font-semibold transition-all sm:text-sm",
                  tab === "saving"
                    ? "bg-brand-primary text-white shadow-sm"
                    : "text-ink-secondary hover:text-brand-primary",
                )}
              >
                <PiggyBank className="h-4 w-4" />
                <span>Setor Tabungan</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("expense")}
                className={cn(
                  "flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-xs font-semibold transition-all sm:text-sm",
                  tab === "expense"
                    ? "bg-brand-primary text-white shadow-sm"
                    : "text-ink-secondary hover:text-brand-primary",
                )}
              >
                <Wallet className="h-4 w-4" />
                <span>Pengeluaran</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="quick-amount"
                  className="mb-1.5 block text-xs font-semibold text-brand-primary"
                >
                  Nominal (Rp)
                </label>
                <div className="flex min-h-[48px] items-center rounded-2xl border border-brand-primary/15 bg-canvas px-4 focus-within:border-brand-accent focus-within:bg-white">
                  <span className="mr-2 text-sm font-semibold text-ink-secondary">
                    Rp
                  </span>
                  <input
                    id="quick-amount"
                    type="text"
                    inputMode="numeric"
                    value={amountRaw}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    placeholder="5.000.000"
                    className="w-full bg-transparent text-base font-semibold text-brand-primary tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              {tab === "saving" ? (
                <div>
                  <label
                    htmlFor="quick-source"
                    className="mb-1.5 block text-xs font-semibold text-brand-primary"
                  >
                    Sumber Setoran
                  </label>
                  <select
                    id="quick-source"
                    value={source}
                    onChange={(e) => setSource(e.target.value as SavingSource)}
                    className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas px-3.5 text-sm font-medium text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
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
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="quick-expense-title"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Keperluan
                    </label>
                    <input
                      id="quick-expense-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Contoh: Termin 1 Katering"
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="quick-category"
                        className="mb-1.5 block text-xs font-semibold text-brand-primary"
                      >
                        Pos Budget
                      </label>
                      <select
                        id="quick-category"
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas px-3 text-sm font-medium text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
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
                        htmlFor="quick-payment-type"
                        className="mb-1.5 block text-xs font-semibold text-brand-primary"
                      >
                        Jenis Bayar
                      </label>
                      <select
                        id="quick-payment-type"
                        value={paymentType}
                        onChange={(e) =>
                          setPaymentType(e.target.value as PaymentType)
                        }
                        className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas px-3 text-sm font-medium text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                      >
                        <option value="dp">DP</option>
                        <option value="termin">Termin</option>
                        <option value="lunas">Lunas</option>
                        <option value="harian">Harian</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="quick-date"
                    className="mb-1.5 block text-xs font-semibold text-brand-primary"
                  >
                    Tanggal
                  </label>
                  <input
                    id="quick-date"
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="quick-note"
                    className="mb-1.5 block text-xs font-semibold text-brand-primary"
                  >
                    Catatan Singkat
                  </label>
                  <input
                    id="quick-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Opsional"
                    className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs font-medium text-semantic-danger">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="min-h-[48px] w-full rounded-full bg-brand-primary px-6 text-sm font-semibold text-white shadow-md transition-colors hover:bg-brand-primary-soft"
              >
                {tab === "saving" ? "Simpan Setoran Tabungan" : "Simpan Pengeluaran"}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
