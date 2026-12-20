"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  FileText,
  Loader2,
  Paperclip,
  PencilLine,
  Plus,
  Receipt,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Expense, PaymentType } from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import { parseReceiptWithAi } from "@/lib/api-client";
import {
  MAX_IMAGE_OR_PDF_BYTES,
  formatMediaSize,
  getLocalMediaUrl,
  saveLocalMediaFile,
  tryPresignedR2DownloadUrl,
  tryPresignedR2Upload,
} from "@/lib/media-store";
import { getCategoryMineralPalette } from "@/lib/budget-palette";
import { useSpotlight3D } from "@/components/features/shared/useSpotlight3D";
import { BudgetSectionTabs } from "@/components/features/shared/BudgetSectionTabs";
import {
  cn,
  createLocalId,
  formatCompactIDR,
  formatIDR,
  parseMoneyInput,
  todayIsoDate,
} from "@/lib/utils";

type StageFilter = "all" | PaymentType;
type DrawerMode = "add" | "edit" | "scan";
type ReceiptMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

const RECEIPT_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

const STAGE_OPTIONS: ReadonlyArray<{
  value: StageFilter;
  label: string;
}> = [
  { value: "all", label: "Semua" },
  { value: "dp", label: "DP" },
  { value: "termin", label: "Termin" },
  { value: "lunas", label: "Pelunasan" },
  { value: "harian", label: "Harian" },
];

const PAYMENT_TYPE_META: Record<
  PaymentType,
  { label: string; badgeClass: string }
> = {
  dp: {
    label: "DP",
    badgeClass: "bg-brand-primary/10 text-brand-primary",
  },
  termin: {
    label: "Termin",
    badgeClass: "bg-[#FEF3C7] text-[#92400E]",
  },
  lunas: {
    label: "Pelunasan",
    badgeClass: "bg-[#EAF6F5] text-[#0B6E64]",
  },
  harian: {
    label: "Harian",
    badgeClass: "bg-canvas text-ink-secondary",
  },
};

const EXT_TO_RECEIPT_MIME: Record<string, ReceiptMimeType> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

function formatShortDate(isoDate: string): string {
  const normalized = isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

function validateReceiptFile(
  file: File,
): { ok: true; mimeType: ReceiptMimeType } | { ok: false; error: string } {
  const name = file.name?.trim() ?? "";
  const dotIdx = name.lastIndexOf(".");
  const ext = dotIdx > 0 ? name.slice(dotIdx).toLowerCase() : "";

  const rawMime = (file.type || "").trim().toLowerCase();
  const resolved = (rawMime || EXT_TO_RECEIPT_MIME[ext] || "") as string;

  if (
    resolved !== "image/jpeg" &&
    resolved !== "image/png" &&
    resolved !== "image/webp" &&
    resolved !== "application/pdf"
  ) {
    return {
      ok: false,
      error: "Format nota belum didukung. Gunakan JPG, PNG, WebP, atau PDF.",
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: "File nota kosong dan tidak dapat diunggah." };
  }

  if (file.size > MAX_IMAGE_OR_PDF_BYTES) {
    return {
      ok: false,
      error: "Ukuran file nota melebihi batas maksimal 5 MB.",
    };
  }

  return { ok: true, mimeType: resolved };
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Gagal membaca file nota."));
    reader.readAsDataURL(file);
  });
}

function getReceiptKindLabel(
  mimeType: string | null | undefined,
  fileName: string | null | undefined,
): string {
  const lowerMime = (mimeType ?? "").toLowerCase();
  const lowerName = (fileName ?? "").toLowerCase();
  if (lowerMime.includes("pdf") || lowerName.endsWith(".pdf")) return "PDF";
  if (lowerMime.includes("png") || lowerName.endsWith(".png")) return "PNG";
  if (lowerMime.includes("webp") || lowerName.endsWith(".webp")) return "WEBP";
  return "JPG";
}

function isPdfReceipt(
  mimeType: string | null | undefined,
  fileName: string | null | undefined,
): boolean {
  return getReceiptKindLabel(mimeType, fileName) === "PDF";
}

function matchCategoryIdByName(
  categoryName: string,
  categories: ReadonlyArray<{ id: string; name: string }>,
): string {
  const target = categoryName.trim().toLowerCase();
  if (target) {
    const exact = categories.find((c) => c.name.trim().toLowerCase() === target);
    if (exact) return exact.id;
    const partial = categories.find(
      (c) =>
        c.name.toLowerCase().includes(target) ||
        target.includes(c.name.toLowerCase()),
    );
    if (partial) return partial.id;
  }
  return categories[0]?.id ?? "";
}

