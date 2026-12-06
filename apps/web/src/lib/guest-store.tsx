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
  SavingEntrySchema,
  ExpenseSchema,
  VendorSummarySchema,
  VendorSurveyMediaSchema,
  ConceptStateSchema,
  OnboardingProfileSchema,
  PositiveIdrAmountSchema,
  SafeHttpUrlSchema,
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
  createRemoteExpense,
  createRemoteSavingEntry,
  createRemoteVendor,
  getMyWedding,
  migrateGuestWorkspace,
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

const GUEST_STORAGE_KEY = "nikahin:guest:v1";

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
  updateSavingGoal: (amount: number) => { ok: boolean; error?: string };
  addExpense: (input: AddExpenseInput) => { ok: boolean; error?: string };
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
      updateSavingGoal,
      addExpense,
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
      updateSavingGoal,
      addExpense,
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
