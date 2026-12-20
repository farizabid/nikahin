"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  PencilLine,
  PiggyBank,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useGuestWorkspace } from "@/lib/guest-store";
import { BudgetSectionTabs } from "@/components/features/shared/BudgetSectionTabs";
import {
  BUDGET_RECIPES,
  buildRecipeAllocations,
  getCategoryMineralPalette,
  scaleAllocationsByGuests,
  type BudgetRecipeDefinition,
} from "@/lib/budget-palette";
import {
  cn,
  formatCompactIDR,
  formatIDR,
  parseMoneyInput,
} from "@/lib/utils";

type StatusFilter = "all" | "safe" | "warning" | "over";
type DrawerMode = "add" | "edit";

const STATUS_FILTERS: ReadonlyArray<{
  value: StatusFilter;
  label: string;
}> = [
  { value: "all", label: "Semua" },
  { value: "safe", label: "Aman" },
  { value: "warning", label: "Mendekati Limit" },
  { value: "over", label: "Overbudget" },
];

const QUICK_STEPS: ReadonlyArray<{ label: string; delta: number }> = [
  { label: "-5 jt", delta: -5_000_000 },
  { label: "-1 jt", delta: -1_000_000 },
  { label: "+1 jt", delta: 1_000_000 },
  { label: "+5 jt", delta: 5_000_000 },
];

const PRESET_AMOUNTS: ReadonlyArray<{ label: string; value: number }> = [
  { label: "5 jt", value: 5_000_000 },
  { label: "15 jt", value: 15_000_000 },
  { label: "30 jt", value: 30_000_000 },
  { label: "50 jt", value: 50_000_000 },
];

const GUEST_MIN = 100;
const GUEST_MAX = 600;
const GUEST_STEP = 25;

function clampGuests(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 300;
  return Math.max(GUEST_MIN, Math.min(GUEST_MAX, Math.round(raw)));
}

function getSliderMax(allocated: number): number {
  return Math.max(100_000_000, Math.ceil((allocated * 1.6) / 10_000_000) * 10_000_000);
}

