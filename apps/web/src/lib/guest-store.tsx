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
  createRemoteVendorSurvey,
  deleteRemoteBudgetCategory,
  deleteRemoteExpense,
  deleteRemoteSavingEntry,
  deleteRemoteVendor,
  getMyWedding,
  migrateGuestWorkspace,
  updateRemoteBudgetCategory,
  updateRemoteConcept,
  updateRemoteExpense,
  updateRemoteSavingEntry,
  updateRemoteSavingGoal,
  updateRemoteVendor,
  updateRemoteWeddingProfile,
  type ExtendedConceptState,
  type RemoteAiMessage,
  type RemoteInvitationGuest,
  type RemoteWedding,
  type WorkspaceSnapshot,
} from "./api-client";
import { THEME_STORAGE_KEY, isValidThemePreset } from "./themes";
import { createLocalId, todayIsoDate } from "./utils";

export type {
  ExtendedConceptState,
  RemoteAiMessage,
  RemoteInvitationGuest,
  WorkspaceSnapshot,
};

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

function sanitizeStringList(raw: unknown, maxItems = 12, maxLen = 120): string[] {
  if (!Array.isArray(raw)) return [];
  const valid: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim().slice(0, maxLen);
    if (trimmed && !valid.includes(trimmed)) {
      valid.push(trimmed);
      if (valid.length >= maxItems) break;
    }
  }
  return valid;
}

function sanitizePaletteHexes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const hexRegex = /^#[0-9a-fA-F]{6}$/;
  const valid: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (hexRegex.test(trimmed) && !valid.includes(trimmed)) {
      valid.push(trimmed);
      if (valid.length >= 6) break;
    }
  }
  return valid;
}

