"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  PencilLine,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useGuestWorkspace } from "@/lib/guest-store";
import {
  BUDGET_RECIPES,
  buildRecipeAllocations,
  getCategoryMineralPalette,
  scaleAllocationsByGuests,
  squarifyTreemap,
  type BudgetRecipeDefinition,
} from "@/lib/budget-palette";
import { useSpotlight3D } from "@/components/features/shared/useSpotlight3D";
import {
  cn,
  formatCompactIDR,
  formatIDR,
  parseMoneyInput,
} from "@/lib/utils";

interface CategoryViewItem {
  id: string;
  name: string;
  allocatedAmount: number;
  savedAllocatedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  spentPercent: number;
  isOverbudget: boolean;
  isNearLimit: boolean;
  expenseCount: number;
}

function clampGuests(value: number | null | undefined): number {
  if (!value || !Number.isFinite(value) || value <= 0) return 300;
  return Math.max(100, Math.min(600, Math.round(value / 25) * 25));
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

  const spotlight = useSpotlight3D({
    maxTiltDeg: 5.5,
    focusScale: 1.03,
    dimScale: 0.968,
  });

  // Selection & hover state
  const [selectedId, setSelectedId] = useState<string>(
    snapshot.budgetCategories[0]?.id ?? "",
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Simulation draft state (live 60fps preview without PATCH spam!)
  const savedGuests = clampGuests(
    snapshot.concept.guestEstimate || snapshot.profile.guestEstimate,
  );
  const [draftAllocations, setDraftAllocations] = useState<Record<
    string,
    number
  > | null>(null);
  const [draftGuests, setDraftGuests] = useState<number | null>(null);
  const [simBaseAllocations, setSimBaseAllocations] = useState<Record<
    string,
    number
  > | null>(null);
  const [simBaseGuests, setSimBaseGuests] = useState<number>(savedGuests);
  const [activeRecipeId, setActiveRecipeId] = useState<
    BudgetRecipeDefinition["id"] | null
  >(null);

  // Inspector editing states
  const [editingAmountId, setEditingAmountId] = useState<string | null>(null);
  const [inspectorAmountText, setInspectorAmountText] = useState<string>("");
  const [sliderDragAmount, setSliderDragAmount] = useState<number | null>(null);

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add category panel
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatAmountRaw, setNewCatAmountRaw] = useState("");
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSelectPrevIdsRef = useRef<Set<string> | null>(null);

  // Feedback toast/banner
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  // Odometer animated total
  const [displayedTotal, setDisplayedTotal] = useState<number>(
    budgetSummary.totalAllocated,
  );
  const displayedTotalRef = useRef<number>(budgetSummary.totalAllocated);

  // Keep selectedId valid and auto-select newly added category
  useEffect(() => {
    const prevIds = pendingSelectPrevIdsRef.current;
    if (!prevIds) return;
    const added = snapshot.budgetCategories.find((c) => !prevIds.has(c.id));
    if (added) {
      setSelectedId(added.id);
      pendingSelectPrevIdsRef.current = null;
    }
  }, [snapshot.budgetCategories]);

  const effectiveSelectedId = useMemo(() => {
    if (snapshot.budgetCategories.some((c) => c.id === selectedId)) {
      return selectedId;
    }
    return snapshot.budgetCategories[0]?.id ?? "";
  }, [selectedId, snapshot.budgetCategories]);

  // Count expenses per category for 409 guard hints
  const expenseCountByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of snapshot.expenses) {
      map.set(exp.categoryId, (map.get(exp.categoryId) ?? 0) + 1);
    }
    return map;
  }, [snapshot.expenses]);

  const spentByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of budgetSummary.categories) {
      map.set(row.id, row.spentAmount);
    }
    return map;
  }, [budgetSummary.categories]);

  const isSimulating = draftAllocations !== null;
  const effectiveGuests = draftGuests ?? savedGuests;

  // Build effective category list (reflects simulation draft or active slider drag)
  const effectiveCategories = useMemo<CategoryViewItem[]>(() => {
    return snapshot.budgetCategories.map((cat) => {
      let allocated = draftAllocations?.[cat.id] ?? cat.allocatedAmount;
      if (cat.id === effectiveSelectedId && sliderDragAmount !== null) {
        allocated = sliderDragAmount;
      }
      const spent = spentByCat.get(cat.id) ?? 0;
      const remaining = allocated - spent;
      const spentPercent =
        allocated > 0
          ? Math.round((spent * 100) / allocated)
          : spent > 0
            ? 100
            : 0;
      const isOverbudget = allocated > 0 && spent > allocated;
      const isNearLimit = !isOverbudget && allocated > 0 && spentPercent >= 80;

      return {
        id: cat.id,
        name: cat.name,
        allocatedAmount: allocated,
        savedAllocatedAmount: cat.allocatedAmount,
        spentAmount: spent,
        remainingAmount: remaining,
        spentPercent,
        isOverbudget,
        isNearLimit,
        expenseCount: expenseCountByCat.get(cat.id) ?? 0,
      };
    });
  }, [
    draftAllocations,
    effectiveSelectedId,
    expenseCountByCat,
    sliderDragAmount,
    snapshot.budgetCategories,
    spentByCat,
  ]);

  const effectiveTotal = useMemo(
    () => effectiveCategories.reduce((sum, c) => sum + c.allocatedAmount, 0),
    [effectiveCategories],
  );
  const totalSpent = budgetSummary.totalSpent;
  const effectiveRemaining = effectiveTotal - totalSpent;

  const activeCategory = useMemo(
    () =>
      effectiveCategories.find((c) => c.id === effectiveSelectedId) ??
      effectiveCategories[0] ??
      null,
    [effectiveCategories, effectiveSelectedId],
  );

  // Sync odometer smoothly
  useEffect(() => {
    if (typeof window === "undefined") {
      setDisplayedTotal(effectiveTotal);
      displayedTotalRef.current = effectiveTotal;
      return;
    }
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) {
      setDisplayedTotal(effectiveTotal);
      displayedTotalRef.current = effectiveTotal;
      return;
    }

    const startVal = displayedTotalRef.current;
    if (startVal === effectiveTotal) return;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / 320);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (effectiveTotal - startVal) * eased);
      displayedTotalRef.current = next;
      setDisplayedTotal(next);
      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [effectiveTotal]);

  // Sync inspector amount text when selection or amount changes externally
  useEffect(() => {
    if (!activeCategory) return;
    if (editingAmountId === activeCategory.id) return;
    setInspectorAmountText(
      activeCategory.allocatedAmount > 0
        ? activeCategory.allocatedAmount.toLocaleString("id-ID")
        : "0",
    );
  }, [activeCategory, editingAmountId]);

  // Compute Gallery Aura RGB from hovered or selected category
  const auraRgb = useMemo(() => {
    const targetCat =
      effectiveCategories.find((c) => c.id === (hoveredId ?? effectiveSelectedId)) ??
      activeCategory;
    if (!targetCat) return "var(--brand-primary-rgb)";
    return getCategoryMineralPalette(targetCat.name, targetCat.id).auraRgb;
  }, [activeCategory, effectiveCategories, effectiveSelectedId, hoveredId]);

  // Compute squarified treemap layout
  const treemapRects = useMemo(
    () => squarifyTreemap(effectiveCategories, 100, 100),
    [effectiveCategories],
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, CategoryViewItem>();
    for (const c of effectiveCategories) map.set(c.id, c);
    return map;
  }, [effectiveCategories]);

  // Hover spotlight handlers
  const focusTile = useCallback(
    (id: string | null) => {
      setHoveredId(id);
      spotlight.setFocusedId(id);
    },
    [spotlight],
  );

  const handleSelectCategory = useCallback((id: string) => {
    setSelectedId(id);
    setIsRenaming(false);
    setConfirmDeleteId(null);
    setEditingAmountId(null);
    setSliderDragAmount(null);
  }, []);

  // Guest simulation handler (live preview without PATCH spam)
  const handleGuestSliderChange = (nextGuests: number) => {
    setFeedback(null);
    let baseMap = simBaseAllocations;
    let basePax = simBaseGuests;

    if (!baseMap) {
      const currentTotal = snapshot.budgetCategories.reduce(
        (sum, c) => sum + c.allocatedAmount,
        0,
      );
      if (currentTotal > 0) {
        baseMap = Object.fromEntries(
          snapshot.budgetCategories.map((c) => [c.id, c.allocatedAmount]),
        );
        basePax = savedGuests;
      } else {
        // When starting from Rp 0, seed live guest simulation from Ballroom recipe
        const seeded = buildRecipeAllocations(
          snapshot.budgetCategories,
          "ballroom",
        );
        baseMap = seeded.allocations;
        basePax = seeded.guests;
      }
      setSimBaseAllocations(baseMap);
      setSimBaseGuests(basePax);
    }

    const scaled = scaleAllocationsByGuests(
      snapshot.budgetCategories,
      baseMap,
      basePax,
      nextGuests,
    );
    setDraftGuests(nextGuests);
    setDraftAllocations(scaled);
  };

  // Recipe preset handler (live preview without PATCH spam)
  const handlePreviewRecipe = (recipeId: BudgetRecipeDefinition["id"]) => {
    setFeedback(null);
    const { allocations, guests } = buildRecipeAllocations(
      snapshot.budgetCategories,
      recipeId,
    );
    setActiveRecipeId(recipeId);
    setSimBaseAllocations(allocations);
    setSimBaseGuests(guests);
    setDraftAllocations(allocations);
    setDraftGuests(guests);
  };

  // Commit simulation draft to store
  const handleCommitSimulation = () => {
    if (!draftAllocations) return;
    let updatedCount = 0;
    for (const cat of snapshot.budgetCategories) {
      const nextAmt = draftAllocations[cat.id];
      if (
        typeof nextAmt === "number" &&
        nextAmt >= 0 &&
        nextAmt !== cat.allocatedAmount
      ) {
        const res = updateBudgetCategory(cat.id, {
          allocatedAmount: Math.round(nextAmt),
        });
        if (!res.ok) {
          setFeedback({
            tone: "error",
            text: res.error ?? `Gagal menyimpan pagu kategori ${cat.name}.`,
          });
          return;
        }
        updatedCount += 1;
      }
    }

    if (draftGuests !== null) {
      updateConcept({ guestEstimate: draftGuests });
    }

    setDraftAllocations(null);
    setDraftGuests(null);
    setSimBaseAllocations(null);
    setActiveRecipeId(null);
    setFeedback({
      tone: "ok",
      text: `Pagu ${updatedCount > 0 ? `${updatedCount} kategori` : "budget"} dan estimasi ${effectiveGuests} tamu berhasil diterapkan.`,
    });
  };

  const handleCancelSimulation = () => {
    setDraftAllocations(null);
    setDraftGuests(null);
    setSimBaseAllocations(null);
    setActiveRecipeId(null);
  };

  // Commit or draft amount update for selected category
  const applyCategoryAmount = useCallback(
    (catId: string, rawAmount: number) => {
      const cleanAmount = Math.max(0, Math.round(rawAmount));
      if (draftAllocations) {
        setDraftAllocations((prev) =>
          prev ? { ...prev, [catId]: cleanAmount } : prev,
        );
        return;
      }
      const res = updateBudgetCategory(catId, { allocatedAmount: cleanAmount });
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: res.error ?? "Gagal memperbarui target dana kategori.",
        });
      }
    },
    [draftAllocations, updateBudgetCategory],
  );

  const handleNudgeAmount = (delta: number) => {
    if (!activeCategory) return;
    const next = Math.max(0, activeCategory.allocatedAmount + delta);
    setSliderDragAmount(null);
    setEditingAmountId(null);
    applyCategoryAmount(activeCategory.id, next);
  };

  const handleAmountTextBlur = () => {
    if (!activeCategory) return;
    const parsed = parseMoneyInput(inspectorAmountText);
    setEditingAmountId(null);
    setInspectorAmountText(
      parsed > 0 ? parsed.toLocaleString("id-ID") : "0",
    );
    if (parsed !== activeCategory.allocatedAmount) {
      applyCategoryAmount(activeCategory.id, parsed);
    }
  };

  const handleCommitSlider = () => {
    if (!activeCategory || sliderDragAmount === null) return;
    const finalAmount = sliderDragAmount;
    setSliderDragAmount(null);
    if (finalAmount !== activeCategory.allocatedAmount || isSimulating) {
      applyCategoryAmount(activeCategory.id, finalAmount);
    }
  };

  // Rename category inline
  const handleStartRename = () => {
    if (!activeCategory) return;
    setRenameValue(activeCategory.name);
    setIsRenaming(true);
    setFeedback(null);
  };

  const handleSaveRename = () => {
    if (!activeCategory) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setFeedback({ tone: "error", text: "Nama kategori wajib diisi." });
      return;
    }
    const res = updateBudgetCategory(activeCategory.id, { name: trimmed });
    if (!res.ok) {
      setFeedback({
        tone: "error",
        text: res.error ?? "Gagal mengubah nama kategori.",
      });
      return;
    }
    setIsRenaming(false);
    setFeedback({
      tone: "ok",
      text: `Nama kategori diperbarui menjadi "${trimmed}".`,
    });
  };

  // Add new category
  const handleAddCategory = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setFeedback({ tone: "error", text: "Nama kategori baru wajib diisi." });
      return;
    }
    const amount = newCatAmountRaw.trim()
      ? parseMoneyInput(newCatAmountRaw)
      : 0;
    const prevIds = new Set(snapshot.budgetCategories.map((c) => c.id));
    const res = addBudgetCategory({
      name: trimmed,
      allocatedAmount: amount,
    });
    if (!res.ok) {
      setFeedback({
        tone: "error",
        text: res.error ?? "Gagal menambah kategori budget.",
      });
      return;
    }

    setNewCatName("");
    setNewCatAmountRaw("");
    setShowAddCategory(false);
    setFeedback({
      tone: "ok",
      text: `Kategori "${trimmed}" ditambahkan (${formatIDR(amount)}).`,
    });

    // Clear draft map mismatch if user adds a category during simulation
    if (draftAllocations) {
      setDraftAllocations(null);
      setDraftGuests(null);
      setSimBaseAllocations(null);
      setActiveRecipeId(null);
    }

    // Track existing IDs so the effect auto-selects the newly created category
    pendingSelectPrevIdsRef.current = prevIds;
  };

  // 2-click inline delete category
  const handleConfirmDelete = (cat: CategoryViewItem) => {
    const res = deleteBudgetCategory(cat.id);
    if (!res.ok) {
      setConfirmDeleteId(null);
      setFeedback({
        tone: "error",
        text:
          res.error ??
          `Kategori "${cat.name}" tidak dapat dihapus karena masih memiliki pengeluaran terkait.`,
      });
      return;
    }
    setConfirmDeleteId(null);
    setIsRenaming(false);
    setFeedback({
      tone: "ok",
      text: `Kategori "${cat.name}" berhasil dihapus.`,
    });
  };

  // Sync saving goal
  const handleSyncSavingGoal = () => {
    const targetAmount = budgetSummary.totalAllocated;
    if (targetAmount <= 0) {
      setFeedback({
        tone: "error",
        text: "Isi target dana minimal satu kategori terlebih dahulu sebelum menyamakan target tabungan.",
      });
      return;
    }
    const res = updateSavingGoal(targetAmount);
    if (!res.ok) {
      setFeedback({
        tone: "error",
        text: res.error ?? "Gagal menyamakan target tabungan.",
      });
      return;
    }
    setFeedback({
      tone: "ok",
      text: `Target tabungan disamakan dengan total pagu budget (${formatIDR(targetAmount)}).`,
    });
  };

  const readinessPercent =
    effectiveTotal > 0
      ? Math.min(100, Math.round((savingsSummary.totalSaved / effectiveTotal) * 100))
      : 0;

  const overbudgetCount = effectiveCategories.filter((c) => c.isOverbudget).length;
  const isAllZero = effectiveTotal === 0;

  const activePalette = activeCategory
    ? getCategoryMineralPalette(activeCategory.name, activeCategory.id)
    : null;
  const activeShare =
    activeCategory && effectiveTotal > 0
      ? Math.round((activeCategory.allocatedAmount / effectiveTotal) * 100)
      : 0;
  const sliderMax = activeCategory
    ? Math.max(80_000_000, Math.ceil((activeCategory.allocatedAmount * 1.6) / 1_000_000) * 1_000_000)
    : 80_000_000;

  return (
    <div className="relative space-y-6 pb-8">
      {/* Ambient Gallery Aura — softly echoes hovered/selected category mineral across all 4 themes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-[background] duration-700 ease-out"
        style={{
          background: `radial-gradient(56% 48% at 36% 42%, rgb(${auraRgb} / 0.12), transparent 72%), radial-gradient(40% 34% at 82% 16%, rgb(var(--brand-accent-rgb) / 0.1), transparent 70%)`,
        }}
      />

      {/* Top Editorial Header */}
      <section className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-brand-accent-dark">
              Peta Pagu Budget Pernikahan
            </p>
            {overbudgetCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#BE123C]">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                {overbudgetCount} pos overbudget
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <h1 className="font-serif text-4xl font-semibold tracking-tight text-brand-primary sm:text-5xl tabular-nums">
              {formatIDR(displayedTotal)}
            </h1>
            <span className="text-xs font-medium text-ink-secondary tabular-nums">
              · Tabungan siap{" "}
              <strong className="text-[#0B6E64]">{readinessPercent}%</strong> (
              {formatCompactIDR(savingsSummary.totalSaved)})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-ink-secondary tabular-nums">
            <span>
              Terpakai:{" "}
              <strong className="font-semibold text-ink-primary">
                {formatIDR(totalSpent)}
              </strong>
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span>
              {effectiveRemaining < 0 ? (
                <>
                  Defisit pagu:{" "}
                  <strong className="font-semibold text-[#BE123C]">
                    -{formatIDR(Math.abs(effectiveRemaining))}
                  </strong>
                </>
              ) : (
                <>
                  Sisa pagu:{" "}
                  <strong className="font-semibold text-[#0B6E64]">
                    {formatIDR(effectiveRemaining)}
                  </strong>
                </>
              )}
            </span>
            <span aria-hidden="true" className="hidden opacity-40 sm:inline">
              ·
            </span>
            <Link
              href="/pengeluaran"
              className="inline-flex items-center gap-1 font-semibold text-brand-primary underline decoration-brand-accent underline-offset-4 transition-colors hover:text-brand-accent-dark"
            >
              <span>Kelola Pengeluaran</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Top-Right Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncSavingGoal}
            disabled={budgetSummary.totalAllocated <= 0}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-border-accent bg-brand-accent-tint px-4 text-xs font-semibold text-brand-accent-dark transition hover:bg-brand-accent-light/35 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Samakan Target Tabungan</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddCategory((prev) => !prev);
              setFeedback(null);
              window.setTimeout(() => addInputRef.current?.focus(), 60);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-spatial-soft transition hover:bg-brand-primary-soft"
          >
            <Plus className="h-4 w-4 text-brand-accent-light" aria-hidden="true" />
            <span>+ Kategori</span>
          </button>
        </div>
      </section>

      {/* Simulasi Tamu (100-600 pax) + 3 Resep Nikah */}
      <section className="relative z-10 flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-brand-primary/10 bg-surface-card/95 px-4 py-3 shadow-spatial-soft">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 rounded-full border border-brand-primary/10 bg-canvas/85 px-4 py-1.5">
            <Users
              className="h-4 w-4 shrink-0 text-brand-accent-dark"
              aria-hidden="true"
            />
            <div className="min-w-[82px]">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-accent-dark">
                Simulasi Tamu
              </p>
              <p className="text-xs font-bold text-brand-primary tabular-nums">
                {effectiveGuests} pax
              </p>
            </div>
            <label htmlFor="guest-sim-slider" className="sr-only">
              Simulasi jumlah tamu undangan (100 sampai 600 pax)
            </label>
            <input
              id="guest-sim-slider"
              type="range"
              min={100}
              max={600}
              step={25}
              value={effectiveGuests}
              onChange={(e) => handleGuestSliderChange(Number(e.target.value))}
              className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-brand-primary/15 accent-brand-primary sm:w-36"
            />
          </div>

          <div
            role="group"
            aria-label="Resep proporsi budget nikah Indonesia"
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-brand-primary/10 bg-canvas/85 p-1"
          >
            {BUDGET_RECIPES.map((recipe) => {
              const active = activeRecipeId === recipe.id && isSimulating;
              return (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => handlePreviewRecipe(recipe.id)}
                  title={`${recipe.label}: ${recipe.subtitle} (${formatCompactIDR(recipe.totalEstimate)})`}
                  className={cn(
                    "min-h-[38px] rounded-full px-3.5 text-xs font-semibold transition",
                    active
                      ? "bg-brand-primary text-white shadow-sm"
                      : "text-ink-secondary hover:text-brand-primary",
                  )}
                >
                  {recipe.label}{" "}
                  <span className="hidden opacity-75 sm:inline tabular-nums">
                    {recipe.defaultGuests}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] font-medium text-ink-muted">
          Geser tamu atau pilih resep untuk melihat simulasi proporsi langsung.
        </p>
      </section>

      {/* Simulation Commit / Cancel Action Bar */}
      <AnimatePresence>
        {isSimulating && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role="status"
            className="relative z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-accent/45 bg-brand-accent-tint px-4 py-3 shadow-spatial-soft"
          >
            <div className="flex items-center gap-2.5 text-xs font-medium text-brand-primary">
              <Sparkles
                className="h-4 w-4 shrink-0 text-brand-accent-dark"
                aria-hidden="true"
              />
              <span>
                <strong>Mode Simulasi ({effectiveGuests} pax):</strong> Total
                pagu menjadi{" "}
                <strong className="tabular-nums">
                  {formatIDR(effectiveTotal)}
                </strong>
                . Perubahan belum disimpan sampai kamu klik terapkan.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelSimulation}
                className="min-h-[44px] rounded-full border border-brand-primary/15 bg-surface-card px-4 text-xs font-semibold text-ink-secondary transition hover:text-brand-primary"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCommitSimulation}
                className="min-h-[44px] rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-primary-soft"
              >
                Terapkan ke Pagu
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Feedback Banner */}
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

      {/* Warm Rp 0 Empty Guidance Banner */}
      {isAllZero && (
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-border-accent bg-surface-card/95 px-5 py-4 shadow-spatial-soft">
          <div>
            <p className="font-serif text-xl font-semibold text-brand-primary">
              Pagu budget belum diisi — mulai dari resep atau pilih satu pos
            </p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Pilih resep <strong>Intimate</strong>, <strong>Ballroom</strong>,
              atau <strong>Akad</strong> di atas untuk mengisi proporsi otomatis,
              atau klik salah satu blok mineral di bawah untuk mengatur manual.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handlePreviewRecipe("ballroom")}
            className="min-h-[44px] shrink-0 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white transition hover:bg-brand-primary-soft"
          >
            Coba Resep Ballroom 350 Pax
          </button>
        </div>
      )}

      {/* MAIN STAGE: 8-col Living Cinematic Treemap | 4-col Calm Precision Inspector */}
      <div className="relative z-10 grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        {/* LEFT 8-COL: LIVING SQUARIFIED TREEMAP (Desktop) + 2-Col Clean Mineral Grid (Mobile) */}
        <div className="lg:col-span-8">
          {effectiveCategories.length === 0 ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center rounded-[26px] border border-dashed border-brand-primary/20 bg-surface-card/85 p-8 text-center">
              <p className="font-serif text-2xl font-semibold text-brand-primary">
                Belum ada kategori budget
              </p>
              <p className="mt-1.5 max-w-sm text-xs text-ink-secondary">
                Tambahkan pos pertama seperti Venue, Katering, atau Dekorasi
                untuk membangun peta pagu pernikahanmu.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowAddCategory(true);
                  window.setTimeout(() => addInputRef.current?.focus(), 60);
                }}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4 text-brand-accent-light" />
                <span>Tambah Kategori Pertama</span>
              </button>
            </div>
          ) : (
            <>
              {/* DESKTOP CINEMATIC 3D SPOTLIGHT TREEMAP */}
              <div
                onMouseLeave={() => focusTile(null)}
                className="relative hidden h-[515px] w-full lg:block"
                style={{
                  perspective: "1400px",
                  transformStyle: "preserve-3d",
                }}
              >
                {treemapRects.map((rect) => {
                  const cat = categoryMap.get(rect.id);
                  if (!cat) return null;

                  const palette = getCategoryMineralPalette(cat.name, cat.id);
                  const share =
                    effectiveTotal > 0
                      ? Math.round((cat.allocatedAmount / effectiveTotal) * 100)
                      : Math.round(100 / Math.max(1, effectiveCategories.length));
                  const compact = rect.w < 23 || rect.h < 22;
                  const isSelected = cat.id === effectiveSelectedId;
                  const isFocused = cat.id === hoveredId;
                  const hasStageFocus = hoveredId !== null;
                  const isDimmed = hasStageFocus && !isFocused;

                  return (
                    <div
                      key={cat.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      aria-label={`${cat.name}, target ${formatIDR(cat.allocatedAmount)}, ${share} persen dari total`}
                      onClick={() => handleSelectCategory(cat.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectCategory(cat.id);
                        }
                      }}
                      onMouseEnter={() => focusTile(cat.id)}
                      onMouseMove={(e) => {
                        if (hoveredId !== cat.id) focusTile(cat.id);
                        spotlight.handlePointerMove(
                          cat.id,
                          e.clientX,
                          e.clientY,
                          e.currentTarget,
                        );
                      }}
                      onFocus={() => setHoveredId(cat.id)}
                      onBlur={() => setHoveredId(null)}
                      className={cn(
                        "absolute cursor-pointer p-[5px] outline-none will-change-[transform,opacity,filter]",
                        "transition-[left,top,width,height,opacity,filter] duration-[560ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
                        isDimmed &&
                          "opacity-[0.35] blur-[2px] saturate-[0.55] brightness-95",
                        isFocused && "z-30 opacity-100",
                        !isFocused && isSelected && "z-10",
                      )}
                      style={{
                        left: `${rect.x}%`,
                        top: `${rect.y}%`,
                        width: `${rect.w}%`,
                        height: `${rect.h}%`,
                      }}
                    >
                      <div
                        ref={spotlight.registerSurface(cat.id)}
                        className="relative h-full w-full overflow-hidden rounded-[20px] p-4 text-white will-change-transform transition-shadow duration-500 ease-out"
                        style={{
                          background: palette.bg,
                          transformStyle: "preserve-3d",
                          boxShadow: isFocused
                            ? "0 0 0 1.5px rgba(244, 224, 172, 0.95), 0 34px 70px -20px rgba(16, 27, 48, 0.55), 0 12px 26px -12px rgba(200, 159, 82, 0.28)"
                            : isSelected
                              ? "0 0 0 1.5px rgba(234, 208, 147, 0.85), 0 20px 42px -18px rgba(16, 27, 48, 0.44)"
                              : "0 12px 28px -18px rgba(16, 27, 48, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.18)",
                        }}
                      >
                        {/* Whisper linen gradient sheen */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              "linear-gradient(155deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.16) 100%)",
                          }}
                        />

                        {/* Silk spotlight sheen following damped cursor */}
                        <div
                          aria-hidden="true"
                          className={cn(
                            "pointer-events-none absolute inset-0 transition-opacity duration-500",
                            isFocused ? "opacity-100" : "opacity-0",
                          )}
                          style={{
                            background:
                              "radial-gradient(320px circle at var(--lx, 50%) var(--ly, 50%), rgba(255, 246, 220, 0.24) 0%, rgba(234, 208, 147, 0.07) 40%, transparent 72%)",
                          }}
                        />

                        {/* Brushed Champagne Foil specular rim catch */}
                        <div
                          aria-hidden="true"
                          className={cn(
                            "pointer-events-none absolute inset-0 rounded-[20px] p-[1.5px] transition-opacity duration-500",
                            isFocused ? "opacity-100" : "opacity-0",
                          )}
                          style={{
                            background:
                              "radial-gradient(260px circle at var(--lx, 50%) var(--ly, 50%), rgba(255, 245, 214, 0.95) 0%, rgba(234, 208, 147, 0.45) 32%, transparent 68%)",
                            WebkitMask:
                              "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                            WebkitMaskComposite: "xor",
                            maskComposite: "exclude",
                          }}
                        />

                        {/* Floating typography layer */}
                        <div
                          className="relative z-10 flex h-full flex-col justify-between"
                          style={{ transform: "translateZ(16px)" }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={cn(
                                "truncate font-semibold tracking-tight",
                                compact ? "text-[11px]" : "text-sm",
                              )}
                            >
                              {cat.name}
                            </span>
                            <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold tabular-nums">
                              {isAllZero ? "—" : `${share}%`}
                            </span>
                          </div>

                          <div className="min-w-0">
                            {cat.isOverbudget && (
                              <span className="mb-1.5 inline-block rounded-full bg-[#BE123C] px-2 py-0.5 text-[9px] font-bold tracking-wide text-white">
                                OVERBUDGET +
                                {formatCompactIDR(
                                  cat.spentAmount - cat.allocatedAmount,
                                )}
                              </span>
                            )}
                            {!cat.isOverbudget &&
                              cat.isNearLimit &&
                              !compact && (
                                <span className="mb-1.5 inline-block rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[9px] font-bold tracking-wide text-[#92400E]">
                                  MENDEKATI LIMIT
                                </span>
                              )}

                            <p
                              className={cn(
                                "font-serif font-semibold leading-none tabular-nums",
                                compact ? "text-base" : "text-2xl xl:text-3xl",
                              )}
                            >
                              {formatCompactIDR(cat.allocatedAmount)}
                            </p>

                            {!compact && (
                              <p
                                className={cn(
                                  "mt-1.5 truncate text-[11px] text-white/85 tabular-nums transition-all duration-300",
                                  isFocused || isSelected
                                    ? "translate-y-0 opacity-100"
                                    : "translate-y-1.5 opacity-0",
                                )}
                              >
                                {cat.isOverbudget
                                  ? `Terpakai ${formatCompactIDR(cat.spentAmount)} · lebih ${formatCompactIDR(cat.spentAmount - cat.allocatedAmount)}`
                                  : cat.spentAmount > 0
                                    ? `Terpakai ${formatCompactIDR(cat.spentAmount)} · sisa ${formatCompactIDR(Math.max(0, cat.remainingAmount))}`
                                    : cat.allocatedAmount === 0
                                      ? "Klik untuk isi target dana"
                                      : "Belum ada transaksi keluar"}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* MOBILE & TABLET (< lg): CLEAN 2-COL MINERAL MOSAIC GRID */}
              <div className="grid grid-cols-2 gap-3 lg:hidden">
                {effectiveCategories.map((cat) => {
                  const palette = getCategoryMineralPalette(cat.name, cat.id);
                  const share =
                    effectiveTotal > 0
                      ? Math.round((cat.allocatedAmount / effectiveTotal) * 100)
                      : 0;
                  const isSelected = cat.id === effectiveSelectedId;

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectCategory(cat.id)}
                      aria-pressed={isSelected}
                      className={cn(
                        "relative flex min-h-[118px] flex-col justify-between overflow-hidden rounded-[20px] p-4 text-left text-white transition-transform active:scale-[0.98]",
                        isSelected &&
                          "ring-2 ring-brand-accent ring-offset-2 ring-offset-canvas",
                      )}
                      style={{ background: palette.bg }}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <span className="truncate text-xs font-semibold">
                          {cat.name}
                        </span>
                        <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold tabular-nums">
                          {isAllZero ? "—" : `${share}%`}
                        </span>
                      </div>

                      <div className="mt-3">
                        {cat.isOverbudget && (
                          <span className="mb-1 inline-block rounded-full bg-[#BE123C] px-2 py-0.5 text-[9px] font-bold text-white">
                            Overbudget
                          </span>
                        )}
                        <p className="font-serif text-xl font-semibold leading-none tabular-nums">
                          {formatCompactIDR(cat.allocatedAmount)}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-white/80 tabular-nums">
                          {cat.spentAmount > 0
                            ? `Terpakai ${formatCompactIDR(cat.spentAmount)}`
                            : "Belum terpakai"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* RIGHT 4-COL: CALM PRECISION INSPECTOR */}
        <aside className="space-y-5 rounded-[26px] border border-brand-primary/10 bg-surface-card/95 p-6 shadow-spatial lg:sticky lg:top-24 lg:col-span-4">
          {/* Inline Add Category Form */}
          <AnimatePresence>
            {showAddCategory && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleAddCategory}
                className="overflow-hidden border-b border-brand-primary/10 pb-5"
              >
                <div className="space-y-3 rounded-2xl border border-brand-border-accent bg-brand-accent-tint/65 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-brand-primary">
                      Tambah Pos Kategori Baru
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddCategory(false)}
                      aria-label="Tutup form tambah kategori"
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-ink-secondary hover:bg-black/5"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="new-cat-name"
                      className="mb-1 block text-[11px] font-semibold text-ink-secondary"
                    >
                      Nama Kategori
                    </label>
                    <input
                      ref={addInputRef}
                      id="new-cat-name"
                      type="text"
                      required
                      maxLength={80}
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Mis. WO, Hiburan, Cincin Nikah"
                      className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-surface-card px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-cat-amount"
                      className="mb-1 block text-[11px] font-semibold text-ink-secondary"
                    >
                      Target Dana Awal (Rp)
                    </label>
                    <input
                      id="new-cat-amount"
                      type="text"
                      inputMode="numeric"
                      value={newCatAmountRaw}
                      onChange={(e) => {
                        const parsed = parseMoneyInput(e.target.value);
                        setNewCatAmountRaw(
                          parsed > 0 ? parsed.toLocaleString("id-ID") : "",
                        );
                      }}
                      placeholder="0"
                      className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-surface-card px-3.5 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAddCategory(false)}
                      className="min-h-[44px] rounded-full px-4 text-xs font-semibold text-ink-secondary hover:text-brand-primary"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="min-h-[44px] rounded-full bg-brand-primary px-5 text-xs font-semibold text-white hover:bg-brand-primary-soft"
                    >
                      Simpan Pos
                    </button>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {activeCategory && activePalette ? (
            <>
              {/* Selected Category Header + Inline Rename */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: activePalette.accent }}
                    />
                    <span className="text-xs font-semibold text-brand-accent-dark tabular-nums">
                      {isAllZero
                        ? "Belum ada porsi"
                        : `${activeShare}% dari total pagu`}
                    </span>
                  </div>

                  {isRenaming ? (
                    <div className="mt-2 flex items-center gap-1.5">
                      <label htmlFor="rename-cat-input" className="sr-only">
                        Ubah nama kategori
                      </label>
                      <input
                        id="rename-cat-input"
                        type="text"
                        maxLength={80}
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSaveRename();
                          } else if (e.key === "Escape") {
                            setIsRenaming(false);
                          }
                        }}
                        autoFocus
                        className="min-h-[44px] w-full rounded-xl border border-brand-accent bg-surface-card px-3 text-sm font-semibold text-brand-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleSaveRename}
                        aria-label="Simpan nama kategori"
                        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-brand-primary text-white hover:bg-brand-primary-soft"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRenaming(false)}
                        aria-label="Batal ubah nama"
                        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-brand-primary/15 text-ink-secondary hover:text-brand-primary"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="mt-1 flex items-center gap-1.5">
                      <h2 className="truncate font-serif text-3xl font-semibold text-brand-primary">
                        {activeCategory.name}
                      </h2>
                      <button
                        type="button"
                        onClick={handleStartRename}
                        aria-label={`Ubah nama kategori ${activeCategory.name}`}
                        title="Ubah nama kategori"
                        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:bg-canvas hover:text-brand-primary"
                      >
                        <PencilLine className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                    activeCategory.isOverbudget
                      ? "bg-[#FFF1F2] text-[#BE123C]"
                      : activeCategory.isNearLimit
                        ? "bg-[#FEF3C7] text-[#92400E]"
                        : activeCategory.allocatedAmount === 0
                          ? "bg-canvas text-ink-secondary"
                          : "bg-[#EAF6F5] text-[#0B6E64]",
                  )}
                >
                  {activeCategory.isOverbudget
                    ? "Overbudget"
                    : activeCategory.isNearLimit
                      ? "Mendekati Limit"
                      : activeCategory.allocatedAmount === 0
                        ? "Belum Diatur"
                        : "Aman"}
                </span>
              </div>

              {/* Editable Target Figure */}
              <div className="space-y-1.5">
                <label
                  htmlFor="inspector-target-input"
                  className="text-xs font-medium text-ink-secondary"
                >
                  Target Dana Kategori
                </label>
                <div className="flex items-baseline gap-2 border-b border-brand-primary/15 pb-2 focus-within:border-brand-accent">
                  <span className="font-serif text-xl text-ink-muted">Rp</span>
                  <input
                    id="inspector-target-input"
                    type="text"
                    inputMode="numeric"
                    value={inspectorAmountText}
                    onFocus={() => setEditingAmountId(activeCategory.id)}
                    onChange={(e) => {
                      const num = parseMoneyInput(e.target.value);
                      setInspectorAmountText(
                        num > 0 ? num.toLocaleString("id-ID") : "",
                      );
                    }}
                    onBlur={handleAmountTextBlur}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.currentTarget.blur();
                      }
                    }}
                    className="w-full bg-transparent font-serif text-3xl font-semibold text-brand-primary tabular-nums focus:outline-none"
                  />
                </div>

                {/* Realization Progress Bar */}
                <div className="space-y-1.5 pt-1.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-brand-primary/10">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        activeCategory.isOverbudget
                          ? "bg-[#BE123C]"
                          : activeCategory.isNearLimit
                            ? "bg-[#D97706]"
                            : "bg-[#0E8A7D]",
                      )}
                      style={{
                        width: `${Math.min(100, activeCategory.spentPercent)}%`,
                      }}
                    />
                  </div>
                  <p
                    className={cn(
                      "text-xs tabular-nums",
                      activeCategory.isOverbudget
                        ? "font-semibold text-[#BE123C]"
                        : "text-ink-secondary",
                    )}
                  >
                    {activeCategory.isOverbudget
                      ? `Terpakai ${formatIDR(activeCategory.spentAmount)} · Overbudget +${formatIDR(activeCategory.spentAmount - activeCategory.allocatedAmount)}`
                      : `Terpakai ${formatCompactIDR(activeCategory.spentAmount)} (${activeCategory.spentPercent}%) · sisa ${formatCompactIDR(Math.max(0, activeCategory.remainingAmount))}`}
                  </p>
                </div>
              </div>

              {/* Precision Slider + Quick Step Nudges */}
              <div className="space-y-3">
                <label htmlFor="inspector-range-slider" className="sr-only">
                  Geser target dana kategori {activeCategory.name}
                </label>
                <input
                  id="inspector-range-slider"
                  type="range"
                  min={0}
                  max={sliderMax}
                  step={500_000}
                  value={activeCategory.allocatedAmount}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    setSliderDragAmount(nextVal);
                    setInspectorAmountText(
                      nextVal > 0 ? nextVal.toLocaleString("id-ID") : "0",
                    );
                  }}
                  onPointerUp={handleCommitSlider}
                  onKeyUp={handleCommitSlider}
                  onBlur={handleCommitSlider}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-brand-primary/15 accent-brand-primary"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleNudgeAmount(-5_000_000)}
                    className="min-h-[44px] rounded-xl bg-canvas text-xs font-semibold text-brand-primary transition hover:bg-brand-tint"
                  >
                    -5 jt
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNudgeAmount(-1_000_000)}
                    className="min-h-[44px] rounded-xl bg-canvas text-xs font-semibold text-brand-primary transition hover:bg-brand-tint"
                  >
                    -1 jt
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNudgeAmount(1_000_000)}
                    className="min-h-[44px] rounded-xl bg-canvas text-xs font-semibold text-brand-primary transition hover:bg-brand-tint"
                  >
                    +1 jt
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNudgeAmount(5_000_000)}
                    className="min-h-[44px] rounded-xl bg-brand-accent-tint text-xs font-semibold text-brand-accent-dark transition hover:bg-brand-accent-light/40"
                  >
                    +5 jt
                  </button>
                </div>
              </div>

              {/* Jump-Pills All Categories */}
              <div className="border-t border-brand-primary/10 pt-4">
                <p className="mb-2.5 text-[11px] font-semibold text-ink-muted">
                  Pilih Pos Kategori ({effectiveCategories.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {effectiveCategories.map((cat) => {
                    const selected = cat.id === activeCategory.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectCategory(cat.id)}
                        onMouseEnter={() => focusTile(cat.id)}
                        onMouseLeave={() => focusTile(null)}
                        className={cn(
                          "min-h-[36px] rounded-full px-3 text-[11px] font-semibold transition",
                          selected
                            ? "bg-brand-primary text-white"
                            : cat.isOverbudget
                              ? "border border-[#BE123C]/25 bg-[#FFF1F2] text-[#BE123C]"
                              : "bg-canvas text-ink-secondary hover:text-brand-primary",
                        )}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2-Click Inline Delete Category */}
              <div className="border-t border-brand-primary/10 pt-4">
                {confirmDeleteId === activeCategory.id ? (
                  <div className="space-y-2.5 rounded-2xl border border-[#BE123C]/25 bg-[#FFF1F2] p-3.5">
                    <p className="text-xs font-semibold text-[#BE123C]">
                      Yakin hapus kategori &ldquo;{activeCategory.name}&rdquo;?
                    </p>
                    {activeCategory.expenseCount > 0 && (
                      <p className="text-[11px] text-[#9F1239]">
                        Kategori ini masih memiliki {activeCategory.expenseCount}{" "}
                        pengeluaran terkait dan dilindungi dari penghapusan.
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] flex-1 rounded-full border border-[#BE123C]/20 bg-white text-xs font-semibold text-ink-primary"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(activeCategory)}
                        className="min-h-[44px] flex-1 rounded-full bg-[#BE123C] text-xs font-semibold text-white hover:bg-[#9F1239]"
                      >
                        Ya, Hapus
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteId(activeCategory.id);
                      setFeedback(null);
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-brand-primary/10 text-xs font-semibold text-ink-secondary transition hover:border-[#BE123C]/30 hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus Kategori &ldquo;{activeCategory.name}&rdquo;</span>
                  </button>
                )}
              </div>

              {/* Bottom Sync Savings Goal CTA */}
              <button
                type="button"
                onClick={handleSyncSavingGoal}
                disabled={budgetSummary.totalAllocated <= 0}
                className="min-h-[44px] w-full rounded-full border border-brand-border-accent bg-brand-accent-tint px-4 text-xs font-semibold text-brand-accent-dark transition hover:bg-brand-accent-light/35 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Samakan Target Tabungan = Total Pagu
              </button>
            </>
          ) : (
            <p className="text-xs text-ink-secondary">
              Pilih atau tambahkan kategori untuk mengatur target dana.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
