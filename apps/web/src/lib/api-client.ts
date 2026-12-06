import type {
  AiActionDraft,
  AiActionType,
  BudgetCategory,
  ConceptState,
  Expense,
  GuestWorkspaceSnapshot,
  OnboardingProfile,
  PaymentType,
  SavingEntry,
  SavingSource,
  VendorStatus,
  VendorSummary,
} from "@repo/validation";

export type ExtendedConceptState = ConceptState & {
  referenceLinks?: string[];
};

export type WorkspaceSnapshot = Omit<GuestWorkspaceSnapshot, "concept"> & {
  concept: ExtendedConceptState;
};

export interface HealthStatus {
  ok: boolean;
  dbConfigured: boolean;
  geminiConfigured: boolean;
  googleAuthConfigured: boolean;
  r2Configured: boolean;
}

export interface RemoteVendorSurvey {
  id: string;
  quotedPrice?: number | null;
  rating?: number | null;
  notes?: string | null;
}

export interface RemoteVendor {
  id: string;
  categoryId?: string | null;
  category?: string;
  name: string;
  city?: string | null;
  contact?: string | null;
  initialEstimate?: number | null;
  quotedPrice?: number | null;
  rating?: number | null;
  status: VendorStatus;
  notes?: string | null;
  photoUrl?: string | null;
  surveys?: RemoteVendorSurvey[];
}

export interface RemoteConcept {
  themePreset?: string | null;
  themeTitle?: string | null;
  styleNote?: string | null;
  styleTradition?: string | null;
  guestEstimate?: number | null;
  referenceLinks?: string[] | null;
}

export interface RemoteWedding {
  id: string;
  profile: OnboardingProfile;
  savingGoalAmount: number;
  savingEntries: SavingEntry[];
  budgetCategories: BudgetCategory[];
  expenses: Expense[];
  vendors: RemoteVendor[];
  concept: RemoteConcept;
  memberCount: number;
}

export interface MigrateGuestResponse {
  weddingId: string;
  alreadyMigrated: boolean;
}

export interface WeddingInviteResponse {
  code: string;
  inviteUrl: string;
  expiresAt: string;
}

export interface AcceptInviteResponse {
  weddingId: string;
  role: string;
}

export interface GuestAiContextSummary {
  coupleLabel: string;
  targetDate: string | null;
  savingGoalAmount: number;
  totalSaved: number;
  totalBudget: number;
  totalSpent: number;
  categories: string[];
  vendorsCount: number;
  themeTitle: string;
}

export type AiEngineMode = "gemini" | "unconfigured" | "error";

export interface GuestAiChatResponse {
  mode: AiEngineMode;
  reply: string;
  draft: AiActionDraft | null;
}

export interface ServerAiDraft {
  id: string;
  actionType: AiActionType;
  payload: AiActionDraft["payload"];
}

export interface AuthAiChatResponse {
  messageId: string;
  reply: string;
  draft: ServerAiDraft | null;
  remainingQuota: number;
  mode: AiEngineMode;
}

export interface ConfirmAiDraftResponse {
  ok: true;
  actionType: AiActionType;
  recordId?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 15_000, headers, signal, ...rest } = options;
  const controller = new AbortController();
  const timeoutId =
    typeof window !== "undefined"
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  const abortFromCaller = () => controller.abort();
  signal?.addEventListener("abort", abortFromCaller);

  try {
    const res = await fetch(path, {
      ...rest,
      credentials: "include",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
    });

    const text = await res.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text) as unknown;
      } catch {
        data = null;
      }
    }

    if (!res.ok) {
      const errObj =
        data && typeof data === "object"
          ? (data as { error?: string; message?: string; code?: string })
          : null;
      const msg =
        errObj?.error ??
        errObj?.message ??
        `Permintaan gagal (${res.status})`;
      throw new ApiError(res.status, msg, errObj?.code);
    }

    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(408, "Waktu permintaan habis. Silakan coba lagi.");
    }
    throw new ApiError(0, "Gagal terhubung ke server.");
  } finally {
    if (timeoutId !== null) window.clearTimeout(timeoutId);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}

export async function getHealth(): Promise<HealthStatus | null> {
  try {
    return await requestJson<HealthStatus>("/api/v1/health", {
      method: "GET",
      timeoutMs: 6_000,
    });
  } catch {
    return null;
  }
}

export async function getMyWedding(): Promise<{ wedding: RemoteWedding | null }> {
  return requestJson<{ wedding: RemoteWedding | null }>("/api/v1/weddings/me", {
    method: "GET",
  });
}

export async function migrateGuestWorkspace(
  snapshot: WorkspaceSnapshot,
): Promise<MigrateGuestResponse> {
  return requestJson<MigrateGuestResponse>("/api/v1/weddings/migrate-guest", {
    method: "POST",
    body: JSON.stringify(snapshot),
  });
}