function syncVendorSurveyNonBlocking(
  weddingId: string,
  vendorId: string,
  vendor: {
    category: string;
    packageName?: string;
    quotedPrice: number;
    pros?: string[];
    cons?: string[];
    rating: number;
    notes: string;
  },
  surveyMedia: VendorSurveyMedia[],
  onError?: (err: unknown) => void,
): void {
  if (!UUID_REGEX.test(vendorId)) return;
  const attachmentKeys = surveyMedia
    .map((m) => m.storageKey)
    .filter((k): k is string => Boolean(k))
    .slice(0, 5);

  void createRemoteVendorSurvey(weddingId, vendorId, {
    packageName: vendor.packageName?.trim() || vendor.category || "",
    quotedPrice: vendor.quotedPrice ?? null,
    pros: sanitizeStringList(vendor.pros, 10, 120),
    cons: sanitizeStringList(vendor.cons, 10, 120),
    rating: Math.max(1, Math.min(5, Math.round(vendor.rating || 4))),
    notes: vendor.notes || "",
    attachmentKeys,
  }).catch((err) => {
    onError?.(err);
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
      city: "",
      guestEstimate: null,
      themeTitle: "",
    },
    savingGoalAmount: 100_000_000,
    savingEntries: [],
    budgetCategories: [
      { id: "cat_venue", name: "Venue", allocatedAmount: 0 },
      { id: "cat_catering", name: "Katering", allocatedAmount: 0 },
      { id: "cat_decor", name: "Dekorasi", allocatedAmount: 0 },
      { id: "cat_mua", name: "MUA & Busana", allocatedAmount: 0 },
      { id: "cat_doc", name: "Dokumentasi", allocatedAmount: 0 },
      { id: "cat_kua", name: "KUA & Administrasi", allocatedAmount: 0 },
      { id: "cat_seserahan", name: "Seserahan & Mahar", allocatedAmount: 0 },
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
      paletteHexes: [],
      priorities: [],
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

    const resolvedPros = sanitizeStringList(latestSurvey?.pros, 10, 120);
    const resolvedCons = sanitizeStringList(latestSurvey?.cons, 10, 120);

    return {
      id: v.id,
      name: v.name,
      category: resolvedCategory,
      city: v.city ?? "",
      contact: v.contact ?? "",
      surveyScheduledAt: v.surveyScheduledAt ?? null,
      packageName: latestSurvey?.packageName ?? "",
      quotedPrice: Math.max(0, Math.round(resolvedPrice)),
      rating: Math.min(5, Math.max(0, resolvedRating)),
      status: v.status,
      pros: resolvedPros,
      cons: resolvedCons,
      notes: resolvedNotes,
      ...(v.photoUrl ? { photoUrl: v.photoUrl } : {}),
      ...(mappedSurveyMedia.length > 0
        ? { surveyMedia: mappedSurveyMedia }
        : {}),
    };
  });

  const mappedExpenses: Expense[] = (wedding.expenses ?? []).map((exp) => {
    const inferred = exp.receiptKey
      ? inferMediaKindFromKey(exp.receiptKey)
      : null;
    const fileName = exp.receiptKey
      ? (exp.receiptKey.split("/").pop() ?? "bukti-bayar").slice(0, 200)
      : undefined;
    return {
      ...exp,
      vendorId: exp.vendorId ?? null,
      receiptKey: exp.receiptKey ?? null,
      ...(fileName ? { receiptName: fileName } : {}),
      ...(inferred ? { receiptMimeType: inferred.mimeType } : {}),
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
      city: wedding.profile.city ?? "",
      guestEstimate: wedding.profile.guestEstimate ?? null,
      themeTitle:
        wedding.profile.themeTitle ?? wedding.concept?.themeTitle ?? "",
    },
    savingGoalAmount: Math.max(0, Math.round(wedding.savingGoalAmount ?? 0)),
    savingEntries: wedding.savingEntries ?? [],
    budgetCategories: categories,
    expenses: mappedExpenses,
    vendors: mappedVendors,
    concept: {
      themePreset,
      themeTitle: wedding.concept?.themeTitle ?? "",
      guestEstimate: wedding.concept?.guestEstimate ?? 0,
      styleNote:
        wedding.concept?.styleNote ?? wedding.concept?.styleTradition ?? "",
      paletteHexes: sanitizePaletteHexes(wedding.concept?.paletteHexes),
      priorities: sanitizeStringList(wedding.concept?.priorities, 10, 120),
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
            ? (parsedJson.concept as {
                paletteHexes?: unknown;
                priorities?: unknown;
                referenceLinks?: unknown;
              })
            : null;
        const safeLinks = sanitizeReferenceLinks(rawConcept?.referenceLinks);
        const safePalette = sanitizePaletteHexes(rawConcept?.paletteHexes);
        const safePriorities = sanitizeStringList(
          rawConcept?.priorities,
          10,
          120,
        );

        const next: WorkspaceSnapshot = {
          ...validated.data,
          concept: {
            ...validated.data.concept,
            paletteHexes: safePalette,
            priorities: safePriorities,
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
  vendorId?: string | null;
  title: string;
  amount: number;
  paymentType: PaymentType;
  expenseDate?: string;
  note?: string;
  receiptKey?: string | null;
  receiptLocalId?: string | null;
  receiptName?: string;
  receiptMimeType?: string;
}

export interface UpdateExpensePatch {
  categoryId?: string;
  vendorId?: string | null;
  title?: string;
  amount?: number;
  paymentType?: PaymentType;
  expenseDate?: string;
  note?: string;
  receiptKey?: string | null;
  receiptLocalId?: string | null;
  receiptName?: string;
  receiptMimeType?: string;
}

export interface AddVendorInput {
  name: string;
  category: string;
  city?: string;
  contact?: string;
  surveyScheduledAt?: string | null;
  packageName?: string;
  quotedPrice: number;
  rating?: number;
  status?: VendorStatus;
  pros?: string[];
  cons?: string[];
  notes?: string;
  photoUrl?: string;
  surveyMedia?: VendorSurveyMedia[];
}

export interface UpdateVendorDetailsPatch {
  name?: string;
  category?: string;
  city?: string;
  contact?: string;
  surveyScheduledAt?: string | null;
  packageName?: string;
  quotedPrice?: number;
  rating?: number;
  status?: VendorStatus;
  pros?: string[];
  cons?: string[];
  notes?: string;
}

export interface GuestWorkspaceContextValue {
  snapshot: WorkspaceSnapshot;
  isHydrated: boolean;
  mode: WorkspaceMode;
  weddingId: string | null;
  memberCount: number;
  user: WorkspaceUser | null;
  isSyncing: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  remoteAiMessages: RemoteAiMessage[];
  remoteInvitations: RemoteInvitationGuest[];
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
  updateSavingEntry: (
    entryId: string,
    patch: Partial<AddSavingInput>,
  ) => { ok: boolean; error?: string };
  deleteSavingEntry: (entryId: string) => { ok: boolean; error?: string };
  updateSavingGoal: (
    amount: number,
    targetDate?: string | null,
  ) => { ok: boolean; error?: string };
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
  updateExpense: (
    expenseId: string,
    patch: UpdateExpensePatch,
  ) => { ok: boolean; error?: string };
  deleteExpense: (expenseId: string) => { ok: boolean; error?: string };
  addVendor: (input: AddVendorInput) => { ok: boolean; error?: string };
  updateVendorDetails: (
    vendorId: string,
    patch: UpdateVendorDetailsPatch,
  ) => { ok: boolean; error?: string };
  updateVendorStatus: (vendorId: string, status: VendorStatus) => void;
  updateVendorMedia: (
    vendorId: string,
    surveyMedia: VendorSurveyMedia[],
  ) => void;
  deleteVendor: (vendorId: string) => { ok: boolean; error?: string };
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
  const [syncError, setSyncError] = useState<string | null>(null);
  const [remoteAiMessages, setRemoteAiMessages] = useState<RemoteAiMessage[]>(
    [],
  );
  const [remoteInvitations, setRemoteInvitations] = useState<
    RemoteInvitationGuest[]
  >([]);
  const [activeMilestone, setActiveMilestone] =
    useState<MilestoneThreshold | null>(null);

  const pendingIdPromisesRef = useRef<Map<string, Promise<string | null>>>(
    new Map(),
  );

  const trackPendingId = useCallback(
    (localId: string, promise: Promise<string | null>) => {
      pendingIdPromisesRef.current.set(localId, promise);
      void promise.finally(() => {
        if (pendingIdPromisesRef.current.get(localId) === promise) {
          pendingIdPromisesRef.current.delete(localId);
        }
      });
    },
    [],
  );

  const resolveServerId = useCallback(
    async (id: string): Promise<string | null> => {
      if (UUID_REGEX.test(id)) return id;
      const pending = pendingIdPromisesRef.current.get(id);
      if (!pending) return null;
      const resolved = await pending;
      return resolved && UUID_REGEX.test(resolved) ? resolved : null;
    },
    [],
  );

  const clearSyncError = useCallback(() => {
    setSyncError(null);
  }, []);

  const reportSyncFailure = useCallback((err: unknown, fallback: string) => {
    const message =
      err instanceof Error && err.message ? err.message : fallback;
    setSyncError(message);
  }, []);

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const modeRef = useRef(mode);
  modeRef.current = mode;

  const weddingIdRef = useRef(weddingId);
  weddingIdRef.current = weddingId;

  const syncWithBackend = useCallback(
    async (opts?: {
      checkMilestone?: boolean;
      localSnapshot?: WorkspaceSnapshot;
      skipAutoMigrate?: boolean;
    }) => {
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

        const isInviteRoute =
          typeof window !== "undefined" &&
          window.location.pathname.startsWith("/invite/");

        // Auto-migrate local guest snapshot ONLY if user is NOT currently joining an invite
        if (!meRes.wedding && !opts?.skipAutoMigrate && !isInviteRoute) {
          const candidate = opts?.localSnapshot ?? snapshotRef.current;
          try {
            const migrated = await migrateGuestWorkspace(candidate);
            if (
              migrated.weddingId &&
              ((candidate.concept.referenceLinks &&
                candidate.concept.referenceLinks.length > 0) ||
                (candidate.concept.paletteHexes &&
                  candidate.concept.paletteHexes.length > 0) ||
                (candidate.concept.priorities &&
                  candidate.concept.priorities.length > 0))
            ) {
              await updateRemoteConcept(migrated.weddingId, {
                referenceLinks: candidate.concept.referenceLinks,
                paletteHexes: candidate.concept.paletteHexes,
                priorities: candidate.concept.priorities,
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
          setRemoteAiMessages(meRes.wedding.aiMessages ?? []);
          setRemoteInvitations(meRes.wedding.invitations ?? []);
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
      calculateSavingsSummary(snapshot.savingGoalAmount, snapshot.savingEntries, {
        targetDate: snapshot.profile.isDateUnsure
          ? null
          : snapshot.profile.targetDate,
      }),
    [
      snapshot.savingGoalAmount,
      snapshot.savingEntries,
      snapshot.profile.isDateUnsure,
      snapshot.profile.targetDate,
    ],
  );

  const budgetSummary = useMemo(
    () =>
      calculateBudgetSummary(snapshot.budgetCategories, snapshot.expenses),
    [snapshot.budgetCategories, snapshot.expenses],
  );

  const dismissMilestone = useCallback(() => {
    setActiveMilestone(null);
  }, []);

  const updateProfile = useCallback(
    (partial: Partial<OnboardingProfile>) => {
      const merged = { ...snapshotRef.current.profile, ...partial };
      const validated = OnboardingProfileSchema.safeParse(merged);
      if (!validated.success) return;

      setSnapshot((prev) => ({
        ...prev,
        profile: validated.data,
        concept: {
          ...prev.concept,
          ...(validated.data.themeTitle
            ? { themeTitle: validated.data.themeTitle }
            : {}),
          ...(validated.data.guestEstimate !== undefined &&
          validated.data.guestEstimate !== null
            ? { guestEstimate: validated.data.guestEstimate }
            : {}),
        },
      }));

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        void updateRemoteWeddingProfile(weddingIdRef.current, {
          partnerAName: validated.data.partnerAName,
          partnerBName: validated.data.partnerBName,
          targetDate: validated.data.isDateUnsure
            ? null
            : validated.data.targetDate,
          ...(validated.data.city !== undefined
            ? { city: validated.data.city }
            : {}),
          ...(validated.data.guestEstimate !== undefined
            ? { guestEstimate: validated.data.guestEstimate }
            : {}),
        }).catch((err) => {
          reportSyncFailure(err, "Gagal menyinkronkan profil pasangan ke server.");
        });
      }
    },
    [reportSyncFailure],
  );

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
        savingEntries: [validated.data, ...prev.savingEntries].sort((a, b) =>
          b.entryDate.localeCompare(a.entryDate),
        ),
      }));

      if (crossed !== null) {
        setActiveMilestone(crossed);
      }

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        const activeWeddingId = weddingIdRef.current;
        const idPromise = createRemoteSavingEntry(activeWeddingId, {
          amount: validated.data.amount,
          source: validated.data.source,
          entryDate: validated.data.entryDate,
          note: validated.data.note,
        })
          .then((res) => {
            const serverId = res.entry?.id ?? res.id ?? null;
            if (serverId && serverId !== localId) {
              setSnapshot((prev) => ({
                ...prev,
                savingEntries: prev.savingEntries.map((item) =>
                  item.id === localId ? { ...item, id: serverId } : item,
                ),
              }));
            }
            return serverId;
          })
          .catch((err) => {
            reportSyncFailure(err, "Gagal menyimpan setoran tabungan ke server.");
            return null;
          });
        trackPendingId(localId, idPromise);
      }

      return { ok: true, crossedMilestone: crossed };
    },
    [
      snapshot.savingGoalAmount,
      snapshot.savingEntries,
      reportSyncFailure,
      trackPendingId,
    ],
  );

  const updateSavingEntry = useCallback(
    (
      entryId: string,
      patch: Partial<AddSavingInput>,
    ): { ok: boolean; error?: string } => {
      const existing = snapshotRef.current.savingEntries.find(
        (e) => e.id === entryId,
      );
      if (!existing) {
        return { ok: false, error: "Setoran tabungan tidak ditemukan." };
      }
      const candidate: SavingEntry = {
        ...existing,
        ...(patch.amount !== undefined ? { amount: Math.round(patch.amount) } : {}),
        ...(patch.source !== undefined ? { source: patch.source } : {}),
        ...(patch.entryDate !== undefined ? { entryDate: patch.entryDate } : {}),
        ...(patch.note !== undefined ? { note: patch.note.trim() } : {}),
      };
      const validated = SavingEntrySchema.safeParse(candidate);
      if (!validated.success) {
        return {
          ok: false,
          error:
            validated.error.issues[0]?.message ?? "Perubahan setoran tidak valid.",
        };
      }

      setSnapshot((prev) => ({
        ...prev,
        savingEntries: prev.savingEntries
          .map((item) => (item.id === entryId ? validated.data : item))
          .sort((a, b) => b.entryDate.localeCompare(a.entryDate)),
      }));

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        const activeWeddingId = weddingIdRef.current;
        void resolveServerId(entryId).then((serverId) => {
          if (!serverId) return;
          void updateRemoteSavingEntry(activeWeddingId, serverId, {
            amount: validated.data.amount,
            source: validated.data.source,
            entryDate: validated.data.entryDate,
            note: validated.data.note,
          }).catch((err) => {
            reportSyncFailure(err, "Gagal memperbarui setoran tabungan ke server.");
          });
        });
      }

      return { ok: true };
    },
    [reportSyncFailure],
  );

  const updateSavingGoal = useCallback(
    (
      amount: number,
      targetDate?: string | null,
    ): { ok: boolean; error?: string } => {
      const validated = NonNegativeIdrAmountSchema.safeParse(Math.round(amount));
      if (!validated.success) {
        return {
          ok: false,
          error: validated.error.issues[0]?.message ?? "Target tidak valid",
        };
      }
      setSnapshot((prev) => ({
        ...prev,
        savingGoalAmount: validated.data,
        ...(targetDate !== undefined
          ? {
              profile: {
                ...prev.profile,
                targetDate,
                isDateUnsure: targetDate === null,
              },
            }
          : {}),
      }));

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        void updateRemoteSavingGoal(
          weddingIdRef.current,
          validated.data,
          targetDate,
        ).catch((err) => {
          reportSyncFailure(err, "Gagal menyimpan target tabungan ke server.");
        });
      }

      return { ok: true };
    },
    [reportSyncFailure],
  );

  const addExpense = useCallback(
    (input: AddExpenseInput): { ok: boolean; error?: string } => {
      const localId = createLocalId("exp");
      const candidate: Expense = {
        id: localId,
        categoryId: input.categoryId,
        vendorId: input.vendorId ?? null,
        title: input.title.trim(),
        amount: Math.round(input.amount),
        paymentType: input.paymentType,
        expenseDate: input.expenseDate ?? todayIsoDate(),
        note: (input.note ?? "").trim(),
        ...(input.receiptKey !== undefined
          ? { receiptKey: input.receiptKey }
          : {}),
        ...(input.receiptLocalId !== undefined
          ? { receiptLocalId: input.receiptLocalId }
          : {}),
        ...(input.receiptName ? { receiptName: input.receiptName } : {}),
        ...(input.receiptMimeType
          ? { receiptMimeType: input.receiptMimeType }
          : {}),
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
        const activeWeddingId = weddingIdRef.current;
        const idPromise = (async () => {
          const resolvedCategoryId =
            (await resolveServerId(validated.data.categoryId)) ??
            validated.data.categoryId;
          const resolvedVendorId = validated.data.vendorId
            ? await resolveServerId(validated.data.vendorId)
            : null;
          const res = await createRemoteExpense(activeWeddingId, {
            categoryId: resolvedCategoryId,
            vendorId: resolvedVendorId,
            title: validated.data.title,
            amount: validated.data.amount,
            paymentType: validated.data.paymentType,
            expenseDate: validated.data.expenseDate,
            receiptKey: validated.data.receiptKey ?? null,
            note: validated.data.note,
          });
          const serverId = res.expense?.id ?? res.id ?? null;
          if (serverId && serverId !== localId) {
            setSnapshot((prev) => ({
              ...prev,
              expenses: prev.expenses.map((item) =>
                item.id === localId ? { ...item, id: serverId } : item,
              ),
            }));
          }
          return serverId;
        })().catch((err) => {
          reportSyncFailure(err, "Gagal menyimpan pengeluaran ke server.");
          return null;
        });
        trackPendingId(localId, idPromise);
      }

      return { ok: true };
    },
    [reportSyncFailure, resolveServerId, trackPendingId],
  );

  const updateExpense = useCallback(
    (
      expenseId: string,
      patch: UpdateExpensePatch,
    ): { ok: boolean; error?: string } => {
      const existing = snapshotRef.current.expenses.find(
        (e) => e.id === expenseId,
      );
      if (!existing) {
        return { ok: false, error: "Pengeluaran tidak ditemukan." };
      }

      const candidate: Expense = {
        ...existing,
        ...(patch.categoryId !== undefined
          ? { categoryId: patch.categoryId }
          : {}),
        ...(patch.vendorId !== undefined ? { vendorId: patch.vendorId } : {}),
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.amount !== undefined
          ? { amount: Math.round(patch.amount) }
          : {}),
        ...(patch.paymentType !== undefined
          ? { paymentType: patch.paymentType }
          : {}),
        ...(patch.expenseDate !== undefined
          ? { expenseDate: patch.expenseDate }
          : {}),
        ...(patch.note !== undefined ? { note: patch.note.trim() } : {}),
        ...(patch.receiptKey !== undefined
          ? { receiptKey: patch.receiptKey }
          : {}),
        ...(patch.receiptLocalId !== undefined
          ? { receiptLocalId: patch.receiptLocalId }
          : {}),
        ...(patch.receiptName !== undefined
          ? { receiptName: patch.receiptName }
          : {}),
        ...(patch.receiptMimeType !== undefined
          ? { receiptMimeType: patch.receiptMimeType }
          : {}),
      };

      const validated = ExpenseSchema.safeParse(candidate);
      if (!validated.success) {
        return {
          ok: false,
          error:
            validated.error.issues[0]?.message ??
            "Perubahan pengeluaran tidak valid.",
        };
      }

      setSnapshot((prev) => ({
        ...prev,
        expenses: prev.expenses.map((item) =>
          item.id === expenseId ? validated.data : item,
        ),
      }));

      if (
        modeRef.current === "authenticated" &&
        weddingIdRef.current &&
        UUID_REGEX.test(expenseId)
      ) {
        const safeVendorId =
          validated.data.vendorId && UUID_REGEX.test(validated.data.vendorId)
            ? validated.data.vendorId
            : null;
        void updateRemoteExpense(weddingIdRef.current, expenseId, {
          categoryId: validated.data.categoryId,
          vendorId: safeVendorId,
          title: validated.data.title,
          amount: validated.data.amount,
          paymentType: validated.data.paymentType,
          expenseDate: validated.data.expenseDate,
          receiptKey: validated.data.receiptKey ?? null,
          note: validated.data.note,
        }).catch((err) => {
          reportSyncFailure(err, "Gagal memperbarui pengeluaran ke server.");
        });
      }

      return { ok: true };
    },
    [reportSyncFailure],
  );

  const deleteSavingEntry = useCallback(
    (entryId: string): { ok: boolean; error?: string } => {
      if (!entryId) return { ok: false, error: "ID setoran tidak valid." };
      setSnapshot((prev) => ({
        ...prev,
        savingEntries: prev.savingEntries.filter((e) => e.id !== entryId),
      }));
      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        const activeWeddingId = weddingIdRef.current;
        void resolveServerId(entryId).then((serverId) => {
          if (!serverId) return;
          void deleteRemoteSavingEntry(activeWeddingId, serverId).catch((err) => {
            reportSyncFailure(err, "Gagal menghapus setoran tabungan di server.");
          });
        });
      }
      return { ok: true };
    },
    [reportSyncFailure, resolveServerId],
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
        const activeWeddingId = weddingIdRef.current;
        const idPromise = createRemoteBudgetCategory(activeWeddingId, {
          name: validated.data.name,
          allocatedAmount: validated.data.allocatedAmount,
        })
          .then((res) => {
            const serverId = res.category?.id ?? res.id ?? null;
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
            return serverId;
          })
          .catch((err) => {
            reportSyncFailure(err, "Gagal menambah kategori budget ke server.");
            return null;
          });
        trackPendingId(localId, idPromise);
      }

      return { ok: true };
    },
    [reportSyncFailure, trackPendingId],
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

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        const activeWeddingId = weddingIdRef.current;
        void resolveServerId(catId).then((serverId) => {
          if (!serverId) return;
          void updateRemoteBudgetCategory(activeWeddingId, serverId, {
            name: nextName,
            allocatedAmount: parsedAmount.data,
          }).catch((err) => {
            reportSyncFailure(err, "Gagal memperbarui kategori budget di server.");
          });
        });
      }

      return { ok: true };
    },
    [reportSyncFailure, resolveServerId],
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

      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        const activeWeddingId = weddingIdRef.current;
        void resolveServerId(catId).then((serverId) => {
          if (!serverId) return;
          void deleteRemoteBudgetCategory(activeWeddingId, serverId).catch(
            (err) => {
              reportSyncFailure(err, "Gagal menghapus kategori budget di server.");
            },
          );
        });
      }

      return { ok: true };
    },
    [reportSyncFailure, resolveServerId],
  );

  const deleteExpense = useCallback(
    (expenseId: string): { ok: boolean; error?: string } => {
      if (!expenseId) return { ok: false, error: "ID pengeluaran tidak valid." };
      setSnapshot((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
      }));
      if (modeRef.current === "authenticated" && weddingIdRef.current) {
        const activeWeddingId = weddingIdRef.current;
        void resolveServerId(expenseId).then((serverId) => {
          if (!serverId) return;
          void deleteRemoteExpense(activeWeddingId, serverId).catch((err) => {
            reportSyncFailure(err, "Gagal menghapus pengeluaran di server.");
          });
        });
      }
      return { ok: true };
    },
    [reportSyncFailure, resolveServerId],
  );

  const addVendor = useCallback(
    (input: AddVendorInput): { ok: boolean; error?: string } => {
      const localId = createLocalId("ven");
      const safeMedia = sanitizeSurveyMedia(input.surveyMedia);
      const firstImageUrl = safeMedia.find(
        (m) => m.kind === "image" && Boolean(m.url),
      )?.url;
      const resolvedPhotoUrl = input.photoUrl?.trim() || firstImageUrl;
      const safePros = sanitizeStringList(input.pros, 10, 120);
      const safeCons = sanitizeStringList(input.cons, 10, 120);

      const candidate: VendorSummary = {
        id: localId,
        name: input.name.trim(),
        category: input.category.trim() || "Venue",
        city: (input.city ?? "").trim(),
        contact: (input.contact ?? "").trim(),
        surveyScheduledAt: input.surveyScheduledAt ?? null,
        packageName: (input.packageName ?? "").trim(),
        quotedPrice: Math.max(0, Math.round(input.quotedPrice)),
        rating: Math.min(5, Math.max(0, input.rating ?? 4.5)),
        status: input.status ?? "to_survey",
        pros: safePros,
        cons: safeCons,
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
        const primaryCategory =
          validated.data.category.split(",")[0]?.trim() ??
          validated.data.category;
        const matchedCat = snapshotRef.current.budgetCategories.find(
          (c) => c.name.toLowerCase() === primaryCategory.toLowerCase(),
        );
        const validCategoryId =
          matchedCat && UUID_REGEX.test(matchedCat.id) ? matchedCat.id : null;

        const idPromise = createRemoteVendor(activeWeddingId, {
          categoryId: validCategoryId,
          name: validated.data.name,
          city: validated.data.city,
          contact: validated.data.contact ?? "",
          initialEstimate: validated.data.quotedPrice,
          status: validated.data.status,
          surveyScheduledAt: validated.data.surveyScheduledAt ?? null,
        })
          .then((res) => {
            const serverId = res.vendor?.id ?? res.id ?? null;
            if (serverId && serverId !== localId) {
              setSnapshot((prev) => ({
                ...prev,
                vendors: prev.vendors.map((item) =>
                  item.id === localId ? { ...item, id: serverId } : item,
                ),
              }));
            }
            const hasSurveyData =
              safeMedia.length > 0 ||
              Boolean(validated.data.notes) ||
              Boolean(validated.data.packageName) ||
              safePros.length > 0 ||
              safeCons.length > 0 ||
              validated.data.rating > 0;
            if (serverId && hasSurveyData) {
              syncVendorSurveyNonBlocking(
                activeWeddingId,
                serverId,
                validated.data,
                safeMedia,
                (err) =>
                  reportSyncFailure(err, "Gagal menyimpan detail survey vendor."),
              );
            }
            return serverId;
          })
          .catch((err) => {
            reportSyncFailure(err, "Gagal menyimpan vendor baru ke server.");
            return null;
          });
        trackPendingId(localId, idPromise);
      }

      return { ok: true };
    },
    [reportSyncFailure, trackPendingId],
  );

  const updateVendorDetails = useCallback(
    (
      vendorId: string,
      patch: UpdateVendorDetailsPatch,
    ): { ok: boolean; error?: string } => {
      const existing = snapshotRef.current.vendors.find(
        (v) => v.id === vendorId,
      );
      if (!existing) {
        return { ok: false, error: "Vendor tidak ditemukan." };
      }

      const candidate: VendorSummary = {
        ...existing,
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.category !== undefined
          ? { category: patch.category.trim() || existing.category }
          : {}),
        ...(patch.city !== undefined ? { city: patch.city.trim() } : {}),
        ...(patch.contact !== undefined
          ? { contact: patch.contact.trim() }
          : {}),
        ...(patch.surveyScheduledAt !== undefined
          ? { surveyScheduledAt: patch.surveyScheduledAt }
          : {}),
        ...(patch.packageName !== undefined
          ? { packageName: patch.packageName.trim() }
          : {}),
        ...(patch.quotedPrice !== undefined
          ? { quotedPrice: Math.max(0, Math.round(patch.quotedPrice)) }
          : {}),
        ...(patch.rating !== undefined
          ? { rating: Math.min(5, Math.max(0, patch.rating)) }
          : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.pros !== undefined
          ? { pros: sanitizeStringList(patch.pros, 10, 120) }
          : {}),
        ...(patch.cons !== undefined
          ? { cons: sanitizeStringList(patch.cons, 10, 120) }
          : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes.trim() } : {}),
      };

      const validated = VendorSummarySchema.safeParse(candidate);
      if (!validated.success) {
        return {
          ok: false,
          error:
            validated.error.issues[0]?.message ??
            "Perubahan detail vendor tidak valid.",
        };
      }

      setSnapshot((prev) => ({
        ...prev,
        vendors: prev.vendors.map((v) =>
          v.id === vendorId ? validated.data : v,
        ),
      }));

      if (
        modeRef.current === "authenticated" &&
        weddingIdRef.current &&
        UUID_REGEX.test(vendorId)
      ) {
        const activeWeddingId = weddingIdRef.current;
        const primaryCategory =
          validated.data.category.split(",")[0]?.trim() ??
          validated.data.category;
        const matchedCat = snapshotRef.current.budgetCategories.find(
          (c) => c.name.toLowerCase() === primaryCategory.toLowerCase(),
        );
        const validCategoryId =
          matchedCat && UUID_REGEX.test(matchedCat.id) ? matchedCat.id : null;

        void updateRemoteVendor(activeWeddingId, vendorId, {
          categoryId: validCategoryId,
          name: validated.data.name,
          city: validated.data.city,
          contact: validated.data.contact ?? "",
          initialEstimate: validated.data.quotedPrice,
          status: validated.data.status,
          surveyScheduledAt: validated.data.surveyScheduledAt ?? null,
        }).catch((err) => {
          reportSyncFailure(err, "Gagal memperbarui data vendor ke server.");
        });

        const surveyChanged =
          patch.packageName !== undefined ||
          patch.quotedPrice !== undefined ||
          patch.rating !== undefined ||
          patch.pros !== undefined ||
          patch.cons !== undefined ||
          patch.notes !== undefined;
        if (surveyChanged) {
          syncVendorSurveyNonBlocking(
            activeWeddingId,
            vendorId,
            validated.data,
            validated.data.surveyMedia ?? [],
            (err) =>
              reportSyncFailure(err, "Gagal memperbarui catatan survey vendor."),
          );
        }
      }

      return { ok: true };
    },
    [reportSyncFailure],
  );

  const updateVendorStatus = useCallback(
    (vendorId: string, status: VendorStatus) => {
      setSnapshot((prev) => ({
        ...prev,
        vendors: prev.vendors.map((v) =>
          v.id === vendorId ? { ...v, status } : v,
        ),
      }));

      if (
        modeRef.current === "authenticated" &&
        weddingIdRef.current &&
        UUID_REGEX.test(vendorId)
      ) {
        void updateRemoteVendor(weddingIdRef.current, vendorId, {
          status,
        }).catch((err) => {
          reportSyncFailure(err, "Gagal memperbarui status vendor ke server.");
        });
      }
    },
    [reportSyncFailure],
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
        syncVendorSurveyNonBlocking(
          weddingIdRef.current,
          vendorId,
          targetVendor,
          safeMedia,
          (err) =>
            reportSyncFailure(err, "Gagal menyinkronkan lampiran survey vendor."),
        );
      }
    },
    [reportSyncFailure],
  );

  const deleteVendor = useCallback(
    (vendorId: string): { ok: boolean; error?: string } => {
      if (!vendorId) return { ok: false, error: "ID vendor tidak valid." };
      setSnapshot((prev) => ({
        ...prev,
        vendors: prev.vendors.filter((v) => v.id !== vendorId),
      }));
      if (
        modeRef.current === "authenticated" &&
        weddingIdRef.current &&
        UUID_REGEX.test(vendorId)
      ) {
        void deleteRemoteVendor(weddingIdRef.current, vendorId).catch((err) => {
          reportSyncFailure(err, "Gagal menghapus vendor di server.");
        });
      }
      return { ok: true };
    },
    [reportSyncFailure],
  );

  const updateConcept = useCallback(
    (partial: Partial<ExtendedConceptState>) => {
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
        const nextPalette =
          partial.paletteHexes !== undefined
            ? sanitizePaletteHexes(partial.paletteHexes)
            : prev.concept.paletteHexes ?? [];
        const nextPriorities =
          partial.priorities !== undefined
            ? sanitizeStringList(partial.priorities, 10, 120)
            : prev.concept.priorities ?? [];

        if (modeRef.current === "authenticated" && weddingIdRef.current) {
          const activeWeddingId = weddingIdRef.current;
          void updateRemoteConcept(activeWeddingId, {
            ...partial,
            ...(partial.referenceLinks !== undefined
              ? { referenceLinks: nextLinks }
              : {}),
            ...(partial.paletteHexes !== undefined
              ? { paletteHexes: nextPalette }
              : {}),
            ...(partial.priorities !== undefined
              ? { priorities: nextPriorities }
              : {}),
          }).catch((err) => {
            reportSyncFailure(err, "Gagal menyimpan konsep pernikahan ke server.");
          });
          if (partial.guestEstimate !== undefined) {
            void updateRemoteWeddingProfile(activeWeddingId, {
              guestEstimate: partial.guestEstimate,
            }).catch(() => {});
          }
        }

        return {
          ...prev,
          profile:
            partial.guestEstimate !== undefined
              ? { ...prev.profile, guestEstimate: partial.guestEstimate }
              : prev.profile,
          concept: {
            ...validated.data,
            paletteHexes: nextPalette,
            priorities: nextPriorities,
            referenceLinks: nextLinks,
          },
        };
      });
    },
    [reportSyncFailure],
  );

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
        }).catch((err) => {
          reportSyncFailure(err, "Gagal menyimpan pilihan tema ke server.");
        });
      }
    },
    [reportSyncFailure],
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
      syncError,
      clearSyncError,
      remoteAiMessages,
      remoteInvitations,
      savingsSummary,
      budgetSummary,
      activeMilestone,
      dismissMilestone,
      updateProfile,
      addSavingEntry,
      updateSavingEntry,
      deleteSavingEntry,
      updateSavingGoal,
      addBudgetCategory,
      updateBudgetCategory,
      deleteBudgetCategory,
      addExpense,
      updateExpense,
      deleteExpense,
      addVendor,
      updateVendorDetails,
      updateVendorStatus,
      updateVendorMedia,
      deleteVendor,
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
      syncError,
      clearSyncError,
      remoteAiMessages,
      remoteInvitations,
      savingsSummary,
      budgetSummary,
      activeMilestone,
      dismissMilestone,
      updateProfile,
      addSavingEntry,
      updateSavingEntry,
      deleteSavingEntry,
      updateSavingGoal,
      addBudgetCategory,
      updateBudgetCategory,
      deleteBudgetCategory,
      addExpense,
      updateExpense,
      deleteExpense,
      addVendor,
      updateVendorDetails,
      updateVendorStatus,
      updateVendorMedia,
      deleteVendor,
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
