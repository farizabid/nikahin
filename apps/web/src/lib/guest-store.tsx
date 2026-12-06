"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  GuestWorkspaceSnapshotSchema,
  BudgetCategorySchema,
  SavingEntrySchema,
  ExpenseSchema,
  VendorSummarySchema,
  VendorSurveyMediaSchema,
  ConceptStateSchema,
  OnboardingProfileSchema,
  NonNegativeIdrAmountSchema,
  PositiveIdrAmountSchema,
  SafeHttpUrlSchema,
  type BudgetCategory,
  type OnboardingProfile,
  type SavingEntry,
  type SavingSource,
  type Expense,
  type PaymentType,
  type VendorSummary,
  type VendorSurveyMedia,
  type VendorStatus,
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
import { authClient } from "./auth-client";
import {
  createRemoteBudgetCategory,
  createRemoteExpense,
  createRemoteSavingEntry,
  createRemoteVendor,
  deleteRemoteBudgetCategory,
  deleteRemoteExpense,
  deleteRemoteSavingEntry,
  getMyWedding,
  migrateGuestWorkspace,
  updateRemoteBudgetCategory,
  updateRemoteConcept,
  updateRemoteSavingGoal,
  updateRemoteVendor,
  type ExtendedConceptState,
  type RemoteWedding,
  type WorkspaceSnapshot,
} from "./api-client";
import { THEME_STORAGE_KEY, isValidThemePreset } from "./themes";
import { createLocalId, todayIsoDate } from "./utils";

export type { ExtendedConceptState, WorkspaceSnapshot };

const GUEST_STORAGE_KEY = "nikahin:guest:v2";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sanitizeReferenceLinks(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const valid: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const parsed = SafeHttpUrlSchema.safeParse(item);
    if (parsed.success && !valid.includes(parsed.data)) {
      valid.push(parsed.data);
      if (valid.length >= 20) break;
    }
  }
  return valid;
}

function sanitizeSurveyMedia(
  items: VendorSurveyMedia[] | undefined,
): VendorSurveyMedia[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const valid: VendorSurveyMedia[] = [];
  for (const item of items) {
    const parsed = VendorSurveyMediaSchema.safeParse(item);
    if (parsed.success) {
      valid.push(parsed.data);
      if (valid.length >= 5) break;
    }
  }
  return valid;
}

function inferMediaKindFromKey(key: string): {
  kind: "image" | "video" | "pdf";
  mimeType: string;
} {
  const lower = key.toLowerCase();
  if (lower.endsWith(".mp4")) return { kind: "video", mimeType: "video/mp4" };
  if (lower.endsWith(".webm")) return { kind: "video", mimeType: "video/webm" };
  if (lower.endsWith(".mov")) {
    return { kind: "video", mimeType: "video/quicktime" };
  }
  if (lower.endsWith(".pdf")) {
    return { kind: "pdf", mimeType: "application/pdf" };
  }
  if (lower.endsWith(".png")) return { kind: "image", mimeType: "image/png" };
  if (lower.endsWith(".webp")) return { kind: "image", mimeType: "image/webp" };
  return { kind: "image", mimeType: "image/jpeg" };
}

