"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  GuestWorkspaceSnapshotSchema,
  SavingEntrySchema,
  ExpenseSchema,
  VendorSummarySchema,
  ConceptStateSchema,
  OnboardingProfileSchema,
  PositiveIdrAmountSchema,
  type GuestWorkspaceSnapshot,
  type OnboardingProfile,
  type SavingEntry,
  type SavingSource,
  type Expense,
  type PaymentType,
  type VendorSummary,
  type VendorStatus,
  type ConceptState,
  type ThemePreset,
  type AiActionDraft,
} from "@repo/validation";
import {
  calculateBudgetSummary,
  calculateSavingsSummary,
  detectCrossedMilestone,
  type BudgetSummary,
  type MilestoneThreshold,
  type SavingsSummary,
} from "@repo/domain";
import {
  THEME_STORAGE_KEY,
  isValidThemePreset,
} from "./themes";
import { createLocalId, todayIsoDate } from "./utils";

const GUEST_STORAGE_KEY = "nikahin:guest:v1";

function createInitialSnapshot(): GuestWorkspaceSnapshot {
  const migrationId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "11111111-2222-4333-8444-555555555555";

  return {
    version: 1,
    clientMigrationId: migrationId,
    profile: {
      partnerAName: "Raka",
      partnerBName: "Nadia",
      targetDate: "2027-08-14",
      isDateUnsure: false,
      themeTitle: "Intimate Garden & Modern Javanese",
    },
    savingGoalAmount: 200_000_000,
    savingEntries: [
      {
        id: "sav_01",
        amount: 45_000_000,
        source: "joint",
        entryDate: "2026-07-10",
        note: "Dana awal tabungan bersama",
      },
      {
        id: "sav_02",
        amount: 32_000_000,
        source: "partner_a",
        entryDate: "2026-08-15",
        note: "Bonus proyek Q3",
      },
      {
        id: "sav_03",
        amount: 29_000_000,
        source: "partner_b",
        entryDate: "2026-09-20",
        note: "Setoran rutin & deposito cair",
      },
      {
        id: "sav_04",
        amount: 22_000_000,
        source: "joint",
        entryDate: "2026-10-25",
        note: "Setoran bulanan Oktober",
      },
      {
        id: "sav_05",
        amount: 18_000_000,
        source: "joint",
        entryDate: "2026-11-28",
        note: "Setoran bulanan November",
      },
    ],
    budgetCategories: [
      { id: "cat_venue", name: "Venue & Gedung", allocatedAmount: 70_000_000 },
      { id: "cat_catering", name: "Katering", allocatedAmount: 65_000_000 },
      { id: "cat_decor", name: "Dekorasi", allocatedAmount: 35_000_000 },
      { id: "cat_mua", name: "MUA & Busana", allocatedAmount: 30_000_000 },
    ],
    expenses: [
      {
        id: "exp_01",
        categoryId: "cat_venue",
        title: "DP Kunci Tanggal Pendopo Senja",
        amount: 35_000_000,
        paymentType: "dp",
        expenseDate: "2026-10-12",
        note: "Sudah termasuk ruang akad pagi",
      },
      {
        id: "exp_02",
        categoryId: "cat_catering",
        title: "DP Katering 250 Pax",
        amount: 25_000_000,
        paymentType: "dp",
        expenseDate: "2026-11-04",
        note: "Test food kedua minggu depan",
      },
      {
        id: "exp_03",
        categoryId: "cat_decor",
        title: "Booking Pelaminan & Melati Segar",
        amount: 14_000_000,
        paymentType: "dp",
        expenseDate: "2026-11-18",
        note: "Konsep putih melati & ranting emas",
      },
      {
        id: "exp_04",
        categoryId: "cat_mua",
        title: "DP Kebaya Akad & Beskap",
        amount: 12_000_000,
        paymentType: "dp",
        expenseDate: "2026-11-26",
        note: "Fitting pertama bulan depan",
      },
    ],
    vendors: [
      {
        id: "ven_01",
        name: "Villa Pendopo Senja",
        category: "Venue & Gedung",
        city: "Bandung",
        quotedPrice: 68_000_000,
        rating: 4.9,
        status: "shortlist",
        notes: "Taman luas, pencahayaan golden hour sangat cantik, parkir nyaman.",
        photoUrl: "/assets/home/venue-villa.jpg",
      },
      {
        id: "ven_02",
        name: "Glasshouse Pavilion",
        category: "Venue & Gedung",
        city: "Jakarta Selatan",
        quotedPrice: 74_000_000,
        rating: 4.8,
        status: "surveyed",
        notes: "Indoor kaca penuh AC — aman dari hujan, atmosfer hangat modern.",
        photoUrl: "/assets/home/venue-glasshouse.jpg",
      },
      {
        id: "ven_03",
        name: "Rasa Nusantara Catering",
        category: "Katering",
        city: "Jakarta",
        quotedPrice: 62_000_000,
        rating: 4.7,
        status: "deal",
        notes: "Menu tradisional & stall gubukan lengkap, rasa konsisten saat test food.",
      },
      {
        id: "ven_04",
        name: "Atelier Kirana Kebaya",
        category: "MUA & Busana",
        city: "Bandung",
        quotedPrice: 26_500_000,
        rating: 4.9,
        status: "scheduled",
        notes: "Jadwal fitting kebaya brokat putih & beskap navy minggu depan.",
      },
    ],
    concept: {
      themePreset: "navy-gold",
      themeTitle: "Intimate Garden & Modern Javanese",
      guestEstimate: 250,
      styleNote:
        "Atmosfer putih melati dengan aksen emas champagne lembut, pencahayaan hangat saat senja, dan alur akad-resepsi yang akrab bagi keluarga.",
    },
  };
}