export async function createWeddingInvite(
  weddingId: string,
): Promise<WeddingInviteResponse> {
  return requestJson<WeddingInviteResponse>(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/invites`,
    { method: "POST" },
  );
}

export async function acceptWeddingInvite(
  code: string,
): Promise<AcceptInviteResponse> {
  return requestJson<AcceptInviteResponse>(
    `/api/v1/invites/${encodeURIComponent(code.trim())}/accept`,
    { method: "POST" },
  );
}

export async function updateRemoteSavingGoal(
  weddingId: string,
  amount: number,
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/savings/goal`,
    {
      method: "PATCH",
      body: JSON.stringify({ targetAmount: amount }),
    },
  );
}

export async function createRemoteSavingEntry(
  weddingId: string,
  input: {
    amount: number;
    source: SavingSource;
    entryDate: string;
    note: string;
  },
): Promise<{ id?: string; entry?: SavingEntry }> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/savings/entries`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export async function deleteRemoteSavingEntry(
  weddingId: string,
  entryId: string,
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/savings/entries/${encodeURIComponent(entryId)}`,
    { method: "DELETE" },
  );
}

export async function createRemoteBudgetCategory(
  weddingId: string,
  input: { name: string; allocatedAmount: number },
): Promise<{ id?: string; category?: BudgetCategory }> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/budget/categories`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export async function updateRemoteBudgetCategory(
  weddingId: string,
  catId: string,
  input: Partial<{ name: string; allocatedAmount: number }>,
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/budget/categories/${encodeURIComponent(catId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export async function deleteRemoteBudgetCategory(
  weddingId: string,
  catId: string,
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/budget/categories/${encodeURIComponent(catId)}`,
    { method: "DELETE" },
  );
}

export async function createRemoteExpense(
  weddingId: string,
  input: {
    categoryId: string;
    title: string;
    amount: number;
    paymentType: PaymentType;
    expenseDate: string;
    note: string;
  },
): Promise<{ id?: string; expense?: Expense }> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/expenses`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export async function deleteRemoteExpense(
  weddingId: string,
  expId: string,
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/expenses/${encodeURIComponent(expId)}`,
    { method: "DELETE" },
  );
}

export async function createRemoteVendor(
  weddingId: string,
  input: {
    categoryId?: string | null;
    name: string;
    city: string;
    initialEstimate: number | null;
    status: VendorStatus;
  },
): Promise<{ id?: string; vendor?: RemoteVendor }> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/vendors`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export async function updateRemoteVendor(
  weddingId: string,
  vendorId: string,
  input: Partial<{
    categoryId: string | null;
    name: string;
    city: string;
    contact: string;
    initialEstimate: number | null;
    status: VendorStatus;
  }>,
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/vendors/${encodeURIComponent(vendorId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export async function deleteRemoteVendor(
  weddingId: string,
  vendorId: string,
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/vendors/${encodeURIComponent(vendorId)}`,
    { method: "DELETE" },
  );
}

export async function updateRemoteConcept(
  weddingId: string,
  input: Partial<ExtendedConceptState>,
): Promise<unknown> {
  const payload: Record<string, unknown> = {};
  if (input.themePreset !== undefined) payload.themePreset = input.themePreset;
  if (input.themeTitle !== undefined) payload.themeTitle = input.themeTitle;
  if (input.styleNote !== undefined) payload.styleTradition = input.styleNote;
  if (input.guestEstimate !== undefined) {
    payload.guestEstimate = input.guestEstimate;
  }
  if (input.referenceLinks !== undefined) {
    payload.referenceLinks = input.referenceLinks;
  }

  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/concept`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export async function sendGuestAiChat(body: {
  message: string;
  contextSummary: GuestAiContextSummary;
}): Promise<GuestAiChatResponse> {
  return requestJson<GuestAiChatResponse>("/api/v1/ai/guest-chat", {
    method: "POST",
    body: JSON.stringify(body),
    timeoutMs: 25_000,
  });
}

export async function sendAuthenticatedAiChat(
  weddingId: string,
  message: string,
): Promise<AuthAiChatResponse> {
  return requestJson<AuthAiChatResponse>(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/ai/chat`,
    {
      method: "POST",
      body: JSON.stringify({ message }),
      timeoutMs: 25_000,
    },
  );
}

export async function confirmAiDraft(
  weddingId: string,
  draftId: string,
): Promise<ConfirmAiDraftResponse> {
  return requestJson<ConfirmAiDraftResponse>(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/ai/drafts/${encodeURIComponent(draftId)}/confirm`,
    { method: "POST" },
  );
}

export async function cancelAiDraft(
  weddingId: string,
  draftId: string,
): Promise<{ ok: true }> {
  return requestJson<{ ok: true }>(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/ai/drafts/${encodeURIComponent(draftId)}/cancel`,
    { method: "POST" },
  );
}