function syncVendorSurveyKeysNonBlocking(
  weddingId: string,
  vendorId: string,
  vendor: {
    category: string;
    quotedPrice: number;
    rating: number;
    notes: string;
  },
  surveyMedia: VendorSurveyMedia[],
): void {
  if (typeof fetch !== "function" || !UUID_REGEX.test(vendorId)) return;
  const attachmentKeys = surveyMedia
    .map((m) => m.storageKey)
    .filter((k): k is string => Boolean(k))
    .slice(0, 5);
  if (attachmentKeys.length === 0) return;

  void fetch(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/vendors/${encodeURIComponent(vendorId)}/surveys`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageName: vendor.category || "",
        quotedPrice: vendor.quotedPrice ?? null,
        pros: [],
        cons: [],
        rating: Math.max(1, Math.min(5, Math.round(vendor.rating || 4))),
        notes: vendor.notes || "",
        attachmentKeys,
      }),
    },
  ).catch(() => {
    // Non-blocking sync; keep optimistic state
  });
}

export interface WorkspaceUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export type WorkspaceMode = "guest" | "authenticated";

function createInitialSnapshot(): WorkspaceSnapshot {
  const migrationId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "11111111-2222-4333-8444-555555555555";

  return {
    version: 1,
    clientMigrationId: migrationId,
    profile: {
      partnerAName: "Pasangan A",
      partnerBName: "Pasangan B",
      targetDate: null,
      isDateUnsure: true,
      themeTitle: "",
    },
    savingGoalAmount: 100_000_000,
    savingEntries: [],
    budgetCategories: [
      { id: "cat_venue", name: "Venue & Dekorasi", allocatedAmount: 0 },
      { id: "cat_catering", name: "Katering", allocatedAmount: 0 },
      { id: "cat_mua", name: "Busana & MUA", allocatedAmount: 0 },
      { id: "cat_doc", name: "Dokumentasi", allocatedAmount: 0 },
      { id: "cat_souvenir", name: "Souvenir & Undangan", allocatedAmount: 0 },
      { id: "cat_other", name: "Lain-lain", allocatedAmount: 0 },
    ],
    expenses: [],
    vendors: [],
    concept: {
      themePreset: "navy-gold",
      themeTitle: "",
      guestEstimate: 0,
      styleNote: "",
      referenceLinks: [],
    },
  };
}

function remoteWeddingToSnapshot(
  wedding: RemoteWedding,
  fallbackMigrationId: string,
): WorkspaceSnapshot {
  const safeLinks = sanitizeReferenceLinks(wedding.concept?.referenceLinks);
  const categories = wedding.budgetCategories ?? [];
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const mappedVendors: VendorSummary[] = (wedding.vendors ?? []).map((v) => {
    const latestSurvey = v.surveys?.[0];
    const resolvedCategory =
      v.category ??
      (v.categoryId ? categoryNameById.get(v.categoryId) : undefined) ??
      "Vendor";
    const resolvedPrice =
      v.quotedPrice ?? latestSurvey?.quotedPrice ?? v.initialEstimate ?? 0;
    const resolvedRating = v.rating ?? latestSurvey?.rating ?? 4.5;
    const resolvedNotes = v.notes ?? latestSurvey?.notes ?? "";
    const rawAttachmentKeys =
      latestSurvey &&
      "attachmentKeys" in latestSurvey &&
      Array.isArray((latestSurvey as { attachmentKeys?: unknown }).attachmentKeys)
        ? ((latestSurvey as { attachmentKeys: unknown[] }).attachmentKeys.filter(
            (k): k is string => typeof k === "string" && k.length > 0,
          ) as string[])
        : [];
    const mappedSurveyMedia: VendorSurveyMedia[] = rawAttachmentKeys
      .slice(0, 5)
      .map((storageKey, idx) => {
        const inferred = inferMediaKindFromKey(storageKey);
        const fileName = storageKey.split("/").pop() ?? `lampiran-${idx + 1}`;
        return {
          id: `r2_${v.id}_${idx}`,
          name: fileName.slice(0, 200),
          kind: inferred.kind,
          mimeType: inferred.mimeType,
          sizeBytes: 1,
          storageKey,
        };
      });

    return {
      id: v.id,
      name: v.name,
      category: resolvedCategory,
      city: v.city ?? "",
      quotedPrice: Math.max(0, Math.round(resolvedPrice)),
      rating: Math.min(5, Math.max(0, resolvedRating)),
      status: v.status,
      notes: resolvedNotes,
      ...(v.photoUrl ? { photoUrl: v.photoUrl } : {}),
      ...(mappedSurveyMedia.length > 0
        ? { surveyMedia: mappedSurveyMedia }
        : {}),
    };
  });

  const themePreset = isValidThemePreset(wedding.concept?.themePreset ?? null)
    ? (wedding.concept.themePreset as ThemePreset)
    : "navy-gold";

  return {
    version: 1,
    clientMigrationId: fallbackMigrationId,
    profile: {
      partnerAName: wedding.profile.partnerAName,
      partnerBName: wedding.profile.partnerBName,
      targetDate: wedding.profile.targetDate,
      isDateUnsure: wedding.profile.isDateUnsure,
      themeTitle:
        wedding.profile.themeTitle ?? wedding.concept?.themeTitle ?? "",
    },
    savingGoalAmount: Math.max(1, wedding.savingGoalAmount || 100_000_000),
    savingEntries: wedding.savingEntries ?? [],
    budgetCategories: categories,
    expenses: wedding.expenses ?? [],
    vendors: mappedVendors,
    concept: {
      themePreset,
      themeTitle: wedding.concept?.themeTitle ?? "",
      guestEstimate: wedding.concept?.guestEstimate ?? 0,
      styleNote:
        wedding.concept?.styleNote ?? wedding.concept?.styleTradition ?? "",
      referenceLinks: safeLinks,
    },
  };
}

function readLocalGuestSnapshot(): {
  snapshot: WorkspaceSnapshot;
  hadStoredData: boolean;
} {
  const fallback = createInitialSnapshot();
  if (typeof window === "undefined") {
    return { snapshot: fallback, hadStoredData: false };
  }

  try {
    const storedRaw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);

    if (storedRaw) {
      const parsedJson: unknown = JSON.parse(storedRaw);
      const validated = GuestWorkspaceSnapshotSchema.safeParse(parsedJson);
      if (validated.success) {
        const rawConcept =
          parsedJson &&
          typeof parsedJson === "object" &&
          "concept" in parsedJson &&
          parsedJson.concept &&
          typeof parsedJson.concept === "object"
            ? (parsedJson.concept as { referenceLinks?: unknown })
            : null;
        const safeLinks = sanitizeReferenceLinks(rawConcept?.referenceLinks);

        const next: WorkspaceSnapshot = {
          ...validated.data,
          concept: {
            ...validated.data.concept,
            referenceLinks: safeLinks,
            ...(isValidThemePreset(storedTheme)
              ? { themePreset: storedTheme }
              : {}),
          },
        };
        return { snapshot: next, hadStoredData: true };
      }
    }

    if (isValidThemePreset(storedTheme)) {
      fallback.concept = { ...fallback.concept, themePreset: storedTheme };
    }
  } catch {
    // Fallback cleanly to default initial snapshot
  }

  return { snapshot: fallback, hadStoredData: false };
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
  surveyMedia?: VendorSurveyMedia[];
}

export interface GuestWorkspaceContextValue {
  snapshot: WorkspaceSnapshot;
  isHydrated: boolean;
  mode: WorkspaceMode;
  weddingId: string | null;
  memberCount: number;
  user: WorkspaceUser | null;
  isSyncing: boolean;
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
  deleteSavingEntry: (entryId: string) => { ok: boolean; error?: string };
  updateSavingGoal: (amount: number) => { ok: boolean; error?: string };
  addBudgetCategory: (input: {
    name: string;
    allocatedAmount: number;
  }) => { ok: boolean; error?: string };
  updateBudgetCategory: (
    catId: string,
    patch: { name?: string; allocatedAmount?: number },
  ) => { ok: boolean; error?: string };
  deleteBudgetCategory: (catId: string) => { ok: boolean; error?: string };
  addExpense: (input: AddExpenseInput) => { ok: boolean; error?: string };
  deleteExpense: (expenseId: string) => { ok: boolean; error?: string };
  addVendor: (input: AddVendorInput) => { ok: boolean; error?: string };
  updateVendorStatus: (vendorId: string, status: VendorStatus) => void;
  updateVendorMedia: (
    vendorId: string,
    surveyMedia: VendorSurveyMedia[],
  ) => void;
  updateConcept: (partial: Partial<ExtendedConceptState>) => void;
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
  refreshFromServer: () => Promise<void>;
  signOut: () => Promise<void>;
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
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(() =>
    createInitialSnapshot(),
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [mode, setMode] = useState<WorkspaceMode>("guest");
  const [weddingId, setWeddingId] = useState<string | null>(null);
  const [memberCount, setMemberCount] = useState<number>(1);
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeMilestone, setActiveMilestone] =
    useState<MilestoneThreshold | null>(null);

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const modeRef = useRef(mode);
  modeRef.current = mode;

  const weddingIdRef = useRef(weddingId);
  weddingIdRef.current = weddingId;

  const syncWithBackend = useCallback(
    async (opts?: { checkMilestone?: boolean; localSnapshot?: WorkspaceSnapshot }) => {
      setIsSyncing(true);
      try {
        const sessionRes = await authClient.getSession();
        const sessionUser = sessionRes?.data?.user ?? null;

        if (!sessionUser) {
          setUser(null);
          setMode("guest");
          setWeddingId(null);
          setMemberCount(1);
          return;
        }

        setUser({
          id: sessionUser.id,
          name: sessionUser.name,
          email: sessionUser.email,
          image: sessionUser.image,
        });

        let meRes = await getMyWedding();

        // Auto-migrate local guest snapshot if authenticated user has no wedding yet
        if (!meRes.wedding) {
          const candidate = opts?.localSnapshot ?? snapshotRef.current;
          try {
            const migrated = await migrateGuestWorkspace(candidate);
            if (
              migrated.weddingId &&
              candidate.concept.referenceLinks &&
              candidate.concept.referenceLinks.length > 0
            ) {
              await updateRemoteConcept(migrated.weddingId, {
                referenceLinks: candidate.concept.referenceLinks,
              }).catch(() => {});
            }
            meRes = await getMyWedding();
            if (meRes.wedding && typeof window !== "undefined") {
              try {
                window.localStorage.removeItem(GUEST_STORAGE_KEY);
              } catch {
                // Ignore storage errors
              }
            }
          } catch {
            // Stay gracefully in guest mode if migration fails (e.g. DB not configured)
            setMode("guest");
            setWeddingId(null);
            return;
          }
        }

        if (meRes.wedding) {
          const prevPercent = calculateSavingsSummary(
            snapshotRef.current.savingGoalAmount,
            snapshotRef.current.savingEntries,
          ).progressPercent;

          const remoteSnapshot = remoteWeddingToSnapshot(
            meRes.wedding,
            snapshotRef.current.clientMigrationId,
          );

          setSnapshot(remoteSnapshot);
          setWeddingId(meRes.wedding.id);
          setMemberCount(Math.max(1, meRes.wedding.memberCount ?? 1));
          setMode("authenticated");

          if (typeof document !== "undefined") {
            document.documentElement.dataset.theme =
              remoteSnapshot.concept.themePreset;
            try {
              window.localStorage.setItem(
                THEME_STORAGE_KEY,
                remoteSnapshot.concept.themePreset,
              );
            } catch {
              // Ignore storage errors
            }
          }

          if (opts?.checkMilestone) {
            const nextPercent = calculateSavingsSummary(
              remoteSnapshot.savingGoalAmount,
              remoteSnapshot.savingEntries,
            ).progressPercent;
            const crossed = detectCrossedMilestone(prevPercent, nextPercent);
            if (crossed !== null) {
              setActiveMilestone(crossed);
            }
          }
        }
      } catch {
        // Backend/DB unavailable — remain smoothly in Guest Mode with zero errors
      } finally {
        setIsSyncing(false);
      }
    },
    [],
  );

  // Hydrate safely from localStorage on client mount, then check Better Auth session
  useEffect(() => {
    const { snapshot: localSnap } = readLocalGuestSnapshot();
    setSnapshot(localSnap);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = localSnap.concept.themePreset;
    }
    setIsHydrated(true);

    void syncWithBackend({ localSnapshot: localSnap });
  }, [syncWithBackend]);

  // Persist snapshot changes to localStorage only in Guest Mode after hydration
  useEffect(() => {
    if (!isHydrated) return;
    try {
      if (mode === "guest") {
        window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(snapshot));
      }
      window.localStorage.setItem(
        THEME_STORAGE_KEY,
        snapshot.concept.themePreset,
      );
    } catch {
      // Ignore storage errors
    }
  }, [snapshot, isHydrated, mode]);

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
      const localId = createLocalId("sav");
      const candidate: SavingEntry = {
        id: localId,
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

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        const activeWeddingId = weddingIdRef.current;
        void createRemoteSavingEntry(activeWeddingId, {
          amount: validated.data.amount,
          source: validated.data.source,
          entryDate: validated.data.entryDate,
          note: validated.data.note,
        })
          .then((res) => {
            const serverId = res.entry?.id ?? res.id;
            if (serverId && serverId !== localId) {
              setSnapshot((prev) => ({
                ...prev,
                savingEntries: prev.savingEntries.map((item) =>
                  item.id === localId ? { ...item, id: serverId } : item,
                ),
              }));
            }
          })
          .catch(() => {
            // Keep optimistic UI without crashing
          });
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

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        void updateRemoteSavingGoal(weddingIdRef.current, validated.data).catch(
          () => {
            // Keep optimistic state
          },
        );
      }

      return { ok: true };
    },
    [],
  );

  const addExpense = useCallback(
    (input: AddExpenseInput): { ok: boolean; error?: string } => {
      const localId = createLocalId("exp");
      const candidate: Expense = {
        id: localId,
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

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        void createRemoteExpense(weddingIdRef.current, {
          categoryId: validated.data.categoryId,
          title: validated.data.title,
          amount: validated.data.amount,
          paymentType: validated.data.paymentType,
          expenseDate: validated.data.expenseDate,
          note: validated.data.note,
        })
          .then((res) => {
            const serverId = res.expense?.id ?? res.id;
            if (serverId && serverId !== localId) {
              setSnapshot((prev) => ({
                ...prev,
                expenses: prev.expenses.map((item) =>
                  item.id === localId ? { ...item, id: serverId } : item,
                ),
              }));
            }
          })
          .catch(() => {
            // Keep optimistic state
          });
      }

      return { ok: true };
    },
    [],
  );

  const deleteSavingEntry = useCallback(
    (entryId: string): { ok: boolean; error?: string } => {
      if (!entryId) return { ok: false, error: "ID setoran tidak valid." };
      setSnapshot((prev) => ({
        ...prev,
        savingEntries: prev.savingEntries.filter((e) => e.id !== entryId),
      }));
      if (
        modeRef.current === "authenticated" &&
        weddingIdRef.current &&
        UUID_REGEX.test(entryId)
      ) {
        void deleteRemoteSavingEntry(weddingIdRef.current, entryId).catch(() => {
          // Non-blocking sync
        });
      }
      return { ok: true };
    },
    [],
  );

  const addBudgetCategory = useCallback(
    (input: {
      name: string;
      allocatedAmount: number;
    }): { ok: boolean; error?: string } => {
      const localId = createLocalId("cat");
      const candidate: BudgetCategory = {
        id: localId,
        name: input.name.trim(),
        allocatedAmount: Math.max(0, Math.round(input.allocatedAmount)),
      };
      const validated = BudgetCategorySchema.safeParse(candidate);
      if (!validated.success) {
        return {
          ok: false,
          error:
            validated.error.issues[0]?.message ?? "Kategori budget tidak valid",
        };
      }
      const duplicate = snapshotRef.current.budgetCategories.some(
        (c) => c.name.toLowerCase() === validated.data.name.toLowerCase(),
      );
      if (duplicate) {
        return { ok: false, error: "Nama kategori budget sudah ada." };
      }

      setSnapshot((prev) => ({
        ...prev,
        budgetCategories: [...prev.budgetCategories, validated.data],
      }));

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        void createRemoteBudgetCategory(weddingIdRef.current, {
          name: validated.data.name,
          allocatedAmount: validated.data.allocatedAmount,
        })
          .then((res) => {
            const serverId = res.category?.id ?? res.id;
            if (serverId && serverId !== localId) {
              setSnapshot((prev) => ({
                ...prev,
                budgetCategories: prev.budgetCategories.map((c) =>
                  c.id === localId ? { ...c, id: serverId } : c,
                ),
                expenses: prev.expenses.map((e) =>
                  e.categoryId === localId ? { ...e, categoryId: serverId } : e,
                ),
              }));
            }
          })
          .catch(() => {
            // Keep optimistic state
          });
      }

      return { ok: true };
    },
    [],
  );

  const updateBudgetCategory = useCallback(
    (
      catId: string,
      patch: { name?: string; allocatedAmount?: number },
    ): { ok: boolean; error?: string } => {
      const existing = snapshotRef.current.budgetCategories.find(
        (c) => c.id === catId,
      );
      if (!existing) {
        return { ok: false, error: "Kategori budget tidak ditemukan." };
      }

      const nextName =
        patch.name !== undefined ? patch.name.trim() : existing.name;
      const nextAllocated =
        patch.allocatedAmount !== undefined
          ? Math.round(patch.allocatedAmount)
          : existing.allocatedAmount;

      if (!nextName) {
        return { ok: false, error: "Nama kategori tidak boleh kosong." };
      }
      const parsedAmount = NonNegativeIdrAmountSchema.safeParse(nextAllocated);
      if (!parsedAmount.success) {
        return {
          ok: false,
          error:
            parsedAmount.error.issues[0]?.message ??
            "Target dana harus bilangan bulat >= Rp 0.",
        };
      }

      setSnapshot((prev) => ({
        ...prev,
        budgetCategories: prev.budgetCategories.map((c) =>
          c.id === catId
            ? { ...c, name: nextName, allocatedAmount: parsedAmount.data }
            : c,
        ),
      }));

      if (
        modeRef.current === "authenticated" &&
        weddingIdRef.current &&
        UUID_REGEX.test(catId)
      ) {
        void updateRemoteBudgetCategory(weddingIdRef.current, catId, {
          name: nextName,
          allocatedAmount: parsedAmount.data,
        }).catch(() => {
          // Keep optimistic state
        });
      }

      return { ok: true };
    },
    [],
  );

  const deleteBudgetCategory = useCallback(
    (catId: string): { ok: boolean; error?: string } => {
      const hasExpenses = snapshotRef.current.expenses.some(
        (e) => e.categoryId === catId,
      );
      if (hasExpenses) {
        return {
          ok: false,
          error:
            "Kategori masih memiliki pengeluaran terkait. Hapus atau pindahkan pengeluarannya dulu.",
        };
      }

      setSnapshot((prev) => ({
        ...prev,
        budgetCategories: prev.budgetCategories.filter((c) => c.id !== catId),
      }));

      if (
        modeRef.current === "authenticated" &&
        weddingIdRef.current &&
        UUID_REGEX.test(catId)
      ) {
        void deleteRemoteBudgetCategory(weddingIdRef.current, catId).catch(
          () => {
            // Non-blocking sync
          },
        );
      }

      return { ok: true };
    },
    [],
  );

  const deleteExpense = useCallback(
    (expenseId: string): { ok: boolean; error?: string } => {
      if (!expenseId) return { ok: false, error: "ID pengeluaran tidak valid." };
      setSnapshot((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
      }));
      if (
        modeRef.current === "authenticated" &&
        weddingIdRef.current &&
        UUID_REGEX.test(expenseId)
      ) {
        void deleteRemoteExpense(weddingIdRef.current, expenseId).catch(() => {
          // Non-blocking sync
        });
      }
      return { ok: true };
    },
    [],
  );

  const addVendor = useCallback(
    (input: AddVendorInput): { ok: boolean; error?: string } => {
      const localId = createLocalId("ven");
      const safeMedia = sanitizeSurveyMedia(input.surveyMedia);
      const firstImageUrl = safeMedia.find(
        (m) => m.kind === "image" && Boolean(m.url),
      )?.url;
      const resolvedPhotoUrl = input.photoUrl?.trim() || firstImageUrl;

      const candidate: VendorSummary = {
        id: localId,
        name: input.name.trim(),
        category: input.category.trim() || "Venue & Gedung",
        city: (input.city ?? "").trim(),
        quotedPrice: Math.max(0, Math.round(input.quotedPrice)),
        rating: Math.min(5, Math.max(0, input.rating ?? 4.5)),
        status: input.status ?? "to_survey",
        notes: (input.notes ?? "").trim(),
        ...(resolvedPhotoUrl ? { photoUrl: resolvedPhotoUrl } : {}),
        ...(safeMedia.length > 0 ? { surveyMedia: safeMedia } : {}),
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

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        const activeWeddingId = weddingIdRef.current;
        const matchedCat = snapshotRef.current.budgetCategories.find(
          (c) =>
            c.name.toLowerCase() === validated.data.category.toLowerCase(),
        );
        const validCategoryId =
          matchedCat && UUID_REGEX.test(matchedCat.id) ? matchedCat.id : null;

        void createRemoteVendor(activeWeddingId, {
          categoryId: validCategoryId,
          name: validated.data.name,
          city: validated.data.city,
          initialEstimate: validated.data.quotedPrice,
          status: validated.data.status,
        })
          .then((res) => {
            const serverId = res.vendor?.id ?? res.id;
            if (serverId && serverId !== localId) {
              setSnapshot((prev) => ({
                ...prev,
                vendors: prev.vendors.map((item) =>
                  item.id === localId ? { ...item, id: serverId } : item,
                ),
              }));
            }
            if (serverId && safeMedia.length > 0) {
              syncVendorSurveyKeysNonBlocking(
                activeWeddingId,
                serverId,
                validated.data,
                safeMedia,
              );
            }
          })
          .catch(() => {
            // Keep optimistic state
          });
      }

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

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        void updateRemoteVendor(weddingIdRef.current, vendorId, {
          status,
        }).catch(() => {
          // Keep optimistic state
        });
      }
    },
    [],
  );

  const updateVendorMedia = useCallback(
    (vendorId: string, surveyMedia: VendorSurveyMedia[]) => {
      const safeMedia = sanitizeSurveyMedia(surveyMedia);
      const targetVendor = snapshotRef.current.vendors.find(
        (v) => v.id === vendorId,
      );

      setSnapshot((prev) => ({
        ...prev,
        vendors: prev.vendors.map((v) => {
          if (v.id !== vendorId) return v;
          const nextVendor: VendorSummary = { ...v };
          if (safeMedia.length > 0) {
            nextVendor.surveyMedia = safeMedia;
          } else {
            delete nextVendor.surveyMedia;
          }
          return nextVendor;
        }),
      }));

      if (
        modeRef.current === "authenticated" &&
        weddingIdRef.current &&
        targetVendor
      ) {
        syncVendorSurveyKeysNonBlocking(
          weddingIdRef.current,
          vendorId,
          targetVendor,
          safeMedia,
        );
      }
    },
    [],
  );

  const updateConcept = useCallback((partial: Partial<ExtendedConceptState>) => {
    setSnapshot((prev) => {
      const mergedBase = {
        themePreset: partial.themePreset ?? prev.concept.themePreset,
        themeTitle: partial.themeTitle ?? prev.concept.themeTitle,
        guestEstimate: partial.guestEstimate ?? prev.concept.guestEstimate,
        styleNote: partial.styleNote ?? prev.concept.styleNote,
      };
      const validated = ConceptStateSchema.safeParse(mergedBase);
      if (!validated.success) return prev;

      const nextLinks =
        partial.referenceLinks !== undefined
          ? sanitizeReferenceLinks(partial.referenceLinks)
          : prev.concept.referenceLinks ?? [];

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        void updateRemoteConcept(weddingIdRef.current, {
          ...partial,
          ...(partial.referenceLinks !== undefined
            ? { referenceLinks: nextLinks }
            : {}),
        }).catch(() => {
          // Keep optimistic state
        });
      }

      return {
        ...prev,
        concept: {
          ...validated.data,
          referenceLinks: nextLinks,
        },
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

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        void updateRemoteConcept(weddingIdRef.current, {
          themePreset: preset,
        }).catch(() => {
          // Keep optimistic state
        });
      }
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

  const refreshFromServer = useCallback(async () => {
    await syncWithBackend({ checkMilestone: true });
  }, [syncWithBackend]);

  const signOut = useCallback(async () => {
    try {
      await authClient.signOut();
    } catch {
      // Ignore signOut transport errors
    }
    setUser(null);
    setMode("guest");
    setWeddingId(null);
    setMemberCount(1);
    const { snapshot: localSnap } = readLocalGuestSnapshot();
    setSnapshot(localSnap);
    applyThemeToDom(localSnap.concept.themePreset);
  }, []);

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
      mode,
      weddingId,
      memberCount,
      user,
      isSyncing,
      savingsSummary,
      budgetSummary,
      activeMilestone,
      dismissMilestone,
      updateProfile,
      addSavingEntry,
      deleteSavingEntry,
      updateSavingGoal,
      addBudgetCategory,
      updateBudgetCategory,
      deleteBudgetCategory,
      addExpense,
      deleteExpense,
      addVendor,
      updateVendorStatus,
      updateVendorMedia,
      updateConcept,
      setThemePreset,
      applyAiDraft,
      refreshFromServer,
      signOut,
      resetDemoData,
    }),
    [
      snapshot,
      isHydrated,
      mode,
      weddingId,
      memberCount,
      user,
      isSyncing,
      savingsSummary,
      budgetSummary,
      activeMilestone,
      dismissMilestone,
      updateProfile,
      addSavingEntry,
      deleteSavingEntry,
      updateSavingGoal,
      addBudgetCategory,
      updateBudgetCategory,
      deleteBudgetCategory,
      addExpense,
      deleteExpense,
      addVendor,
      updateVendorStatus,
      updateVendorMedia,
      updateConcept,
      setThemePreset,
      applyAiDraft,
      refreshFromServer,
      signOut,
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