export interface AddSavingInput {
  amount: number;
  source: SavingSource;
  entryDate?: string;
  note?: string;
}

export interface AddExpenseInput {
  categoryId: string;
  title: string;
  amount: number;
  paymentType: PaymentType;
  expenseDate?: string;
  note?: string;
}

export interface AddVendorInput {
  name: string;
  category: string;
  city?: string;
  quotedPrice: number;
  rating?: number;
  status?: VendorStatus;
  notes?: string;
  photoUrl?: string;
}

export interface GuestWorkspaceContextValue {
  snapshot: GuestWorkspaceSnapshot;
  isHydrated: boolean;
  savingsSummary: SavingsSummary;
  budgetSummary: BudgetSummary;
  activeMilestone: MilestoneThreshold | null;
  dismissMilestone: () => void;
  updateProfile: (profile: Partial<OnboardingProfile>) => void;
  addSavingEntry: (input: AddSavingInput) => {
    ok: boolean;
    crossedMilestone: MilestoneThreshold | null;
    error?: string;
  };
  updateSavingGoal: (amount: number) => { ok: boolean; error?: string };
  addExpense: (input: AddExpenseInput) => { ok: boolean; error?: string };
  addVendor: (input: AddVendorInput) => { ok: boolean; error?: string };
  updateVendorStatus: (vendorId: string, status: VendorStatus) => void;
  updateConcept: (partial: Partial<ConceptState>) => void;
  setThemePreset: (
    preset: ThemePreset,
    clientX?: number,
    clientY?: number,
  ) => void;
  applyAiDraft: (draft: AiActionDraft) => {
    ok: boolean;
    summary: string;
    crossedMilestone: MilestoneThreshold | null;
  };
  resetDemoData: () => void;
}

const GuestWorkspaceContext = createContext<GuestWorkspaceContextValue | null>(
  null,
);

function applyThemeToDom(
  preset: ThemePreset,
  clientX?: number,
  clientY?: number,
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const commit = () => {
    root.dataset.theme = preset;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preset);
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  };

  if (clientX !== undefined && clientY !== undefined) {
    root.style.setProperty("--ripple-x", `${Math.round(clientX)}px`);
    root.style.setProperty("--ripple-y", `${Math.round(clientY)}px`);
  } else {
    root.style.setProperty("--ripple-x", "50%");
    root.style.setProperty("--ripple-y", "50%");
  }

  if (!reducedMotion && typeof document.startViewTransition === "function") {
    try {
      document.startViewTransition(commit);
      return;
    } catch {
      // Fallback to immediate commit if View Transition is unavailable
    }
  }

  commit();
}