export default function BudgetPage() {
  const {
    snapshot,
    budgetSummary,
    savingsSummary,
    addBudgetCategory,
    updateBudgetCategory,
    deleteBudgetCategory,
    updateSavingGoal,
    updateConcept,
  } = useGuestWorkspace();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  // Collapsible Quick Estimator (3 Recipes + Guest Slider)
  const isAllZero = budgetSummary.totalAllocated === 0;
  const [estimatorOpen, setEstimatorOpen] = useState(false);
  const [draftAllocations, setDraftAllocations] = useState<
    Record<string, number> | null
  >(null);
  const [activeRecipeId, setActiveRecipeId] = useState<
    BudgetRecipeDefinition["id"] | null
  >(null);
  const [baseGuests, setBaseGuests] = useState<number>(() =>
    clampGuests(
      snapshot.concept.guestEstimate || snapshot.profile.guestEstimate || 300,
    ),
  );
  const [simGuests, setSimGuests] = useState<number>(() =>
    clampGuests(
      snapshot.concept.guestEstimate || snapshot.profile.guestEstimate || 300,
    ),
  );
  const [simBaselineMap, setSimBaselineMap] = useState<Record<
    string,
    number
  > | null>(null);

  // Slide-Over Studio Drawer (Add / Edit Category)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>("add");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formAmountRaw, setFormAmountRaw] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [drawerConfirmDelete, setDrawerConfirmDelete] = useState(false);

  const showEstimator = estimatorOpen || isAllZero || draftAllocations !== null;
  const isSimulating = draftAllocations !== null;

  // Sync guest count from store when idle
  useEffect(() => {
    if (isSimulating) return;
    const stored =
      snapshot.concept.guestEstimate || snapshot.profile.guestEstimate || 0;
    if (stored > 0) {
      const clamped = clampGuests(stored);
      setBaseGuests(clamped);
      setSimGuests(clamped);
    }
  }, [
    isSimulating,
    snapshot.concept.guestEstimate,
    snapshot.profile.guestEstimate,
  ]);

  // Support incoming ?syncPax=<N> from /undangan to open live budget simulation immediately
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const rawPax = params.get("syncPax");
    if (!rawPax) return;
    const parsedPax = Number.parseInt(rawPax, 10);
    if (!Number.isFinite(parsedPax) || parsedPax <= 0) return;

    const clamped = clampGuests(parsedPax);
    setEstimatorOpen(true);
    setSimGuests(clamped);

    const hasExisting = snapshot.budgetCategories.some(
      (c) => c.allocatedAmount > 0,
    );
    let baseline: Record<string, number>;
    let originGuests: number;
    if (hasExisting) {
      baseline = Object.fromEntries(
        snapshot.budgetCategories.map((c) => [c.id, c.allocatedAmount]),
      );
      originGuests = clampGuests(
        snapshot.concept.guestEstimate || snapshot.profile.guestEstimate || 300,
      );
    } else {
      const defaultRecipe = BUDGET_RECIPES[1]!;
      const seeded = buildRecipeAllocations(
        snapshot.budgetCategories,
        defaultRecipe.id,
      );
      baseline = seeded.allocations;
      originGuests = seeded.guests;
      setBaseGuests(originGuests);
      setActiveRecipeId(defaultRecipe.id);
    }

    setSimBaselineMap(baseline);
    setDraftAllocations(
      scaleAllocationsByGuests(
        snapshot.budgetCategories,
        baseline,
        originGuests,
        clamped,
      ),
    );
    window.history.replaceState({}, "", "/budget");
    // Run once on mount when arriving from /undangan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-dismiss feedback toast
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  // Keyboard Escape handler
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (drawerOpen) {
        setDrawerOpen(false);
        setDrawerConfirmDelete(false);
        return;
      }
      if (expandedId) {
        setExpandedId(null);
        setConfirmDeleteId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, expandedId]);

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of budgetSummary.categories) {
      map.set(c.id, c.spentAmount);
    }
    return map;
  }, [budgetSummary.categories]);

  const expenseCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of snapshot.expenses) {
      map.set(exp.categoryId, (map.get(exp.categoryId) ?? 0) + 1);
    }
    return map;
  }, [snapshot.expenses]);

  // Display categories reflecting draft preview when simulating
  const displayCategories = useMemo(() => {
    const raw = snapshot.budgetCategories.map((cat) => {
      const allocated =
        draftAllocations && draftAllocations[cat.id] !== undefined
          ? draftAllocations[cat.id]!
          : cat.allocatedAmount;
      const spent = spentByCategory.get(cat.id) ?? 0;
      const remaining = allocated - spent;
      const usagePercent =
        allocated > 0
          ? Math.round((spent / allocated) * 100)
          : spent > 0
            ? 100
            : 0;
      const isOverbudget = spent > allocated;
      const status: "safe" | "warning" | "over" = isOverbudget
        ? "over"
        : usagePercent >= 80 && allocated > 0
          ? "warning"
          : "safe";

      return {
        id: cat.id,
        name: cat.name,
        allocated,
        spent,
        remaining,
        usagePercent,
        isOverbudget,
        status,
        expenseCount: expenseCountByCategory.get(cat.id) ?? 0,
        palette: getCategoryMineralPalette(cat.name, cat.id),
      };
    });

    const total = raw.reduce((sum, item) => sum + item.allocated, 0);
    return raw.map((item) => ({
      ...item,
      sharePercent: total > 0 ? Math.round((item.allocated / total) * 100) : 0,
    }));
  }, [
    draftAllocations,
    expenseCountByCategory,
    snapshot.budgetCategories,
    spentByCategory,
  ]);

  const displayTotalAllocated = useMemo(
    () => displayCategories.reduce((sum, item) => sum + item.allocated, 0),
    [displayCategories],
  );
  const displayRemaining = displayTotalAllocated - budgetSummary.totalSpent;
  const displayUsagePct =
    displayTotalAllocated > 0
      ? Math.round((budgetSummary.totalSpent / displayTotalAllocated) * 100)
      : 0;

  const overbudgetCategories = useMemo(
    () => displayCategories.filter((c) => c.status === "over"),
    [displayCategories],
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return displayCategories.filter((cat) => {
      if (statusFilter !== "all" && cat.status !== statusFilter) return false;
      if (q && !cat.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [displayCategories, searchQuery, statusFilter]);

  const activeAuraRgb = useMemo(() => {
    const activeCat = expandedId
      ? displayCategories.find((c) => c.id === expandedId)
      : null;
    return activeCat?.palette.auraRgb ?? "var(--brand-accent-rgb)";
  }, [displayCategories, expandedId]);

  // Handlers: Quick Estimator (3 Recipes + Guest Slider)
  const handleSelectRecipe = useCallback(
    (recipeId: BudgetRecipeDefinition["id"]) => {
      const result = buildRecipeAllocations(
        snapshot.budgetCategories,
        recipeId,
      );
      setActiveRecipeId(recipeId);
      setBaseGuests(result.guests);
      setSimGuests(result.guests);
      setSimBaselineMap(result.allocations);
      setDraftAllocations(result.allocations);
      setEstimatorOpen(true);
    },
    [snapshot.budgetCategories],
  );

  const handleGuestSliderChange = useCallback(
    (nextGuests: number) => {
      const clamped = clampGuests(nextGuests);
      setSimGuests(clamped);

      let baseline = simBaselineMap;
      let originGuests = baseGuests;

      if (!baseline) {
        const hasExisting = snapshot.budgetCategories.some(
          (c) => c.allocatedAmount > 0,
        );
        if (hasExisting) {
          baseline = Object.fromEntries(
            snapshot.budgetCategories.map((c) => [c.id, c.allocatedAmount]),
          );
          originGuests = baseGuests;
        } else {
          const defaultRecipe = BUDGET_RECIPES[1]!;
          const seeded = buildRecipeAllocations(
            snapshot.budgetCategories,
            defaultRecipe.id,
          );
          baseline = seeded.allocations;
          originGuests = seeded.guests;
          setBaseGuests(originGuests);
          setActiveRecipeId(defaultRecipe.id);
        }
        setSimBaselineMap(baseline);
      }

      const scaled = scaleAllocationsByGuests(
        snapshot.budgetCategories,
        baseline,
        originGuests,
        clamped,
      );
      setDraftAllocations(scaled);
    },
    [baseGuests, simBaselineMap, snapshot.budgetCategories],
  );

  const handleApplySimulation = useCallback(() => {
    if (!draftAllocations) return;
    let updatedCount = 0;
    for (const cat of snapshot.budgetCategories) {
      const nextVal = draftAllocations[cat.id];
      if (nextVal !== undefined && nextVal !== cat.allocatedAmount) {
        const res = updateBudgetCategory(cat.id, { allocatedAmount: nextVal });
        if (res.ok) updatedCount += 1;
      }
    }
    updateConcept({ guestEstimate: simGuests });
    setBaseGuests(simGuests);
    setDraftAllocations(null);
    setSimBaselineMap(null);
    setActiveRecipeId(null);
    setEstimatorOpen(false);
    setFeedback({
      tone: "ok",
      text:
        updatedCount > 0
          ? `Budget ${updatedCount} kategori & estimasi ${simGuests} tamu berhasil diterapkan.`
          : `Estimasi ${simGuests} tamu berhasil diperbarui.`,
    });
  }, [
    draftAllocations,
    simGuests,
    snapshot.budgetCategories,
    updateBudgetCategory,
    updateConcept,
  ]);

  const handleCancelSimulation = useCallback(() => {
    setDraftAllocations(null);
    setSimBaselineMap(null);
    setActiveRecipeId(null);
    setSimGuests(baseGuests);
  }, [baseGuests]);

  // Handlers: Quick Step (+/-) directly on expanded card
  const handleQuickAdjust = useCallback(
    (catId: string, currentAllocated: number, delta: number) => {
      const nextVal = Math.max(0, currentAllocated + delta);
      if (draftAllocations) {
        setDraftAllocations((prev) =>
          prev ? { ...prev, [catId]: nextVal } : prev,
        );
        return;
      }
      const res = updateBudgetCategory(catId, { allocatedAmount: nextVal });
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: res.error ?? "Gagal mengubah budget.",
        });
      }
    },
    [draftAllocations, updateBudgetCategory],
  );

  // Handlers: Sync to Savings Goal
  const handleSyncSavingGoal = useCallback(() => {
    if (displayTotalAllocated <= 0) {
      setFeedback({
        tone: "error",
        text: "Isi budget minimal 1 kategori dulu sebelum menyamakan target tabungan.",
      });
      return;
    }
    const res = updateSavingGoal(displayTotalAllocated);
    if (res.ok) {
      setFeedback({
        tone: "ok",
        text: `Target tabungan disamakan ke ${formatIDR(displayTotalAllocated)}.`,
      });
    } else {
      setFeedback({
        tone: "error",
        text: res.error ?? "Gagal menyamakan target tabungan.",
      });
    }
  }, [displayTotalAllocated, updateSavingGoal]);

  // Handlers: Slide-Over Drawer (Add / Edit)
  const openAddDrawer = useCallback(() => {
    setDrawerMode("add");
    setEditingCatId(null);
    setFormName("");
    setFormAmountRaw("10.000.000");
    setFormError(null);
    setDrawerConfirmDelete(false);
    setDrawerOpen(true);
  }, []);

  const openEditDrawer = useCallback(
    (catId: string) => {
      const found = displayCategories.find((c) => c.id === catId);
      if (!found) return;
      setDrawerMode("edit");
      setEditingCatId(found.id);
      setFormName(found.name);
      setFormAmountRaw(
        found.allocated > 0 ? found.allocated.toLocaleString("id-ID") : "0",
      );
      setFormError(null);
      setDrawerConfirmDelete(false);
      setDrawerOpen(true);
    },
    [displayCategories],
  );

  const handleDrawerSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setFormError(null);
      const trimmedName = formName.trim();
      const amount = parseMoneyInput(formAmountRaw);

      if (!trimmedName) {
        setFormError("Nama kategori wajib diisi.");
        return;
      }

      if (drawerMode === "add") {
        const res = addBudgetCategory({
          name: trimmedName,
          allocatedAmount: amount,
        });
        if (!res.ok) {
          setFormError(res.error ?? "Gagal menambah kategori.");
          return;
        }
        setDrawerOpen(false);
        setFeedback({
          tone: "ok",
          text: `Kategori "${trimmedName}" berhasil ditambahkan.`,
        });
      } else if (editingCatId) {
        if (draftAllocations) {
          setDraftAllocations((prev) =>
            prev ? { ...prev, [editingCatId]: amount } : prev,
          );
        }
        const res = updateBudgetCategory(editingCatId, {
          name: trimmedName,
          allocatedAmount: amount,
        });
        if (!res.ok) {
          setFormError(res.error ?? "Gagal memperbarui kategori.");
          return;
        }
        setDrawerOpen(false);
        setFeedback({
          tone: "ok",
          text: `Budget "${trimmedName}" diperbarui ke ${formatIDR(amount)}.`,
        });
      }
    },
    [
      addBudgetCategory,
      draftAllocations,
      drawerMode,
      editingCatId,
      formAmountRaw,
      formName,
      updateBudgetCategory,
    ],
  );

  const handleDeleteCategory = useCallback(
    (catId: string, catName: string) => {
      const res = deleteBudgetCategory(catId);
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: res.error ?? "Gagal menghapus kategori.",
        });
        setFormError(res.error ?? "Gagal menghapus kategori.");
        setConfirmDeleteId(null);
        setDrawerConfirmDelete(false);
        return;
      }
      setConfirmDeleteId(null);
      setDrawerConfirmDelete(false);
      if (expandedId === catId) setExpandedId(null);
      if (editingCatId === catId) setDrawerOpen(false);
      setFeedback({
        tone: "ok",
        text: `Kategori "${catName}" berhasil dihapus.`,
      });
    },
    [deleteBudgetCategory, editingCatId, expandedId],
  );

  const editingCategoryMeta = useMemo(
    () =>
      editingCatId
        ? displayCategories.find((c) => c.id === editingCatId) ?? null
        : null,
    [displayCategories, editingCatId],
  );

  const formNumericAmount = parseMoneyInput(formAmountRaw);
  const savingsGap = displayTotalAllocated - savingsSummary.totalSaved;

  return (
    <div className="relative space-y-6 pb-10">
      {/* Subtle Ambient Aura — matches Pengeluaran visual DNA */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-[background] duration-700 ease-out"
        style={{
          background: `radial-gradient(54% 46% at 32% 36%, rgb(${activeAuraRgb} / 0.1), transparent 72%), radial-gradient(42% 36% at 84% 16%, rgb(var(--brand-accent-rgb) / 0.08), transparent 70%)`,
        }}
      />

      {/* TOP EDITORIAL HEADER — Calm Twin of Pengeluaran */}
      <BudgetSectionTabs />
      <section className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-brand-accent-dark">
              Rencana Budget Pernikahan
            </p>
            {isSimulating && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-accent-tint px-2.5 py-0.5 text-[11px] font-semibold text-brand-accent-dark">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Pratinjau simulasi {simGuests} tamu
              </span>
            )}
            {overbudgetCategories.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#BE123C]">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                {overbudgetCategories.length} pos overbudget
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <h1 className="font-serif text-4xl font-semibold tracking-tight text-brand-primary sm:text-5xl tabular-nums">
              {formatIDR(displayTotalAllocated)}
            </h1>
            <span className="text-xs font-medium text-ink-secondary tabular-nums">
              · Terpakai{" "}
              <strong className="text-ink-primary">
                {formatCompactIDR(budgetSummary.totalSpent)}
              </strong>{" "}
              ({displayUsagePct}%) · Sisa{" "}
              <strong
                className={
                  displayRemaining < 0 ? "text-[#BE123C]" : "text-[#0B6E64]"
                }
              >
                {formatCompactIDR(displayRemaining)}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary tabular-nums">
            <span>
              {displayTotalAllocated === 0 ? (
                "Pilih resep cepat di bawah atau klik kartu kategori untuk mulai mengisi budget."
              ) : savingsGap <= 0 ? (
                <>
                  Tabungan saat ini (
                  <strong className="font-semibold text-[#0B6E64]">
                    {formatCompactIDR(savingsSummary.totalSaved)}
                  </strong>
                  ) sudah menutup total budget.
                </>
              ) : (
                <>
                  Tabungan terkumpul{" "}
                  <strong className="font-semibold text-ink-primary">
                    {formatCompactIDR(savingsSummary.totalSaved)}
                  </strong>{" "}
                  · Kurang{" "}
                  <strong className="font-semibold text-brand-accent-dark">
                    {formatCompactIDR(savingsGap)}
                  </strong>{" "}
                  dari total budget.
                </>
              )}
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <Link
              href="/pengeluaran"
              className="inline-flex items-center gap-1 font-semibold text-brand-primary underline decoration-brand-accent underline-offset-4 hover:text-brand-accent-dark"
            >
              <span>Lihat Pengeluaran</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Clean Top-Right Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setEstimatorOpen((prev) => !prev)}
            aria-expanded={showEstimator}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
              showEstimator
                ? "border-brand-accent bg-brand-accent-tint text-brand-primary"
                : "border-brand-border-accent bg-brand-accent-tint/70 text-brand-accent-dark hover:bg-brand-accent-tint",
            )}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bantu Bagi Budget</span>
            {showEstimator ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleSyncSavingGoal}
            disabled={displayTotalAllocated <= 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-brand-primary/15 bg-surface-card px-4 text-xs font-semibold text-brand-primary transition hover:border-brand-accent disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <PiggyBank className="h-3.5 w-3.5 text-brand-accent-dark" aria-hidden="true" />
            <span>Samakan Tabungan</span>
          </button>

          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-spatial-soft transition hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <Plus className="h-4 w-4 text-brand-accent-light" aria-hidden="true" />
            <span>Kategori</span>
          </button>
        </div>
      </section>

      {/* SLEEK PROPORTIONAL COMPOSITION BAR (replaces cramped Treemap!) */}
      {displayTotalAllocated > 0 && (
        <section
          aria-label="Proporsi pembagian budget per kategori"
          className="relative z-10 space-y-2 rounded-2xl border border-brand-primary/10 bg-surface-card/90 px-4 py-3 shadow-sm"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary">
            <span>Proporsi Budget ({displayCategories.length} pos)</span>
            <span className="tabular-nums">
              Target tabungan: {formatCompactIDR(savingsSummary.goalAmount)}
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-brand-tint">
            {displayCategories
              .filter((c) => c.allocated > 0)
              .map((cat) => {
                const widthPct = (cat.allocated / displayTotalAllocated) * 100;
                const isSelected = expandedId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    title={`${cat.name}: ${formatIDR(cat.allocated)} (${cat.sharePercent}%)`}
                    aria-label={`Pilih ${cat.name}, ${cat.sharePercent}% dari total budget`}
                    onClick={() =>
                      setExpandedId((prev) => (prev === cat.id ? null : cat.id))
                    }
                    className={cn(
                      "h-full transition-opacity first:rounded-l-full last:rounded-r-full focus-visible:outline-none",
                      expandedId && !isSelected ? "opacity-45" : "opacity-95 hover:opacity-100",
                    )}
                    style={{
                      width: `${Math.max(widthPct, 1.5)}%`,
                      backgroundColor: cat.palette.accent,
                    }}
                  />
                );
              })}
          </div>
        </section>
      )}

      {/* COLLAPSIBLE QUICK ESTIMATOR (3 Indonesian Recipes + Guest Slider) */}
      <AnimatePresence initial={false}>
        {showEstimator && (
          <motion.section
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            aria-label="Bantu estimasi budget otomatis"
            className="relative z-10 rounded-[24px] border border-brand-border-accent bg-surface-card p-5 shadow-sm"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-brand-accent-dark">
                  Bantu Bagi Budget Otomatis
                </p>
                <p className="text-xs text-ink-secondary">
                  Pilih contoh skala acara atau geser jumlah tamu untuk melihat simulasi budget sebelum disimpan.
                </p>
              </div>

              {/* 3 Recipe Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {BUDGET_RECIPES.map((recipe) => {
                  const active = activeRecipeId === recipe.id;
                  return (
                    <button
                      key={recipe.id}
                      type="button"
                      onClick={() => handleSelectRecipe(recipe.id)}
                      className={cn(
                        "inline-flex min-h-[44px] flex-col items-start justify-center rounded-2xl border px-3.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
                        active
                          ? "border-brand-primary bg-brand-primary text-white shadow-sm"
                          : "border-brand-primary/12 bg-canvas/70 text-brand-primary hover:border-brand-accent",
                      )}
                    >
                      <span className="text-xs font-semibold leading-tight">
                        {recipe.label}
                      </span>
                      <span
                        className={cn(
                          "text-[11px] tabular-nums",
                          active ? "text-white/80" : "text-ink-muted",
                        )}
                      >
                        {recipe.defaultGuests} pax · {formatCompactIDR(recipe.totalEstimate)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Guest Slider Row */}
            <div className="mt-4 flex flex-col gap-3 border-t border-brand-primary/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                <label
                  htmlFor="budget-guest-slider"
                  className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-brand-primary"
                >
                  <Users className="h-4 w-4 text-brand-accent-dark" aria-hidden="true" />
                  <span>Simulasi Tamu:</span>
                  <span className="rounded-full bg-brand-tint px-2.5 py-0.5 tabular-nums">
                    {simGuests} pax
                  </span>
                </label>
                <input
                  id="budget-guest-slider"
                  type="range"
                  min={GUEST_MIN}
                  max={GUEST_MAX}
                  step={GUEST_STEP}
                  value={simGuests}
                  onChange={(e) => handleGuestSliderChange(Number(e.target.value))}
                  className="h-2 w-full max-w-sm cursor-pointer accent-brand-accent"
                />
              </div>

              {isSimulating ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCancelSimulation}
                    className="inline-flex min-h-[44px] items-center rounded-full border border-brand-primary/15 px-4 text-xs font-semibold text-ink-secondary transition hover:text-brand-primary"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleApplySimulation}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-primary-soft"
                  >
                    <Check className="h-3.5 w-3.5 text-brand-accent-light" aria-hidden="true" />
                    <span>Terapkan ke Budget</span>
                  </button>
                </div>
              ) : (
                !isAllZero && (
                  <button
                    type="button"
                    onClick={() => setEstimatorOpen(false)}
                    className="inline-flex min-h-[40px] items-center self-end text-xs font-semibold text-ink-muted hover:text-brand-primary sm:self-auto"
                  >
                    Sembunyikan
                  </button>
                )
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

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

      {/* STATUS FILTER & SEARCH ROW — Exact twin of Pengeluaran */}
      <section className="relative z-10 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div
          role="group"
          aria-label="Filter status kategori budget"
          className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-brand-primary/10 bg-surface-card/95 p-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {STATUS_FILTERS.map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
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

        <div className="relative w-full md:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <label htmlFor="budget-search" className="sr-only">
            Cari kategori budget
          </label>
          <input
            id="budget-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari pos kategori..."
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

      {/* CLEAN EDITORIAL CATEGORY GRID — Calm Hover, Click-to-Adjust, Zero Treemap Chaos */}
      <section aria-label="Daftar pos budget" className="relative z-10">
        {filteredCategories.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-brand-primary/15 bg-surface-card/80 px-6 py-12 text-center">
            <p className="font-serif text-xl font-semibold text-brand-primary">
              Tidak ada kategori yang cocok
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Coba ubah filter atau tambah kategori budget baru sesuai kebutuhan acara kalian.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {(statusFilter !== "all" || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setSearchQuery("");
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-brand-primary/15 px-4 text-xs font-semibold text-brand-primary"
                >
                  Tampilkan Semua
                </button>
              )}
              <button
                type="button"
                onClick={openAddDrawer}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4 text-brand-accent-light" aria-hidden="true" />
                <span>Tambah Kategori</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredCategories.map((cat) => {
              const isExpanded = expandedId === cat.id;
              const barPct =
                cat.allocated > 0
                  ? Math.min(100, Math.round((cat.spent / cat.allocated) * 100))
                  : cat.spent > 0
                    ? 100
                    : 0;

              const statusBadge =
                cat.status === "over"
                  ? {
                      label: `Overbudget (+${formatCompactIDR(cat.spent - cat.allocated)})`,
                      className: "bg-[#FFF1F2] text-[#BE123C]",
                    }
                  : cat.status === "warning"
                    ? {
                        label: "Mendekati Limit",
                        className: "bg-[#FEF3C7] text-[#92400E]",
                      }
                    : {
                        label: "Aman",
                        className: "bg-[#EAF6F5] text-[#0B6E64]",
                      };

              return (
                <article
                  key={cat.id}
                  onClick={() => {
                    setExpandedId((prev) => (prev === cat.id ? null : cat.id));
                    setConfirmDeleteId(null);
                  }}
                  className={cn(
                    "group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[24px] border bg-surface-card p-5 transition-[border-color,box-shadow,transform] duration-200",
                    isExpanded
                      ? "border-brand-accent/70 shadow-[0_20px_44px_-24px_rgba(16,27,48,0.28)] ring-1 ring-brand-accent/30"
                      : "border-brand-primary/10 shadow-[0_12px_28px_-22px_rgba(16,27,48,0.2)] hover:-translate-y-0.5 hover:border-brand-accent/45 hover:shadow-[0_18px_36px_-22px_rgba(16,27,48,0.25)]",
                  )}
                >
                  {/* Top Mineral Hairline */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1"
                    style={{ backgroundColor: cat.palette.accent }}
                  />

                  {/* Card Header: Full Readable Name + Quick Edit Icon */}
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: cat.palette.accent }}
                        />
                        <h2 className="truncate text-sm font-semibold text-brand-primary">
                          {cat.name}
                        </h2>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-brand-tint px-2 py-0.5 text-[11px] font-semibold text-ink-secondary tabular-nums">
                          {cat.sharePercent}%
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditDrawer(cat.id);
                          }}
                          aria-label={`Ubah budget ${cat.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-brand-tint hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                        >
                          <PencilLine className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Hero Pagu Amount */}
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-serif text-2xl font-semibold tracking-tight text-brand-primary sm:text-[26px] tabular-nums">
                        {formatIDR(cat.allocated)}
                      </p>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums",
                          statusBadge.className,
                        )}
                      >
                        {statusBadge.label}
                      </span>
                    </div>

                    {/* Progress Bar + Realisasi / Sisa */}
                    <div className="space-y-1.5 pt-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-tint">
                        <div
                          className="h-full rounded-full transition-[width] duration-300"
                          style={{
                            width: `${barPct}%`,
                            backgroundColor:
                              cat.status === "over"
                                ? "#BE123C"
                                : cat.status === "warning"
                                  ? "#D97706"
                                  : cat.palette.accent,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary tabular-nums">
                        <span>
                          Terpakai{" "}
                          <strong className="font-semibold text-ink-primary">
                            {formatCompactIDR(cat.spent)}
                          </strong>
                          {cat.expenseCount > 0 ? ` (${cat.expenseCount}x)` : ""}
                        </span>
                        <span>
                          Sisa{" "}
                          <strong
                            className={
                              cat.remaining < 0
                                ? "font-semibold text-[#BE123C]"
                                : "font-semibold text-[#0B6E64]"
                            }
                          >
                            {formatCompactIDR(cat.remaining)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Click-to-Expand Quick Controls (Zero Hover Jitter!) */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18 }}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-4 space-y-3 overflow-hidden border-t border-brand-primary/10 pt-3.5"
                      >
                        {/* Quick +/- Step Pills */}
                        <div className="grid grid-cols-4 gap-1.5">
                          {QUICK_STEPS.map((step) => (
                            <button
                              key={step.label}
                              type="button"
                              onClick={() =>
                                handleQuickAdjust(
                                  cat.id,
                                  cat.allocated,
                                  step.delta,
                                )
                              }
                              className="min-h-[40px] rounded-xl border border-brand-primary/12 bg-canvas/80 px-2 text-[11px] font-semibold text-brand-primary transition hover:border-brand-accent hover:bg-brand-accent-tint/50 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                            >
                              {step.label}
                            </button>
                          ))}
                        </div>

                        {/* Secondary Actions: Edit Detail / Hapus (2-click) */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(cat.id)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-brand-primary px-3.5 text-xs font-semibold text-white transition hover:bg-brand-primary-soft"
                          >
                            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Atur Detail</span>
                          </button>

                          {confirmDeleteId === cat.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex min-h-[40px] items-center rounded-full border border-brand-primary/15 px-3 text-xs font-semibold text-ink-secondary"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteCategory(cat.id, cat.name)
                                }
                                className="inline-flex min-h-[40px] items-center rounded-full bg-[#BE123C] px-3.5 text-xs font-semibold text-white"
                              >
                                Yakin Hapus?
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(cat.id)}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 text-xs font-semibold text-ink-muted transition hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SLIDE-OVER STUDIO DRAWER (Add / Edit Category) — Exact Twin of Pengeluaran */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setDrawerOpen(false);
              setDrawerConfirmDelete(false);
            }}
            className="fixed inset-0 z-[70] flex justify-end bg-[#101B30]/45 backdrop-blur-sm"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="budget-drawer-title"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto border-l border-brand-border-accent bg-surface-card p-6 shadow-2xl"
            >
              <div className="space-y-5">
                {/* Drawer Header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-brand-accent-dark">
                      {drawerMode === "add" ? "Pos Baru" : "Ubah Budget Kategori"}
                    </p>
                    <h2
                      id="budget-drawer-title"
                      className="font-serif text-2xl font-semibold text-brand-primary"
                    >
                      {drawerMode === "add"
                        ? "Tambah Kategori Budget"
                        : formName || "Edit Kategori"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setDrawerConfirmDelete(false);
                    }}
                    aria-label="Tutup panel budget"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-brand-tint hover:text-brand-primary"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Form */}
                <form
                  id="budget-category-form"
                  onSubmit={handleDrawerSubmit}
                  className="space-y-4"
                >
                  <div className="space-y-1.5">
                    <label
                      htmlFor="budget-cat-name"
                      className="block text-xs font-semibold text-brand-primary"
                    >
                      Nama Kategori
                    </label>
                    <input
                      id="budget-cat-name"
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Contoh: Entertainment & MC, Cincin Nikah"
                      maxLength={80}
                      required
                      className="min-h-[44px] w-full rounded-2xl border border-brand-primary/15 bg-canvas/70 px-4 text-sm text-ink-primary focus:border-brand-accent focus:bg-surface-card focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="budget-cat-amount"
                      className="block text-xs font-semibold text-brand-primary"
                    >
                      Target Budget (Rp)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink-muted">
                        Rp
                      </span>
                      <input
                        id="budget-cat-amount"
                        type="text"
                        inputMode="numeric"
                        value={formAmountRaw}
                        onChange={(e) => {
                          const num = parseMoneyInput(e.target.value);
                          setFormAmountRaw(
                            num > 0 ? num.toLocaleString("id-ID") : "0",
                          );
                        }}
                        className="min-h-[48px] w-full rounded-2xl border border-brand-primary/15 bg-canvas/70 pl-10 pr-4 font-serif text-xl font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:bg-surface-card focus:outline-none"
                      />
                    </div>

                    {/* Smooth Range Slider */}
                    <input
                      type="range"
                      aria-label="Geser target budget kategori"
                      min={0}
                      max={getSliderMax(formNumericAmount)}
                      step={500_000}
                      value={formNumericAmount}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setFormAmountRaw(
                          val > 0 ? val.toLocaleString("id-ID") : "0",
                        );
                      }}
                      className="h-2 w-full cursor-pointer accent-brand-accent"
                    />

                    {/* Quick Preset Pills */}
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {PRESET_AMOUNTS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            setFormAmountRaw(
                              preset.value.toLocaleString("id-ID"),
                            )
                          }
                          className="min-h-[40px] rounded-xl border border-brand-primary/12 bg-canvas/80 text-xs font-semibold text-brand-primary transition hover:border-brand-accent tabular-nums"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Live Realization Preview when editing */}
                  {drawerMode === "edit" && editingCategoryMeta && (
                    <div className="rounded-2xl border border-brand-primary/10 bg-canvas/70 p-4 text-xs space-y-1.5 tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-ink-secondary">
                          Sudah terpakai
                        </span>
                        <strong className="font-semibold text-ink-primary">
                          {formatIDR(editingCategoryMeta.spent)}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-ink-secondary">
                          Sisa budget setelah disimpan
                        </span>
                        <strong
                          className={
                            formNumericAmount - editingCategoryMeta.spent < 0
                              ? "font-semibold text-[#BE123C]"
                              : "font-semibold text-[#0B6E64]"
                          }
                        >
                          {formatIDR(
                            formNumericAmount - editingCategoryMeta.spent,
                          )}
                        </strong>
                      </div>
                    </div>
                  )}

                  {formError && (
                    <p
                      role="alert"
                      className="rounded-2xl border border-[#BE123C]/25 bg-[#FFF1F2] px-4 py-3 text-xs font-semibold text-[#BE123C]"
                    >
                      {formError}
                    </p>
                  )}
                </form>
              </div>

              {/* Drawer Footer */}
              <div className="mt-6 space-y-3 border-t border-brand-primary/10 pt-4">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setDrawerConfirmDelete(false);
                    }}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-full border border-brand-primary/15 px-4 text-xs font-semibold text-ink-secondary hover:text-brand-primary"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    form="budget-category-form"
                    className="inline-flex min-h-[46px] flex-[1.6] items-center justify-center rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-primary-soft"
                  >
                    {drawerMode === "add" ? "Simpan Kategori" : "Simpan Perubahan"}
                  </button>
                </div>

                {drawerMode === "edit" && editingCategoryMeta && (
                  <div className="flex items-center justify-between pt-1">
                    {drawerConfirmDelete ? (
                      <div className="flex w-full items-center justify-between gap-2 rounded-2xl bg-[#FFF1F2] px-3.5 py-2">
                        <span className="text-xs font-semibold text-[#BE123C]">
                          Hapus kategori ini?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDrawerConfirmDelete(false)}
                            className="min-h-[36px] rounded-full px-3 text-xs font-semibold text-ink-secondary"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteCategory(
                                editingCategoryMeta.id,
                                editingCategoryMeta.name,
                              )
                            }
                            className="min-h-[36px] rounded-full bg-[#BE123C] px-3.5 text-xs font-semibold text-white"
                          >
                            Ya, Hapus
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDrawerConfirmDelete(true)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-[#BE123C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hapus kategori ini</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
