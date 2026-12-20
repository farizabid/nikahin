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
  paletteHexes?: string[];
  priorities?: string[];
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
  packageName?: string | null;
  quotedPrice?: number | null;
  pros?: string[] | null;
  cons?: string[] | null;
  rating?: number | null;
  notes?: string | null;
  attachmentKeys?: string[] | null;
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
  surveyScheduledAt?: string | null;
  notes?: string | null;
  photoUrl?: string | null;
  surveys?: RemoteVendorSurvey[];
}

export interface RemoteConcept {
  themePreset?: string | null;
  themeTitle?: string | null;
  styleNote?: string | null;
  styleTradition?: string | null;
  paletteHexes?: string[] | null;
  guestEstimate?: number | null;
  priorities?: string[] | null;
  referenceLinks?: string[] | null;
}

export interface RemoteAiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  draft: (ServerAiDraft & { status: "pending" | "confirmed" | "cancelled" }) | null;
}

export type InvitationTag = "teman" | "keluarga" | "tetangga" | "vip";
export type InvitationSide = "partner_a" | "partner_b" | "joint";
export type InvitationRsvpStatus = "pending" | "hadir" | "tidak_hadir";

export interface RemoteInvitationGuest {
  id: string;
  name: string;
  phone: string;
  tag: InvitationTag;
  side: InvitationSide;
  pax: number;
  sent: boolean;
  sentAt: string | null;
  rsvpStatus?: InvitationRsvpStatus;
  rsvpAt?: string | null;
  note: string;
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
  aiMessages?: RemoteAiMessage[];
  invitations?: RemoteInvitationGuest[];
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
  themePreset?: string;
  styleTradition?: string;
  guestEstimate?: number | null;
  paletteHexes?: string[];
  priorities?: string[];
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

export async function updateRemoteWeddingProfile(
  weddingId: string,
  input: Partial<{
    partnerAName: string;
    partnerBName: string;
    targetDate: string | null;
    city: string;
    guestEstimate: number | null;
  }>,
): Promise<unknown> {
  return requestJson(`/api/v1/weddings/${encodeURIComponent(weddingId)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function updateRemoteSavingGoal(
  weddingId: string,
  amount: number,
  targetDate?: string | null,
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/savings/goal`,
    {
      method: "PATCH",
      body: JSON.stringify({
        targetAmount: amount,
        ...(targetDate !== undefined ? { targetDate } : {}),
      }),
    },
  );
}

export async function updateRemoteSavingEntry(
  weddingId: string,
  entryId: string,
  input: Partial<{
    amount: number;
    source: SavingSource;
    entryDate: string;
    note: string;
  }>,
): Promise<{ entry?: SavingEntry }> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/savings/entries/${encodeURIComponent(entryId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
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
    vendorId?: string | null;
    title: string;
    amount: number;
    paymentType: PaymentType;
    expenseDate: string;
    receiptKey?: string | null;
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

export async function updateRemoteExpense(
  weddingId: string,
  expId: string,
  input: Partial<{
    categoryId: string;
    vendorId: string | null;
    title: string;
    amount: number;
    paymentType: PaymentType;
    expenseDate: string;
    receiptKey: string | null;
    note: string;
  }>,
): Promise<{ expense?: Expense }> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/expenses/${encodeURIComponent(expId)}`,
    {
      method: "PATCH",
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
    contact?: string;
    initialEstimate: number | null;
    status: VendorStatus;
    surveyScheduledAt?: string | null;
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
    surveyScheduledAt: string | null;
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

export async function createRemoteVendorSurvey(
  weddingId: string,
  vendorId: string,
  input: {
    packageName?: string;
    quotedPrice?: number | null;
    pros?: string[];
    cons?: string[];
    rating: number;
    notes?: string;
    attachmentKeys?: string[];
  },
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/vendors/${encodeURIComponent(vendorId)}/surveys`,
    {
      method: "POST",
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
  if (input.paletteHexes !== undefined) payload.paletteHexes = input.paletteHexes;
  if (input.guestEstimate !== undefined) {
    payload.guestEstimate = input.guestEstimate;
  }
  if (input.priorities !== undefined) payload.priorities = input.priorities;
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

export async function createRemoteInvitations(
  weddingId: string,
  items: Array<{
    name: string;
    phone?: string;
    tag?: InvitationTag;
    side?: InvitationSide;
    pax?: number;
    note?: string;
  }>,
): Promise<{
  invitation: RemoteInvitationGuest | null;
  invitations: RemoteInvitationGuest[];
}> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/invitations`,
    {
      method: "POST",
      body: JSON.stringify(items.length === 1 ? items[0] : { items }),
    },
  );
}

export async function updateRemoteInvitation(
  weddingId: string,
  invId: string,
  input: Partial<{
    name: string;
    phone: string;
    tag: InvitationTag;
    side: InvitationSide;
    pax: number;
    sent: boolean;
    rsvpStatus: InvitationRsvpStatus;
    note: string;
  }>,
): Promise<{ invitation: RemoteInvitationGuest }> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/invitations/${encodeURIComponent(invId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export async function deleteRemoteInvitation(
  weddingId: string,
  invId: string,
): Promise<unknown> {
  return requestJson(
    `/api/v1/weddings/${encodeURIComponent(weddingId)}/invitations/${encodeURIComponent(invId)}`,
    { method: "DELETE" },
  );
}

export interface ParsedReceiptPayload {
  title: string;
  amount: number;
  expenseDate: string;
  categoryName: string;
  paymentType: PaymentType;
  note: string;
}

export async function parseReceiptWithAi(body: {
  base64Data: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  categories: string[];
}): Promise<{ ok: true; data: ParsedReceiptPayload }> {
  return requestJson<{ ok: true; data: ParsedReceiptPayload }>(
    "/api/v1/ai/parse-receipt",
    {
      method: "POST",
      body: JSON.stringify(body),
      timeoutMs: 25_000,
    },
  );
}

export async function sendGuestAiChat(body: {
  message: string;
  contextSummary: GuestAiContextSummary;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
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