export function GuestWorkspaceProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<GuestWorkspaceSnapshot>(() =>
    createInitialSnapshot(),
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeMilestone, setActiveMilestone] =
    useState<MilestoneThreshold | null>(null);

  // Hydrate safely from localStorage on client mount
  useEffect(() => {
    try {
      const storedRaw = window.localStorage.getItem(GUEST_STORAGE_KEY);
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);

      if (storedRaw) {
        const parsedJson: unknown = JSON.parse(storedRaw);
        const validated = GuestWorkspaceSnapshotSchema.safeParse(parsedJson);
        if (validated.success) {
          const next = validated.data;
          if (isValidThemePreset(storedTheme)) {
            next.concept = { ...next.concept, themePreset: storedTheme };
          }
          setSnapshot(next);
          document.documentElement.dataset.theme = next.concept.themePreset;
          setIsHydrated(true);
          return;
        }
      }

      if (isValidThemePreset(storedTheme)) {
        setSnapshot((prev) => ({
          ...prev,
          concept: { ...prev.concept, themePreset: storedTheme },
        }));
        document.documentElement.dataset.theme = storedTheme;
      }
    } catch {
      // Fallback cleanly to default initial snapshot
    }
    setIsHydrated(true);
  }, []);

  // Persist snapshot changes to localStorage after hydration
  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(snapshot));
      window.localStorage.setItem(
        THEME_STORAGE_KEY,
        snapshot.concept.themePreset,
      );
    } catch {
      // Ignore storage errors
    }
  }, [snapshot, isHydrated]);

  // Auto-dismiss milestone celebration after 4.2s
  useEffect(() => {
    if (activeMilestone === null) return;
    const timer = window.setTimeout(() => {
      setActiveMilestone(null);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [activeMilestone]);

  const savingsSummary = useMemo(
    () =>
      calculateSavingsSummary(snapshot.savingGoalAmount, snapshot.savingEntries),
    [snapshot.savingGoalAmount, snapshot.savingEntries],
  );

  const budgetSummary = useMemo(
    () =>
      calculateBudgetSummary(snapshot.budgetCategories, snapshot.expenses),
    [snapshot.budgetCategories, snapshot.expenses],
  );

  const dismissMilestone = useCallback(() => {
    setActiveMilestone(null);
  }, []);

  const updateProfile = useCallback((partial: Partial<OnboardingProfile>) => {
    setSnapshot((prev) => {
      const merged = { ...prev.profile, ...partial };
      const validated = OnboardingProfileSchema.safeParse(merged);
      if (!validated.success) return prev;
      return {
        ...prev,
        profile: validated.data,
        concept: validated.data.themeTitle
          ? { ...prev.concept, themeTitle: validated.data.themeTitle }
          : prev.concept,
      };
    });
  }, []);

  const addSavingEntry = useCallback(
    (
      input: AddSavingInput,
    ): {
      ok: boolean;
      crossedMilestone: MilestoneThreshold | null;
      error?: string;
    } => {
      const candidate: SavingEntry = {
        id: createLocalId("sav"),
        amount: Math.round(input.amount),
        source: input.source,
        entryDate: input.entryDate ?? todayIsoDate(),
        note: (input.note ?? "").trim() || "Setoran tabungan pernikahan",
      };

      const validated = SavingEntrySchema.safeParse(candidate);
      if (!validated.success) {
        return {
          ok: false,
          crossedMilestone: null,
          error:
            validated.error.issues[0]?.message ?? "Nominal setoran tidak valid",
        };
      }

      const prevPercent = calculateSavingsSummary(
        snapshot.savingGoalAmount,
        snapshot.savingEntries,
      ).progressPercent;
      const nextEntries = [validated.data, ...snapshot.savingEntries];
      const nextPercent = calculateSavingsSummary(
        snapshot.savingGoalAmount,
        nextEntries,
      ).progressPercent;
      const crossed = detectCrossedMilestone(prevPercent, nextPercent);

      setSnapshot((prev) => ({
        ...prev,
        savingEntries: [validated.data, ...prev.savingEntries],
      }));

      if (crossed !== null) {
        setActiveMilestone(crossed);
      }

      return { ok: true, crossedMilestone: crossed };
    },
    [snapshot.savingGoalAmount, snapshot.savingEntries],
  );

  const updateSavingGoal = useCallback(
    (amount: number): { ok: boolean; error?: string } => {
      const validated = PositiveIdrAmountSchema.safeParse(Math.round(amount));
      if (!validated.success) {
        return {
          ok: false,
          error: validated.error.issues[0]?.message ?? "Target tidak valid",
        };
      }
      setSnapshot((prev) => ({
        ...prev,
        savingGoalAmount: validated.data,
      }));
      return { ok: true };
    },
    [],
  );

  const addExpense = useCallback(
    (input: AddExpenseInput): { ok: boolean; error?: string } => {
      const candidate: Expense = {
        id: createLocalId("exp"),
        categoryId: input.categoryId,
        title: input.title.trim(),
        amount: Math.round(input.amount),
        paymentType: input.paymentType,
        expenseDate: input.expenseDate ?? todayIsoDate(),
        note: (input.note ?? "").trim(),
      };
      const validated = ExpenseSchema.safeParse(candidate);
      if (!validated.success) {
        return {
          ok: false,
          error:
            validated.error.issues[0]?.message ?? "Data pengeluaran tidak valid",
        };
      }
      setSnapshot((prev) => ({
        ...prev,
        expenses: [validated.data, ...prev.expenses],
      }));
      return { ok: true };
    },
    [],
  );

  const addVendor = useCallback(
    (input: AddVendorInput): { ok: boolean; error?: string } => {
      const candidate: VendorSummary = {
        id: createLocalId("ven"),
        name: input.name.trim(),
        category: input.category.trim() || "Venue & Gedung",
        city: (input.city ?? "").trim(),
        quotedPrice: Math.max(0, Math.round(input.quotedPrice)),
        rating: Math.min(5, Math.max(0, input.rating ?? 4.5)),
        status: input.status ?? "to_survey",
        notes: (input.notes ?? "").trim(),
        ...(input.photoUrl ? { photoUrl: input.photoUrl } : {}),
      };
      const validated = VendorSummarySchema.safeParse(candidate);
      if (!validated.success) {
        return {
          ok: false,
          error: validated.error.issues[0]?.message ?? "Data vendor tidak valid",
        };
      }
      setSnapshot((prev) => ({
        ...prev,
        vendors: [validated.data, ...prev.vendors],
      }));
      return { ok: true };
    },
    [],
  );

  const updateVendorStatus = useCallback(
    (vendorId: string, status: VendorStatus) => {
      setSnapshot((prev) => ({
        ...prev,
        vendors: prev.vendors.map((v) =>
          v.id === vendorId ? { ...v, status } : v,
        ),
      }));
    },
    [],
  );

  const updateConcept = useCallback((partial: Partial<ConceptState>) => {
    setSnapshot((prev) => {
      const merged = { ...prev.concept, ...partial };
      const validated = ConceptStateSchema.safeParse(merged);
      if (!validated.success) return prev;
      return {
        ...prev,
        concept: validated.data,
      };
    });
  }, []);

  const setThemePreset = useCallback(
    (preset: ThemePreset, clientX?: number, clientY?: number) => {
      if (!isValidThemePreset(preset)) return;
      applyThemeToDom(preset, clientX, clientY);
      setSnapshot((prev) => ({
        ...prev,
        concept: { ...prev.concept, themePreset: preset },
      }));
    },
    [],
  );

  const applyAiDraft = useCallback(
    (
      draft: AiActionDraft,
    ): {
      ok: boolean;
      summary: string;
      crossedMilestone: MilestoneThreshold | null;
    } => {
      switch (draft.actionType) {
        case "create_saving": {
          const res = addSavingEntry({
            amount: draft.payload.amount,
            source: draft.payload.source,
            entryDate: draft.payload.entryDate,
            note: draft.payload.note,
          });
          return {
            ok: res.ok,
            summary: res.ok
              ? "Setoran tabungan berhasil dicatat!"
              : res.error ?? "Gagal mencatat tabungan.",
            crossedMilestone: res.crossedMilestone,
          };
        }
        case "create_expense": {
          const matchedCategory =
            snapshot.budgetCategories.find(
              (c) => c.id === draft.payload.categoryId,
            ) ??
            snapshot.budgetCategories.find((c) =>
              draft.payload.categoryName
                ? c.name
                    .toLowerCase()
                    .includes(draft.payload.categoryName.toLowerCase())
                : false,
            ) ??
            snapshot.budgetCategories[0];

          const res = addExpense({
            categoryId: matchedCategory?.id ?? "cat_venue",
            title: draft.payload.title,
            amount: draft.payload.amount,
            paymentType: draft.payload.paymentType,
            expenseDate: draft.payload.expenseDate,
            note: draft.payload.note,
          });
          return {
            ok: res.ok,
            summary: res.ok
              ? "Pengeluaran berhasil dicatat ke budget!"
              : res.error ?? "Gagal mencatat pengeluaran.",
            crossedMilestone: null,
          };
        }
        case "create_vendor": {
          const res = addVendor({
            name: draft.payload.name,
            category: draft.payload.category,
            city: draft.payload.city,
            quotedPrice: draft.payload.quotedPrice,
            status: draft.payload.status,
            notes: draft.payload.notes,
          });
          return {
            ok: res.ok,
            summary: res.ok
              ? "Vendor baru berhasil masuk daftar survey!"
              : res.error ?? "Gagal menyimpan vendor.",
            crossedMilestone: null,
          };
        }
        case "update_concept": {
          if (draft.payload.themePreset) {
            setThemePreset(draft.payload.themePreset);
          }
          updateConcept({
            ...(draft.payload.themePreset
              ? { themePreset: draft.payload.themePreset }
              : {}),
            ...(draft.payload.themeTitle
              ? { themeTitle: draft.payload.themeTitle }
              : {}),
            ...(draft.payload.guestEstimate !== undefined
              ? { guestEstimate: draft.payload.guestEstimate }
              : {}),
            ...(draft.payload.styleNote
              ? { styleNote: draft.payload.styleNote }
              : {}),
          });
          return {
            ok: true,
            summary: "Konsep pernikahan berhasil diperbarui!",
            crossedMilestone: null,
          };
        }
      }
    },
    [
      addExpense,
      addSavingEntry,
      addVendor,
      setThemePreset,
      snapshot.budgetCategories,
      updateConcept,
    ],
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSnapshot();
    setSnapshot(fresh);
    applyThemeToDom(fresh.concept.themePreset);
    setActiveMilestone(null);
  }, []);

  const value = useMemo<GuestWorkspaceContextValue>(
    () => ({
      snapshot,
      isHydrated,
      savingsSummary,
      budgetSummary,
      activeMilestone,
      dismissMilestone,
      updateProfile,
      addSavingEntry,
      updateSavingGoal,
      addExpense,
      addVendor,
      updateVendorStatus,
      updateConcept,
      setThemePreset,
      applyAiDraft,
      resetDemoData,
    }),
    [
      snapshot,
      isHydrated,
      savingsSummary,
      budgetSummary,
      activeMilestone,
      dismissMilestone,
      updateProfile,
      addSavingEntry,
      updateSavingGoal,
      addExpense,
      addVendor,
      updateVendorStatus,
      updateConcept,
      setThemePreset,
      applyAiDraft,
      resetDemoData,
    ],
  );

  return (
    <GuestWorkspaceContext.Provider value={value}>
      {children}
    </GuestWorkspaceContext.Provider>
  );
}

export function useGuestWorkspace(): GuestWorkspaceContextValue {
  const ctx = useContext(GuestWorkspaceContext);
  if (!ctx) {
    throw new Error(
      "useGuestWorkspace must be used inside GuestWorkspaceProvider",
    );
  }
  return ctx;
}