export default function PengeluaranPage() {
  const {
    snapshot,
    mode,
    weddingId,
    budgetSummary,
    savingsSummary,
    addExpense,
    updateExpense,
    deleteExpense,
  } = useGuestWorkspace();

  const spotlight = useSpotlight3D({
    maxTiltDeg: 5,
    focusScale: 1.03,
    dimScale: 0.968,
  });

  // Filters & search
  const [stageFilter, setStageFilter] = useState<StageFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);

  // CLICK-ONLY Spotlight state (hover never dims other cards!)
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Feedback banner
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  // Slide-over Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>("add");
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);

  // Drawer Form fields
  const [title, setTitle] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [categoryId, setCategoryId] = useState(
    snapshot.budgetCategories[0]?.id ?? "",
  );
  const [vendorId, setVendorId] = useState<string>("");
  const [paymentType, setPaymentType] = useState<PaymentType>("dp");
  const [expenseDate, setExpenseDate] = useState(todayIsoDate());
  const [note, setNote] = useState("");

  // Drawer Receipt + AI Scan state
  const [pendingFile, setPendingFile] = useState<{
    file: File;
    mimeType: ReceiptMimeType;
  } | null>(null);
  const [existingReceipt, setExistingReceipt] = useState<{
    receiptKey?: string | null;
    receiptLocalId?: string | null;
    receiptName?: string | null;
    receiptMimeType?: string | null;
  } | null>(null);
  const [isScanningAi, setIsScanningAi] = useState(false);
  const [aiNotice, setAiNotice] = useState<{
    tone: "ok" | "warn";
    text: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const scanFileInputRef = useRef<HTMLInputElement | null>(null);
  const manualFileInputRef = useRef<HTMLInputElement | null>(null);

  // Private Receipt Lightbox state
  const [lightboxExpense, setLightboxExpense] = useState<Expense | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxLoading, setLightboxLoading] = useState(false);
  const [lightboxError, setLightboxError] = useState<string | null>(null);

  // Lookup maps
  const categoryBreakdownMap = useMemo(() => {
    const map = new Map(budgetSummary.categories.map((c) => [c.id, c]));
    return map;
  }, [budgetSummary.categories]);

  const vendorNameById = useMemo(() => {
    return new Map(snapshot.vendors.map((v) => [v.id, v.name]));
  }, [snapshot.vendors]);

  const effectiveCategoryId = useMemo(() => {
    if (snapshot.budgetCategories.some((c) => c.id === categoryId)) {
      return categoryId;
    }
    return snapshot.budgetCategories[0]?.id ?? "";
  }, [categoryId, snapshot.budgetCategories]);

  // Clear spotlight helper
  const clearFocus = useCallback(() => {
    setFocusedId(null);
    setConfirmDeleteId(null);
    spotlight.setFocusedId(null);
  }, [spotlight]);

  const toggleFocus = useCallback(
    (id: string) => {
      if (focusedId === id) {
        clearFocus();
        return;
      }
      setFocusedId(id);
      setConfirmDeleteId(null);
      spotlight.setFocusedId(id);
    },
    [clearFocus, focusedId, spotlight],
  );

  // Keyboard Escape handler: closes lightbox -> drawer -> spotlight in priority order
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (lightboxExpense) {
        setLightboxExpense(null);
        return;
      }
      if (drawerOpen) {
        setDrawerOpen(false);
        return;
      }
      if (focusedId) {
        clearFocus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clearFocus, drawerOpen, focusedId, lightboxExpense]);

  // Resolve private receipt URL when lightbox opens
  useEffect(() => {
    if (!lightboxExpense) {
      setLightboxUrl(null);
      setLightboxError(null);
      setLightboxLoading(false);
      return;
    }

    let cancelled = false;
    let createdBlobUrl: string | null = null;

    const loadReceipt = async () => {
      setLightboxLoading(true);
      setLightboxError(null);
      setLightboxUrl(null);

      try {
        if (lightboxExpense.receiptLocalId) {
          const localUrl = await getLocalMediaUrl(lightboxExpense.receiptLocalId);
          if (localUrl) {
            if (cancelled) {
              URL.revokeObjectURL(localUrl);
              return;
            }
            createdBlobUrl = localUrl;
            setLightboxUrl(localUrl);
            setLightboxLoading(false);
            return;
          }
        }

        if (weddingId && lightboxExpense.receiptKey) {
          const signedUrl = await tryPresignedR2DownloadUrl(
            weddingId,
            lightboxExpense.receiptKey,
          );
          if (!cancelled && signedUrl) {
            setLightboxUrl(signedUrl);
            setLightboxLoading(false);
            return;
          }
        }

        if (!cancelled) {
          setLightboxError(
            "File bukti bayar tersimpan secara privat di perangkat asal atau cloud belum terhubung.",
          );
          setLightboxLoading(false);
        }
      } catch {
        if (!cancelled) {
          setLightboxError("Gagal memuat pratinjau bukti bayar privat.");
          setLightboxLoading(false);
        }
      }
    };

    void loadReceipt();

    return () => {
      cancelled = true;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [lightboxExpense, weddingId]);

  // Sorted & filtered expenses (newest date first)
  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...snapshot.expenses]
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate))
      .filter((exp) => {
        if (stageFilter !== "all" && exp.paymentType !== stageFilter) {
          return false;
        }
        if (categoryFilter !== "all" && exp.categoryId !== categoryFilter) {
          return false;
        }
        if (q) {
          const catName =
            categoryBreakdownMap.get(exp.categoryId)?.name.toLowerCase() ?? "";
          const vendorName = exp.vendorId
            ? (vendorNameById.get(exp.vendorId)?.toLowerCase() ?? "")
            : "";
          const matches =
            exp.title.toLowerCase().includes(q) ||
            exp.note.toLowerCase().includes(q) ||
            catName.includes(q) ||
            vendorName.includes(q);
          if (!matches) return false;
        }
        return true;
      });
  }, [
    categoryBreakdownMap,
    categoryFilter,
    searchQuery,
    snapshot.expenses,
    stageFilter,
    vendorNameById,
  ]);

  // Clear spotlight if focused expense gets filtered out or deleted
  useEffect(() => {
    if (focusedId && !filteredExpenses.some((e) => e.id === focusedId)) {
      clearFocus();
    }
  }, [clearFocus, filteredExpenses, focusedId]);

  const visibleSum = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses],
  );

  // Ambient Gallery Aura RGB (shifts on clicked spotlight card OR hovered category pill)
  const auraRgb = useMemo(() => {
    if (focusedId) {
      const hit = snapshot.expenses.find((e) => e.id === focusedId);
      if (hit) {
        const cat = categoryBreakdownMap.get(hit.categoryId);
        return getCategoryMineralPalette(cat?.name ?? "", hit.categoryId)
          .auraRgb;
      }
    }
    if (hoveredCatId) {
      const cat = categoryBreakdownMap.get(hoveredCatId);
      if (cat) return getCategoryMineralPalette(cat.name, cat.id).auraRgb;
    }
    return "var(--brand-primary-rgb)";
  }, [categoryBreakdownMap, focusedId, hoveredCatId, snapshot.expenses]);

  const overbudgetCategories = useMemo(
    () => budgetSummary.categories.filter((c) => c.isOverbudget),
    [budgetSummary.categories],
  );

  const remainingSavingsCash =
    savingsSummary.totalSaved - budgetSummary.totalSpent;

  // Open drawer helpers
  const resetDrawerFields = useCallback(() => {
    setTitle("");
    setAmountRaw("");
    setCategoryId(
      categoryFilter !== "all"
        ? categoryFilter
        : (snapshot.budgetCategories[0]?.id ?? ""),
    );
    setVendorId("");
    setPaymentType("dp");
    setExpenseDate(todayIsoDate());
    setNote("");
    setPendingFile(null);
    setExistingReceipt(null);
    setAiNotice(null);
    setFormError(null);
    setIsScanningAi(false);
    setEditingExpenseId(null);
  }, [categoryFilter, snapshot.budgetCategories]);

  const openAddDrawer = (initialMode: "add" | "scan") => {
    resetDrawerFields();
    setDrawerMode(initialMode);
    setDrawerOpen(true);
  };

  const openEditDrawer = (exp: Expense) => {
    setDrawerMode("edit");
    setEditingExpenseId(exp.id);
    setTitle(exp.title);
    setAmountRaw(exp.amount > 0 ? exp.amount.toLocaleString("id-ID") : "");
    setCategoryId(exp.categoryId);
    setVendorId(exp.vendorId ?? "");
    setPaymentType(exp.paymentType);
    setExpenseDate(exp.expenseDate.slice(0, 10));
    setNote(exp.note ?? "");
    setPendingFile(null);
    setExistingReceipt(
      exp.receiptLocalId || exp.receiptKey
        ? {
            receiptKey: exp.receiptKey,
            receiptLocalId: exp.receiptLocalId,
            receiptName: exp.receiptName,
            receiptMimeType: exp.receiptMimeType,
          }
        : null,
    );
    setAiNotice(null);
    setFormError(null);
    setIsScanningAi(false);
    setDrawerOpen(true);
  };

  // AI Receipt Scan handler — ONLY pre-fills form, NEVER auto-saves!
  const handleAiScanFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setFormError(null);
    setAiNotice(null);

    const check = validateReceiptFile(file);
    if (!check.ok) {
      setFormError(check.error);
      return;
    }

    // Automatically attach the scanned file as receipt proof
    setPendingFile({ file, mimeType: check.mimeType });
    setExistingReceipt(null);
    setIsScanningAi(true);

    try {
      const base64Data = await readFileAsBase64(file);
      const res = await parseReceiptWithAi({
        base64Data,
        mimeType: check.mimeType,
        categories: snapshot.budgetCategories.map((c) => c.name),
      });

      const parsed = res.data;
      if (parsed.title?.trim()) setTitle(parsed.title.trim());
      if (typeof parsed.amount === "number" && parsed.amount > 0) {
        setAmountRaw(Math.round(parsed.amount).toLocaleString("id-ID"));
      }
      if (parsed.expenseDate && /^\d{4}-\d{2}-\d{2}/.test(parsed.expenseDate)) {
        setExpenseDate(parsed.expenseDate.slice(0, 10));
      }
      if (parsed.categoryName) {
        const matchedId = matchCategoryIdByName(
          parsed.categoryName,
          snapshot.budgetCategories,
        );
        if (matchedId) setCategoryId(matchedId);
      }
      if (
        parsed.paymentType === "dp" ||
        parsed.paymentType === "termin" ||
        parsed.paymentType === "lunas" ||
        parsed.paymentType === "harian"
      ) {
        setPaymentType(parsed.paymentType);
      }
      if (parsed.note?.trim()) {
        setNote(parsed.note.trim());
      }

      setAiNotice({
        tone: "ok",
        text: "Nota berhasil dibaca AI & kolom terisi otomatis. Mohon periksa kembali nominal serta kategori lalu klik Simpan.",
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "AI belum dapat membaca detail nota ini.";
      setAiNotice({
        tone: "warn",
        text: `${msg} File tetap terlampir sebagai bukti bayar — silakan lengkapi kolom secara manual.`,
      });
    } finally {
      setIsScanningAi(false);
    }
  };

  // Manual file attach handler (without AI scan)
  const handleManualReceiptFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setFormError(null);
    const check = validateReceiptFile(file);
    if (!check.ok) {
      setFormError(check.error);
      return;
    }

    setPendingFile({ file, mimeType: check.mimeType });
    setExistingReceipt(null);
  };

  // Submit form (Add / Edit)
  const handleSubmitDrawer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = parseMoneyInput(amountRaw);
    if (parsedAmount <= 0) {
      setFormError("Nominal pengeluaran harus lebih besar dari Rp 0.");
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError("Judul pembayaran wajib diisi.");
      return;
    }
    if (!effectiveCategoryId) {
      setFormError("Pilih kategori budget terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      let receiptKey: string | null | undefined = existingReceipt
        ? (existingReceipt.receiptKey ?? null)
        : null;
      let receiptLocalId: string | null | undefined = existingReceipt
        ? (existingReceipt.receiptLocalId ?? null)
        : null;
      let receiptName: string | undefined =
        existingReceipt?.receiptName ?? undefined;
      let receiptMimeType: string | undefined =
        existingReceipt?.receiptMimeType ?? undefined;

      if (pendingFile) {
        const localId = createLocalId("rcpt");
        const savedLocal = await saveLocalMediaFile(localId, pendingFile.file);
        receiptLocalId = savedLocal ? localId : null;
        receiptName = pendingFile.file.name;
        receiptMimeType = pendingFile.mimeType;
        receiptKey = null;

        if (mode === "authenticated" && weddingId) {
          const uploaded = await tryPresignedR2Upload(
            weddingId,
            pendingFile.file,
            pendingFile.mimeType,
            "receipts",
          );
          if (uploaded?.storageKey) {
            receiptKey = uploaded.storageKey;
          }
        }
      }

      if (drawerMode === "edit" && editingExpenseId) {
        const res = updateExpense(editingExpenseId, {
          categoryId: effectiveCategoryId,
          vendorId: vendorId || null,
          title: cleanTitle,
          amount: parsedAmount,
          paymentType,
          expenseDate,
          note: note.trim(),
          receiptKey,
          receiptLocalId,
          receiptName,
          receiptMimeType,
        });
        if (!res.ok) {
          setFormError(res.error ?? "Gagal memperbarui pengeluaran.");
          return;
        }
        setFeedback({
          tone: "ok",
          text: `Transaksi "${cleanTitle}" berhasil diperbarui.`,
        });
      } else {
        const res = addExpense({
          categoryId: effectiveCategoryId,
          vendorId: vendorId || null,
          title: cleanTitle,
          amount: parsedAmount,
          paymentType,
          expenseDate,
          note: note.trim(),
          receiptKey,
          receiptLocalId,
          receiptName,
          receiptMimeType,
        });
        if (!res.ok) {
          setFormError(res.error ?? "Gagal mencatat pengeluaran.");
          return;
        }
        setFeedback({
          tone: "ok",
          text: `Pengeluaran "${cleanTitle}" (${formatIDR(parsedAmount)}) berhasil dicatat.`,
        });
      }

      setDrawerOpen(false);
      resetDrawerFields();
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete expense (inline 2-click confirmed)
  const handleConfirmDelete = (exp: Expense) => {
    const res = deleteExpense(exp.id);
    if (!res.ok) {
      setFeedback({
        tone: "error",
        text: res.error ?? "Gagal menghapus pengeluaran.",
      });
      return;
    }
    clearFocus();
    setFeedback({
      tone: "ok",
      text: `Transaksi "${exp.title}" dihapus.`,
    });
  };

  // Live budget impact preview inside Drawer
  const drawerImpact = useMemo(() => {
    const cat = categoryBreakdownMap.get(effectiveCategoryId);
    if (!cat) return null;
    const draftAmount = parseMoneyInput(amountRaw);
    const prevEditing =
      drawerMode === "edit" && editingExpenseId
        ? snapshot.expenses.find((e) => e.id === editingExpenseId)
        : null;
    const prevContribution =
      prevEditing && prevEditing.categoryId === effectiveCategoryId
        ? prevEditing.amount
        : 0;
    const projectedSpent = Math.max(
      0,
      cat.spentAmount - prevContribution + draftAmount,
    );
    const remainingAfter = cat.allocatedAmount - projectedSpent;
    const willOverbudget =
      cat.allocatedAmount > 0 && projectedSpent > cat.allocatedAmount;

    return {
      catName: cat.name,
      allocated: cat.allocatedAmount,
      remainingAfter,
      willOverbudget,
      overAmount: projectedSpent - cat.allocatedAmount,
    };
  }, [
    amountRaw,
    categoryBreakdownMap,
    drawerMode,
    editingExpenseId,
    effectiveCategoryId,
    snapshot.expenses,
  ]);

  const hasActiveFilters =
    stageFilter !== "all" ||
    categoryFilter !== "all" ||
    searchQuery.trim().length > 0;

  return (
    <div className="relative space-y-6 pb-10">
      {/* Ambient Gallery Aura — echoes spotlighted card or hovered category pill */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-[background] duration-700 ease-out"
        style={{
          background: `radial-gradient(54% 46% at 36% 40%, rgb(${auraRgb} / 0.12), transparent 72%), radial-gradient(42% 36% at 82% 16%, rgb(var(--brand-accent-rgb) / 0.1), transparent 70%)`,
        }}
      />

      {/* TOP EDITORIAL HEADER */}
      <BudgetSectionTabs />
      <section className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-brand-accent-dark">
              Galeri Realisasi &amp; Bukti Bayar
            </p>
            {overbudgetCategories.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#BE123C]">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                {overbudgetCategories.length} kategori overbudget
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <h1 className="font-serif text-4xl font-semibold tracking-tight text-brand-primary sm:text-5xl tabular-nums">
              {formatIDR(budgetSummary.totalSpent)}
            </h1>
            <span className="text-xs font-medium text-ink-secondary tabular-nums">
              · Sisa kas tabungan{" "}
              <strong
                className={
                  remainingSavingsCash < 0
                    ? "text-[#BE123C]"
                    : "text-[#0B6E64]"
                }
              >
                {formatCompactIDR(remainingSavingsCash)}
              </strong>{" "}
              dari {formatCompactIDR(savingsSummary.totalSaved)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary tabular-nums">
            <span>
              Total budget:{" "}
              <strong className="font-semibold text-ink-primary">
                {formatIDR(budgetSummary.totalAllocated)}
              </strong>
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <Link
              href="/budget"
              className="inline-flex items-center gap-1 font-semibold text-brand-primary underline decoration-brand-accent underline-offset-4 hover:text-brand-accent-dark"
            >
              <span>Atur Budget</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Top-Right Actions: ✦ Scan Nota AI & + Catat */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openAddDrawer("scan")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-brand-border-accent bg-brand-accent-tint px-4 text-xs font-semibold text-brand-accent-dark transition hover:bg-brand-accent-light/35"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Scan Nota AI</span>
          </button>

          <button
            type="button"
            onClick={() => openAddDrawer("add")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-spatial-soft transition hover:bg-brand-primary-soft"
          >
            <Plus
              className="h-4 w-4 text-brand-accent-light"
              aria-hidden="true"
            />
            <span>Catat</span>
          </button>
        </div>
      </section>

      {/* OVERBUDGET ALERT BANNER (ST-05 AC4) */}
      {overbudgetCategories.length > 0 && (
        <div
          role="status"
          className="relative z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BE123C]/20 bg-[#FFF1F2] px-4 py-3 text-xs text-[#9F1239]"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-[#BE123C]"
              aria-hidden="true"
            />
            <span>
              <strong>Overbudget terdeteksi:</strong>{" "}
              {overbudgetCategories
                .map(
                  (c) =>
                    `${c.name} (+${formatCompactIDR(c.spentAmount - c.allocatedAmount)})`,
                )
                .join(", ")}
              .
            </span>
          </div>
          <Link
            href="/budget"
            className="shrink-0 font-semibold text-[#BE123C] underline underline-offset-4"
          >
            Sesuaikan Budget →
          </Link>
        </div>
      )}

      {/* FEEDBACK TOAST */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role={feedback.tone === "error" ? "alert" : "status"}
            className={cn(
              "relative z-10 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold",
              feedback.tone === "error"
                ? "border-[#BE123C]/25 bg-[#FFF1F2] text-[#BE123C]"
                : "border-brand-border-accent bg-brand-accent-tint text-brand-primary",
            )}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Tutup notifikasi"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full hover:bg-black/5"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STAGE FILTER & SEARCH ROW */}
      <section className="relative z-10 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div
          role="group"
          aria-label="Filter tahap pembayaran"
          className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-brand-primary/10 bg-surface-card/95 p-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {STAGE_OPTIONS.map((opt) => {
            const active = stageFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStageFilter(opt.value)}
                className={cn(
                  "min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition",
                  active
                    ? "bg-brand-primary text-white shadow-sm"
                    : "text-ink-secondary hover:text-brand-primary",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <label htmlFor="expense-search" className="sr-only">
            Cari judul, catatan, kategori, atau vendor pengeluaran
          </label>
          <input
            id="expense-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul, catatan, vendor..."
            className="min-h-[44px] w-full rounded-full border border-brand-primary/10 bg-surface-card/95 pl-10 pr-10 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:border-brand-accent focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Hapus pencarian"
              className="absolute right-1.5 top-1/2 inline-flex min-h-[36px] min-w-[36px] -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:text-brand-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* CATEGORY PULSE STRIP (Horizontal Scrollable · Hover -> cross-highlight · Click -> filter) */}
      <section
        aria-label="Filter kategori budget"
        className="relative z-10 border-y border-brand-primary/10 py-3"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setCategoryFilter("all");
              setHoveredCatId(null);
            }}
            onMouseEnter={() => setHoveredCatId(null)}
            className={cn(
              "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition",
              categoryFilter === "all"
                ? "bg-brand-primary text-white shadow-sm"
                : "border border-brand-primary/10 bg-surface-card text-ink-secondary hover:text-brand-primary",
            )}
          >
            <span>Semua Kategori</span>
            <span className="opacity-75 tabular-nums">
              ({snapshot.expenses.length})
            </span>
          </button>

          {budgetSummary.categories.map((cat) => {
            const palette = getCategoryMineralPalette(cat.name, cat.id);
            const active = categoryFilter === cat.id;
            const overDiff = cat.spentAmount - cat.allocatedAmount;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(active ? "all" : cat.id);
                  setHoveredCatId(null);
                }}
                onMouseEnter={() => {
                  if (!focusedId) setHoveredCatId(cat.id);
                }}
                onMouseLeave={() => setHoveredCatId(null)}
                className={cn(
                  "inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition",
                  active
                    ? "bg-brand-primary text-white shadow-sm"
                    : cat.isOverbudget
                      ? "border border-[#BE123C]/25 bg-[#FFF1F2] text-[#BE123C]"
                      : "border border-brand-primary/10 bg-surface-card text-brand-primary hover:border-brand-accent",
                )}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: active
                      ? "var(--brand-accent-light)"
                      : palette.accent,
                  }}
                />
                <span>{cat.name}</span>
                <span className="tabular-nums opacity-80">
                  {cat.isOverbudget
                    ? `Overbudget (+${formatCompactIDR(overDiff)})`
                    : cat.spentAmount > 0
                      ? formatCompactIDR(cat.spentAmount)
                      : "Rp 0"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* MAIN GALLERY: EDITORIAL SPOTLIGHT RECEIPT GALLERY (NO OUTER BOX!) */}
      <section className="relative z-10 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <p className="text-xs font-medium text-ink-muted">
            Klik kartu transaksi untuk mengaktifkan Spotlight &amp; aksi cepat
          </p>
          <div className="flex items-center gap-3">
            {focusedId && (
              <button
                type="button"
                onClick={clearFocus}
                className="min-h-[36px] text-xs font-semibold text-brand-accent-dark underline underline-offset-4 hover:text-brand-primary"
              >
                Tutup Spotlight (Esc)
              </button>
            )}
            <span className="text-xs font-semibold text-brand-primary tabular-nums">
              {filteredExpenses.length} transaksi · {formatIDR(visibleSum)}
            </span>
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center rounded-[26px] border border-dashed border-brand-primary/15 bg-surface-card/85 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-accent-tint text-brand-accent-dark">
              <Receipt className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-serif text-2xl font-semibold text-brand-primary">
              {snapshot.expenses.length === 0
                ? "Belum ada pengeluaran tercatat"
                : "Tidak ada transaksi pada filter ini"}
            </h2>
            <p className="mt-1.5 max-w-md text-xs text-ink-secondary">
              {snapshot.expenses.length === 0
                ? "Mulai catat DP, termin, atau pelunasan vendor — atau scan foto nota secara otomatis dengan Gemini AI."
                : "Coba ubah filter tahap bayar, kategori, atau kata kunci pencarianmu."}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setStageFilter("all");
                    setCategoryFilter("all");
                    setSearchQuery("");
                  }}
                  className="min-h-[44px] rounded-full border border-brand-primary/15 bg-surface-card px-5 text-xs font-semibold text-brand-primary hover:bg-canvas"
                >
                  Reset Semua Filter
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => openAddDrawer("scan")}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-brand-border-accent bg-brand-accent-tint px-4 text-xs font-semibold text-brand-accent-dark"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Scan Nota AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddDrawer("add")}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white"
                  >
                    <Plus className="h-4 w-4 text-brand-accent-light" />
                    <span>Catat Pengeluaran Pertama</span>
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget && focusedId) {
                clearFocus();
              }
            }}
            className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
            style={{ perspective: "1400px" }}
          >
            {filteredExpenses.map((exp) => {
              const catInfo = categoryBreakdownMap.get(exp.categoryId);
              const catName = catInfo?.name ?? "Kategori";
              const palette = getCategoryMineralPalette(
                catName,
                exp.categoryId,
              );
              const vendorName = exp.vendorId
                ? vendorNameById.get(exp.vendorId)
                : null;
              const stageMeta = PAYMENT_TYPE_META[exp.paymentType];
              const hasReceipt = Boolean(exp.receiptLocalId || exp.receiptKey);
              const receiptKind = getReceiptKindLabel(
                exp.receiptMimeType,
                exp.receiptName,
              );
              const receiptLabel =
                exp.receiptName?.trim() ||
                (receiptKind === "PDF" ? "bukti-bayar.pdf" : "bukti-bayar.jpg");

              const isFocused = focusedId === exp.id;
              const hasFocus = focusedId !== null;
              const isCatDimmed =
                !hasFocus &&
                hoveredCatId !== null &&
                exp.categoryId !== hoveredCatId;
              const isDimmed = (hasFocus && !isFocused) || isCatDimmed;

              const overbudgetAmount =
                catInfo && catInfo.isOverbudget
                  ? catInfo.spentAmount - catInfo.allocatedAmount
                  : 0;

              const allowDimBlur = filteredExpenses.length <= 12;

              return (
                <article
                  key={exp.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFocus(exp.id);
                  }}
                  onMouseMove={(e) => {
                    // 3D Spotlight runs STRICTLY on the CLICKED spotlighted card!
                    if (!isFocused) return;
                    spotlight.handlePointerMove(
                      exp.id,
                      e.clientX,
                      e.clientY,
                      e.currentTarget,
                    );
                  }}
                  className={cn(
                    "relative transition-[opacity,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    isDimmed &&
                      (allowDimBlur
                        ? "opacity-[0.38] blur-[1.5px] saturate-[0.65]"
                        : "opacity-[0.38] saturate-[0.6]"),
                    isFocused && "z-30 opacity-100",
                  )}
                >
                  <div
                    ref={spotlight.registerSurface(exp.id)}
                    className={cn(
                      "relative flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-[24px] border bg-surface-card p-5",
                      isFocused && "will-change-transform",
                      "transition-[box-shadow,border-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      // Hover when NO spotlight active: gentle gold border + subtle lift only!
                      !hasFocus &&
                        "border-brand-primary/10 shadow-[0_14px_34px_-24px_rgba(16,27,48,0.22)] hover:-translate-y-0.5 hover:border-brand-accent/45 hover:shadow-[0_20px_42px_-24px_rgba(16,27,48,0.28)]",
                      hasFocus &&
                        !isFocused &&
                        "border-brand-primary/10 shadow-[0_14px_34px_-24px_rgba(16,27,48,0.18)]",
                      isFocused &&
                        "border-brand-accent/60 shadow-[0_32px_68px_-24px_rgba(16,27,48,0.32),0_10px_24px_-14px_rgba(200,159,82,0.26)]",
                    )}
                    style={{ transformStyle: "preserve-3d" }}
                  >
                    {/* Top Whisper Mineral Accent Line */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-1"
                      style={{ backgroundColor: palette.accent }}
                    />

                    {/* Warm Paper Spotlight Sheen (visible ONLY when clicked/spotlighted) */}
                    <div
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute inset-0 transition-opacity duration-500",
                        isFocused ? "opacity-100" : "opacity-0",
                      )}
                      style={{
                        background:
                          "radial-gradient(300px circle at var(--lx, 50%) var(--ly, 50%), rgba(234, 208, 147, 0.16) 0%, transparent 68%)",
                      }}
                    />

                    {/* Brushed Champagne Foil Specular Rim Catch (visible ONLY when clicked/spotlighted) */}
                    <div
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute inset-0 rounded-[24px] p-[1.5px] transition-opacity duration-500",
                        isFocused ? "opacity-100" : "opacity-0",
                      )}
                      style={{
                        background:
                          "radial-gradient(260px circle at var(--lx, 50%) var(--ly, 50%), rgba(200, 159, 82, 0.95) 0%, rgba(234, 208, 147, 0.42) 36%, transparent 70%)",
                        WebkitMask:
                          "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                        WebkitMaskComposite: "xor",
                        maskComposite: "exclude",
                      }}
                    />

                    {/* Card Content Layer */}
                    <div
                      className="relative z-10 flex h-full flex-col justify-between gap-5"
                      style={{ transform: "translateZ(14px)" }}
                    >
                      {/* Top Meta & Description */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-ink-muted tabular-nums">
                            {formatShortDate(exp.expenseDate)}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {overbudgetAmount > 0 && (
                              <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[10px] font-semibold text-[#BE123C] tabular-nums">
                                Overbudget (+
                                {formatCompactIDR(overbudgetAmount)})
                              </span>
                            )}
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                                stageMeta.badgeClass,
                              )}
                            >
                              {stageMeta.label}
                            </span>
                          </div>
                        </div>

                        <div>
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: palette.accent }}
                            />
                            <span className="truncate">{catName}</span>
                            {vendorName && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="opacity-40"
                                >
                                  ·
                                </span>
                                <span className="truncate">{vendorName}</span>
                              </>
                            )}
                          </p>
                          <h3 className="mt-1 text-base font-semibold leading-snug text-brand-primary">
                            {exp.title}
                          </h3>
                          {exp.note && (
                            <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">
                              {exp.note}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Bottom Nominal + Receipt Peek + Click-Revealed Actions */}
                      <div className="space-y-3 border-t border-brand-primary/10 pt-3">
                        <div className="flex items-end justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                              Nominal Keluar
                            </p>
                            <p className="mt-0.5 truncate font-serif text-2xl font-semibold leading-none text-brand-primary tabular-nums">
                              -{formatIDR(exp.amount)}
                            </p>
                          </div>

                          {hasReceipt ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxExpense(exp);
                              }}
                              title="Lihat bukti bayar privat"
                              className={cn(
                                "flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-brand-border-accent bg-brand-accent-tint px-2.5 py-1.5 text-left transition-all duration-300",
                                isFocused
                                  ? "translate-y-[-2px] rotate-0 scale-[1.03] shadow-md"
                                  : "rotate-[2.5deg] hover:rotate-0",
                              )}
                            >
                              <span className="rounded-md bg-surface-card px-1.5 py-0.5 text-[9px] font-bold text-brand-accent-dark">
                                {receiptKind}
                              </span>
                              <div className="max-w-[84px]">
                                <p className="truncate text-[10px] font-semibold text-brand-primary">
                                  {receiptLabel}
                                </p>
                                <p className="text-[9px] text-ink-muted">
                                  Bukti privat
                                </p>
                              </div>
                            </button>
                          ) : (
                            <span className="text-[11px] font-medium text-ink-muted">
                              Tanpa nota
                            </span>
                          )}
                        </div>

                        {/* Poetic Spotlight Action Bar (Revealed when clicked/focused) */}
                        <AnimatePresence initial={false}>
                          {isFocused && (
                            <motion.div
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 6 }}
                              transition={{ duration: 0.22 }}
                              onClick={(e) => e.stopPropagation()}
                              className="pt-1"
                            >
                              {confirmDeleteId === exp.id ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BE123C]/25 bg-[#FFF1F2] px-3 py-2">
                                  <span className="text-[11px] font-semibold text-[#BE123C]">
                                    Hapus transaksi ini?
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[36px] rounded-full border border-[#BE123C]/20 bg-white px-3 text-[11px] font-semibold text-ink-primary"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleConfirmDelete(exp)}
                                      className="min-h-[36px] rounded-full bg-[#BE123C] px-3 text-[11px] font-semibold text-white"
                                    >
                                      Ya, Hapus
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditDrawer(exp)}
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-canvas px-3.5 text-xs font-semibold text-brand-primary transition hover:bg-brand-tint"
                                    >
                                      <PencilLine
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(exp.id)}
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-[#BE123C] transition hover:bg-[#FFF1F2]"
                                    >
                                      <Trash2
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Hapus</span>
                                    </button>
                                  </div>

                                  {hasReceipt && (
                                    <button
                                      type="button"
                                      onClick={() => setLightboxExpense(exp)}
                                      className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-brand-accent-dark underline underline-offset-4 hover:text-brand-primary"
                                    >
                                      <span>Buka Bukti →</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SLIDE-OVER STUDIO DRAWER (+ Catat / Edit / ✦ Scan Nota AI) */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-[70] flex justify-end bg-brand-primary/35 backdrop-blur-[2px]"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="expense-drawer-title"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-md flex-col bg-surface-card p-6 shadow-2xl"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-brand-primary/10 pb-4">
                <div>
                  <p className="text-xs font-semibold text-brand-accent-dark">
                    {drawerMode === "scan"
                      ? "✦ Gemini Multimodal"
                      : drawerMode === "edit"
                        ? "Perbarui Transaksi"
                        : "Realisasi Baru"}
                  </p>
                  <h2
                    id="expense-drawer-title"
                    className="font-serif text-2xl font-semibold text-brand-primary"
                  >
                    {drawerMode === "scan"
                      ? "Scan Nota Otomatis"
                      : drawerMode === "edit"
                        ? "Edit Pengeluaran"
                        : "Catat Pengeluaran"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Tutup panel form pengeluaran"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink-secondary hover:bg-canvas hover:text-brand-primary"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Drawer Form Body */}
              <form
                id="expense-drawer-form"
                onSubmit={handleSubmitDrawer}
                className="mt-5 flex-1 space-y-5 overflow-y-auto pr-1"
              >
                {/* ✦ AI Receipt Scan Dropzone */}
                <div className="rounded-2xl border border-dashed border-brand-accent bg-brand-accent-tint/75 p-4">
                  <input
                    ref={scanFileInputRef}
                    type="file"
                    accept={RECEIPT_ACCEPT}
                    onChange={handleAiScanFile}
                    className="hidden"
                  />
                  <div className="flex flex-col items-center text-center">
                    <button
                      type="button"
                      disabled={isScanningAi}
                      onClick={() => scanFileInputRef.current?.click()}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-brand-primary px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-primary-soft disabled:opacity-60"
                    >
                      {isScanningAi ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin text-brand-accent-light"
                            aria-hidden="true"
                          />
                          <span>Menganalisis nota dengan AI...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles
                            className="h-4 w-4 text-brand-accent-light"
                            aria-hidden="true"
                          />
                          <span>✦ Scan Foto / PDF Nota dengan AI</span>
                        </>
                      )}
                    </button>
                    <p className="mt-2 text-[11px] text-ink-secondary">
                      JPG, PNG, WebP, atau PDF (maks 5 MB) · otomatis mengisi
                      kolom untuk kamu tinjau &amp; lampirkan bukti bayar.
                    </p>
                  </div>
                </div>

                {/* AI Scan Status Notice */}
                {aiNotice && (
                  <div
                    role="status"
                    className={cn(
                      "rounded-2xl border px-3.5 py-2.5 text-xs font-medium",
                      aiNotice.tone === "ok"
                        ? "border-[#0B6E64]/25 bg-[#EAF6F5] text-[#0B6E64]"
                        : "border-[#D97706]/30 bg-[#FEF3C7] text-[#92400E]",
                    )}
                  >
                    {aiNotice.text}
                  </div>
                )}

                {formError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-[#BE123C]/25 bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-semibold text-[#BE123C]"
                  >
                    {formError}
                  </div>
                )}

                {/* Nominal (Rp) */}
                <div>
                  <label
                    htmlFor="drawer-amount"
                    className="text-xs font-semibold text-ink-secondary"
                  >
                    Nominal (Rp)
                  </label>
                  <div className="mt-1 flex items-baseline gap-2 border-b border-brand-primary/15 pb-2 focus-within:border-brand-accent">
                    <span className="font-serif text-xl text-ink-muted">Rp</span>
                    <input
                      id="drawer-amount"
                      type="text"
                      inputMode="numeric"
                      required
                      value={amountRaw}
                      onChange={(e) => {
                        const num = parseMoneyInput(e.target.value);
                        setAmountRaw(
                          num > 0 ? num.toLocaleString("id-ID") : "",
                        );
                      }}
                      placeholder="5.000.000"
                      className="w-full bg-transparent font-serif text-3xl font-semibold text-brand-primary tabular-nums focus:outline-none"
                    />
                  </div>
                  {drawerImpact && (
                    <p
                      className={cn(
                        "mt-1.5 text-[11px] font-medium tabular-nums",
                        drawerImpact.willOverbudget
                          ? "text-[#BE123C]"
                          : "text-[#0B6E64]",
                      )}
                    >
                      {drawerImpact.allocated <= 0
                        ? `Budget "${drawerImpact.catName}" belum diatur (Rp 0).`
                        : drawerImpact.willOverbudget
                          ? `Akan melebihi budget "${drawerImpact.catName}" sebesar +${formatIDR(drawerImpact.overAmount)} (Overbudget)`
                          : `Sisa budget "${drawerImpact.catName}" setelah transaksi ini: ${formatIDR(drawerImpact.remainingAfter)} (Aman)`}
                    </p>
                  )}
                </div>

                {/* Judul Pembayaran */}
                <div>
                  <label
                    htmlFor="drawer-title"
                    className="text-xs font-semibold text-ink-secondary"
                  >
                    Judul Pembayaran
                  </label>
                  <input
                    id="drawer-title"
                    type="text"
                    required
                    maxLength={160}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Mis. DP Gedung atau Termin 1 Katering"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-surface-card px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                  />
                </div>

                {/* Kategori + Tahap Bayar */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="drawer-category"
                      className="text-xs font-semibold text-ink-secondary"
                    >
                      Kategori Budget
                    </label>
                    <select
                      id="drawer-category"
                      value={effectiveCategoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-surface-card px-3 text-xs font-semibold text-brand-primary focus:border-brand-accent focus:outline-none"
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
                      htmlFor="drawer-stage"
                      className="text-xs font-semibold text-ink-secondary"
                    >
                      Tahap Pembayaran
                    </label>
                    <select
                      id="drawer-stage"
                      value={paymentType}
                      onChange={(e) =>
                        setPaymentType(e.target.value as PaymentType)
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-surface-card px-3 text-xs font-semibold text-brand-primary focus:border-brand-accent focus:outline-none"
                    >
                      <option value="dp">DP / Uang Muka</option>
                      <option value="termin">Termin</option>
                      <option value="lunas">Pelunasan</option>
                      <option value="harian">Harian</option>
                    </select>
                  </div>
                </div>

                {/* Tanggal + Vendor Opsional */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="drawer-date"
                      className="text-xs font-semibold text-ink-secondary"
                    >
                      Tanggal Transaksi
                    </label>
                    <input
                      id="drawer-date"
                      type="date"
                      required
                      value={expenseDate}
                      onChange={(e) => setExpenseDate(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-surface-card px-3 text-xs font-medium text-brand-primary focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="drawer-vendor"
                      className="text-xs font-semibold text-ink-secondary"
                    >
                      Vendor (Opsional)
                    </label>
                    <select
                      id="drawer-vendor"
                      value={vendorId}
                      onChange={(e) => setVendorId(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-surface-card px-3 text-xs font-medium text-brand-primary focus:border-brand-accent focus:outline-none"
                    >
                      <option value="">— Tanpa vendor —</option>
                      {snapshot.vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.category})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Catatan */}
                <div>
                  <label
                    htmlFor="drawer-note"
                    className="text-xs font-semibold text-ink-secondary"
                  >
                    Catatan (Opsional)
                  </label>
                  <textarea
                    id="drawer-note"
                    rows={2}
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Mis. Sudah termasuk ruang akad & parkir VIP"
                    className="mt-1.5 w-full rounded-xl border border-brand-primary/15 bg-surface-card px-3.5 py-2.5 text-xs text-ink-primary focus:border-brand-accent focus:outline-none"
                  />
                </div>

                {/* Lampiran Bukti Bayar (Manual Upload / Preview Attached) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Lampiran Bukti Bayar (Privat)
                    </span>
                    <input
                      ref={manualFileInputRef}
                      type="file"
                      accept={RECEIPT_ACCEPT}
                      onChange={handleManualReceiptFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => manualFileInputRef.current?.click()}
                      className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-brand-accent-dark hover:text-brand-primary"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {pendingFile || existingReceipt
                          ? "Ganti File"
                          : "Pilih File"}
                      </span>
                    </button>
                  </div>

                  {pendingFile ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-border-accent bg-brand-accent-tint/70 px-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <Paperclip
                          className="h-4 w-4 shrink-0 text-brand-accent-dark"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-brand-primary">
                            {pendingFile.file.name}
                          </p>
                          <p className="text-[10px] text-ink-muted tabular-nums">
                            {getReceiptKindLabel(
                              pendingFile.mimeType,
                              pendingFile.file.name,
                            )}{" "}
                            · {formatMediaSize(pendingFile.file.size)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingFile(null)}
                        aria-label="Hapus lampiran baru"
                        className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-black/5"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : existingReceipt ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-primary/10 bg-canvas px-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText
                          className="h-4 w-4 shrink-0 text-brand-primary"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-brand-primary">
                            {existingReceipt.receiptName || "Bukti tersimpan"}
                          </p>
                          <p className="text-[10px] text-ink-muted">
                            {getReceiptKindLabel(
                              existingReceipt.receiptMimeType,
                              existingReceipt.receiptName,
                            )}{" "}
                            · Tersimpan privat
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExistingReceipt(null)}
                        aria-label="Hapus lampiran bukti bayar"
                        className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-black/5"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-ink-muted">
                      Opsional · unggah struk transfer JPG, PNG, WebP, atau PDF
                      (maks 5 MB).
                    </p>
                  )}
                </div>
              </form>

              {/* Drawer Footer Actions */}
              <div className="mt-4 flex items-center justify-end gap-2 border-t border-brand-primary/10 pt-4">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-[44px] rounded-full px-5 text-xs font-semibold text-ink-secondary hover:text-brand-primary"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  form="expense-drawer-form"
                  disabled={isSubmitting || isScanningAi}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-brand-primary px-6 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-primary-soft disabled:opacity-60"
                >
                  {isSubmitting && (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {drawerMode === "edit" ? "Simpan Perubahan" : "Simpan"}
                  </span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PRIVATE RECEIPT LIGHTBOX MODAL */}
      <AnimatePresence>
        {lightboxExpense && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxExpense(null)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-brand-primary/60 p-4 backdrop-blur-[3px] sm:p-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="lightbox-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl space-y-4 rounded-[26px] border border-brand-primary/10 bg-surface-card p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-brand-accent-dark">
                    {lightboxExpense.receiptName || "Bukti Bayar Privat"} ·{" "}
                    {formatShortDate(lightboxExpense.expenseDate)}
                  </p>
                  <h3
                    id="lightbox-title"
                    className="mt-0.5 truncate font-serif text-2xl font-semibold text-brand-primary"
                  >
                    {lightboxExpense.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxExpense(null)}
                  aria-label="Tutup pratinjau bukti bayar"
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-canvas hover:text-brand-primary"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-brand-primary/10 bg-canvas">
                {lightboxLoading ? (
                  <div className="flex h-72 flex-col items-center justify-center gap-2 text-xs text-ink-secondary">
                    <Loader2
                      className="h-6 w-6 animate-spin text-brand-accent-dark"
                      aria-hidden="true"
                    />
                    <span>Memuat bukti bayar privat...</span>
                  </div>
                ) : lightboxUrl ? (
                  isPdfReceipt(
                    lightboxExpense.receiptMimeType,
                    lightboxExpense.receiptName,
                  ) ? (
                    <div className="space-y-3 p-3">
                      <iframe
                        src={lightboxUrl}
                        title={
                          lightboxExpense.receiptName ||
                          "Pratinjau PDF bukti bayar"
                        }
                        className="h-[58vh] w-full rounded-xl bg-white"
                      />
                      <div className="flex justify-end">
                        <a
                          href={lightboxUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-white hover:bg-brand-primary-soft"
                        >
                          <span>Buka PDF di Tab Baru</span>
                          <ExternalLink
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={lightboxUrl}
                        alt={`Bukti bayar ${lightboxExpense.title}`}
                        className="max-h-[62vh] w-auto rounded-xl object-contain"
                      />
                    </div>
                  )
                ) : (
                  <div className="flex h-60 flex-col items-center justify-center p-6 text-center">
                    <span className="rounded-full bg-brand-accent-tint px-3 py-1 text-[11px] font-semibold text-brand-accent-dark">
                      Akses Privat · Penyimpanan Terenkripsi
                    </span>
                    <p className="mt-3 max-w-sm text-xs text-ink-secondary">
                      {lightboxError ||
                        "Hanya dapat dibuka oleh kamu & pasangan dalam workspace pernikahan ini."}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary tabular-nums">
                <span>
                  Nominal:{" "}
                  <strong className="font-semibold text-brand-primary">
                    {formatIDR(lightboxExpense.amount)}
                  </strong>
                </span>
                {lightboxUrl &&
                  !isPdfReceipt(
                    lightboxExpense.receiptMimeType,
                    lightboxExpense.receiptName,
                  ) && (
                    <a
                      href={lightboxUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1 font-semibold text-brand-accent-dark underline underline-offset-4 hover:text-brand-primary"
                    >
                      <span>Buka ukuran penuh</span>
                      <ExternalLink
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    </a>
                  )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
