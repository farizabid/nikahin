import { createHash, randomBytes } from "node:crypto";
import {
  aiActionDrafts,
  aiChatMessages,
  and,
  asc,
  budgetCategories,
  count,
  desc,
  eq,
  expenses,
  getDb,
  gte,
  isDatabaseConfigured,
  isNull,
  savingEntries,
  savingGoals,
  sql,
  vendorSurveys,
  vendors,
  weddingConcepts,
  weddingInvitations,
  weddingInvites,
  weddingMembers,
  weddings,
} from "@repo/db";
import {
  AiActionDraftSchema,
  GuestWorkspaceSnapshotSchema,
  IsoDateStringSchema,
  NonNegativeIdrAmountSchema,
  PaymentTypeSchema,
  PositiveIdrAmountSchema,
  SafeHttpUrlSchema,
  SavingSourceSchema,
  ThemePresetSchema,
  VendorStatusSchema,
} from "@repo/validation";
import { Hono, type Context } from "hono";
import { z } from "zod";
import {
  generateWeddingAiReply,
  isGeminiConfigured,
  parseWeddingReceiptWithGemini,
  type AiContextSummary,
} from "./ai/gemini";
import { isGoogleAuthConfigured } from "./auth";
import {
  guestChatRateLimit,
  inviteAcceptRateLimit,
  isValidUuid,
  requireAuth,
  requireWeddingMember,
  uploadPresignRateLimit,
  type AppEnv,
} from "./middleware";
import {
  assertScopedStorageKey,
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  isR2Configured,
  StorageScopeError,
  validateUploadRequest,
} from "./storage";

const DEFAULT_BUDGET_CATEGORIES = [
  { name: "Venue", allocatedAmount: 0, sortOrder: 1 },
  { name: "Katering", allocatedAmount: 0, sortOrder: 2 },
  { name: "Dekorasi", allocatedAmount: 0, sortOrder: 3 },
  { name: "MUA & Busana", allocatedAmount: 0, sortOrder: 4 },
  { name: "Dokumentasi", allocatedAmount: 0, sortOrder: 5 },
  { name: "KUA & Administrasi", allocatedAmount: 0, sortOrder: 6 },
  { name: "Seserahan & Mahar", allocatedAmount: 0, sortOrder: 7 },
  { name: "Souvenir & Undangan", allocatedAmount: 0, sortOrder: 8 },
  { name: "Lain-lain", allocatedAmount: 0, sortOrder: 9 },
] as const;

const AI_DAILY_QUOTA = 50;
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const GuestChatBodySchema = z.object({
  message: z.string().trim().min(1, "Pesan tidak boleh kosong").max(1000),
  contextSummary: z.object({
    coupleLabel: z.string().trim().max(200),
    targetDate: z.string().nullable(),
    savingGoalAmount: NonNegativeIdrAmountSchema,
    totalSaved: NonNegativeIdrAmountSchema,
    totalBudget: NonNegativeIdrAmountSchema,
    totalSpent: NonNegativeIdrAmountSchema,
    categories: z.array(z.string().trim().max(120)).max(50),
    vendorsCount: z.number().int().min(0).max(1000),
    themeTitle: z.string().trim().max(160),
    themePreset: z.string().trim().max(60).optional(),
    styleTradition: z.string().trim().max(500).optional(),
    guestEstimate: z.number().int().min(0).max(50000).nullable().optional(),
    paletteHexes: z
      .array(z.string().regex(/^#[0-9a-fA-F]{6}$/))
      .max(6)
      .optional(),
    priorities: z.array(z.string().trim().max(120)).max(10).optional(),
  }),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      }),
    )
    .max(12)
    .optional(),
});

const CreateInvitationItemSchema = z.object({
  name: z.string().trim().min(1, "Nama tamu wajib diisi").max(120),
  phone: z.string().trim().max(32).optional().default(""),
  tag: z.enum(["teman", "keluarga", "tetangga", "vip"]).optional().default("teman"),
  side: z.enum(["partner_a", "partner_b", "joint"]).optional().default("joint"),
  pax: z.number().int().min(1).max(50).optional().default(1),
  note: z.string().trim().max(200).optional().default(""),
});

const CreateInvitationsBodySchema = z.union([
  CreateInvitationItemSchema,
  z.object({
    items: z.array(CreateInvitationItemSchema).min(1).max(300),
  }),
]);

const UpdateInvitationBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    phone: z.string().trim().max(32).optional(),
    tag: z.enum(["teman", "keluarga", "tetangga", "vip"]).optional(),
    side: z.enum(["partner_a", "partner_b", "joint"]).optional(),
    pax: z.number().int().min(1).max(50).optional(),
    sent: z.boolean().optional(),
    rsvpStatus: z.enum(["pending", "hadir", "tidak_hadir"]).optional(),
    note: z.string().trim().max(200).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diubah",
  });

const PublicRsvpBodySchema = z.object({
  status: z.enum(["hadir", "tidak_hadir"]),
  pax: z.number().int().min(1).max(50).optional(),
});

const CreateWeddingBodySchema = z.object({
  partnerAName: z.string().trim().min(1).max(120),
  partnerBName: z.string().trim().min(1).max(120),
  targetDate: IsoDateStringSchema.nullable().optional(),
  city: z.string().trim().max(120).optional(),
  guestEstimate: z.number().int().min(0).max(100_000).nullable().optional(),
  savingGoalAmount: PositiveIdrAmountSchema.optional(),
  themePreset: ThemePresetSchema.optional(),
  themeTitle: z.string().trim().max(160).optional(),
});

const UpdateWeddingProfileBodySchema = z
  .object({
    partnerAName: z.string().trim().min(1).max(120).optional(),
    partnerBName: z.string().trim().min(1).max(120).optional(),
    targetDate: IsoDateStringSchema.nullable().optional(),
    city: z.string().trim().max(120).optional(),
    guestEstimate: z.number().int().min(0).max(100_000).nullable().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Minimal satu field profil harus diperbarui",
  });

const UpdateSavingGoalBodySchema = z.object({
  targetAmount: NonNegativeIdrAmountSchema,
  targetDate: IsoDateStringSchema.nullable().optional(),
});

const CreateSavingEntryBodySchema = z.object({
  amount: PositiveIdrAmountSchema,
  source: SavingSourceSchema,
  entryDate: IsoDateStringSchema,
  note: z.string().trim().max(500).default(""),
});

const UpdateSavingEntryBodySchema = z
  .object({
    amount: PositiveIdrAmountSchema.optional(),
    source: SavingSourceSchema.optional(),
    entryDate: IsoDateStringSchema.optional(),
    note: z.string().trim().max(500).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Minimal satu field setoran harus diperbarui",
  });

const CreateBudgetCategoryBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  allocatedAmount: NonNegativeIdrAmountSchema.default(0),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});

const UpdateBudgetCategoryBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    allocatedAmount: NonNegativeIdrAmountSchema.optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Minimal satu field harus diperbarui",
  });

const CreateExpenseBodySchema = z.object({
  categoryId: z.string().uuid(),
  vendorId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(160),
  amount: PositiveIdrAmountSchema,
  paymentType: PaymentTypeSchema,
  expenseDate: IsoDateStringSchema,
  receiptKey: z.string().trim().min(1).max(512).nullable().optional(),
  note: z.string().trim().max(500).default(""),
});

const UpdateExpenseBodySchema = z
  .object({
    categoryId: z.string().uuid().optional(),
    vendorId: z.string().uuid().nullable().optional(),
    title: z.string().trim().min(1).max(160).optional(),
    amount: PositiveIdrAmountSchema.optional(),
    paymentType: PaymentTypeSchema.optional(),
    expenseDate: IsoDateStringSchema.optional(),
    receiptKey: z.string().trim().min(1).max(512).nullable().optional(),
    note: z.string().trim().max(500).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Minimal satu field pengeluaran harus diperbarui",
  });

const CreateVendorBodySchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(160),
  city: z.string().trim().max(120).default(""),
  contact: z.string().trim().max(160).default(""),
  initialEstimate: NonNegativeIdrAmountSchema.nullable().optional(),
  status: VendorStatusSchema.default("to_survey"),
  surveyScheduledAt: IsoDateStringSchema.nullable().optional(),
});

const UpdateVendorBodySchema = z
  .object({
    categoryId: z.string().uuid().nullable().optional(),
    name: z.string().trim().min(1).max(160).optional(),
    city: z.string().trim().max(120).optional(),
    contact: z.string().trim().max(160).optional(),
    initialEstimate: NonNegativeIdrAmountSchema.nullable().optional(),
    status: VendorStatusSchema.optional(),
    surveyScheduledAt: IsoDateStringSchema.nullable().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Minimal satu field harus diperbarui",
  });

const CreateVendorSurveyBodySchema = z.object({
  packageName: z.string().trim().max(160).default(""),
  quotedPrice: NonNegativeIdrAmountSchema.nullable().optional(),
  pros: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  cons: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  rating: z.number().int().min(1).max(5),
  notes: z.string().trim().max(2000).default(""),
  attachmentKeys: z.array(z.string().trim().min(1).max(512)).max(5).default([]),
});

const UpdateConceptBodySchema = z.object({
  themePreset: ThemePresetSchema.optional(),
  themeTitle: z.string().trim().max(160).optional(),
  styleTradition: z.string().trim().max(160).optional(),
  paletteHexes: z
    .array(z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Format hex warna tidak valid"))
    .max(10)
    .optional(),
  guestEstimate: z.number().int().min(0).max(100_000).nullable().optional(),
  priorities: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  referenceLinks: z.array(SafeHttpUrlSchema).max(20).optional(),
});

const PresignUploadBodySchema = z.object({
  folder: z.enum(["receipts", "vendor-surveys", "concept"]).default("receipts"),
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});

const DownloadUploadBodySchema = z.object({
  key: z.string().trim().min(1).max(512),
});

const ParseReceiptBodySchema = z.object({
  base64Data: z.string().min(32).max(7_200_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
  categories: z.array(z.string().trim().max(80)).max(30).default([]),
});

const AuthAiChatBodySchema = z.object({
  message: z.string().trim().min(1, "Pesan tidak boleh kosong").max(1000),
});

function toPgDate(isoDate: string): string {
  return isoDate.slice(0, 10);
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function parseJsonBody<T extends z.ZodTypeAny>(
  c: Context,
  schema: T,
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; response: Response }> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return {
      ok: false,
      response: c.json({ error: "Payload JSON tidak valid" }, 400),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: c.json(
        {
          error: "Validasi gagal",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        400,
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

async function buildWeddingContextSummary(
  weddingId: string,
): Promise<AiContextSummary> {
  const db = getDb();

  const [wedding] = await db
    .select()
    .from(weddings)
    .where(eq(weddings.id, weddingId))
    .limit(1);

  const [goal] = await db
    .select()
    .from(savingGoals)
    .where(eq(savingGoals.weddingId, weddingId))
    .limit(1);

  const entries = await db
    .select({ amount: savingEntries.amount })
    .from(savingEntries)
    .where(eq(savingEntries.weddingId, weddingId));

  const categories = await db
    .select({
      name: budgetCategories.name,
      allocatedAmount: budgetCategories.allocatedAmount,
    })
    .from(budgetCategories)
    .where(eq(budgetCategories.weddingId, weddingId));

  const expenseRows = await db
    .select({ amount: expenses.amount })
    .from(expenses)
    .where(eq(expenses.weddingId, weddingId));

  const [vendorCountRow] = await db
    .select({ total: count() })
    .from(vendors)
    .where(eq(vendors.weddingId, weddingId));

  const [concept] = await db
    .select({
      themePreset: weddingConcepts.themePreset,
      themeTitle: weddingConcepts.themeTitle,
      styleTradition: weddingConcepts.styleTradition,
      paletteHexes: weddingConcepts.paletteHexes,
      guestEstimate: weddingConcepts.guestEstimate,
      priorities: weddingConcepts.priorities,
    })
    .from(weddingConcepts)
    .where(eq(weddingConcepts.weddingId, weddingId))
    .limit(1);

  return {
    coupleLabel: wedding
      ? `${wedding.partnerAName} & ${wedding.partnerBName}`
      : "Pasangan Nikahin",
    targetDate: wedding?.targetDate ?? null,
    savingGoalAmount: goal?.targetAmount ?? 0,
    totalSaved: entries.reduce((sum, item) => sum + item.amount, 0),
    totalBudget: categories.reduce((sum, item) => sum + item.allocatedAmount, 0),
    totalSpent: expenseRows.reduce((sum, item) => sum + item.amount, 0),
    categories: categories.map((item) => item.name),
    vendorsCount: Number(vendorCountRow?.total ?? 0),
    themeTitle: concept?.themeTitle ?? "",
    themePreset: concept?.themePreset ?? "navy-gold",
    styleTradition: concept?.styleTradition ?? "",
    guestEstimate: concept?.guestEstimate ?? wedding?.guestEstimate ?? null,
    paletteHexes: concept?.paletteHexes ?? [],
    priorities: concept?.priorities ?? [],
  };
}

export const apiApp = new Hono<AppEnv>().basePath("/api/v1");

apiApp.onError((err, c) => {
  console.error("[api:error]", err instanceof Error ? err.name : "UnknownError");
  return c.json({ error: "Terjadi kesalahan internal server" }, 500);
});

// 1. Health check
apiApp.get("/health", (c) => {
  return c.json({
    ok: true,
    dbConfigured: isDatabaseConfigured(),
    geminiConfigured: isGeminiConfigured(),
    googleAuthConfigured: isGoogleAuthConfigured(),
    r2Configured: isR2Configured(),
  });
});

// 2. Guest AI chat (no auth, rate-limited 20 req/min/IP)
apiApp.post("/ai/guest-chat", guestChatRateLimit, async (c) => {
  const parsed = await parseJsonBody(c, GuestChatBodySchema);
  if (!parsed.ok) return parsed.response;

  const result = await generateWeddingAiReply({
    message: parsed.data.message,
    contextSummary: parsed.data.contextSummary,
    history: parsed.data.history,
  });

  return c.json(result, 200);
});

// 2b. AI Smart Receipt Reader (extracts preview fields only, NEVER mutates DB!)
apiApp.post("/ai/parse-receipt", guestChatRateLimit, async (c) => {
  const parsed = await parseJsonBody(c, ParseReceiptBodySchema);
  if (!parsed.ok) return parsed.response;

  const result = await parseWeddingReceiptWithGemini({
    base64Data: parsed.data.base64Data,
    mimeType: parsed.data.mimeType,
    categories: parsed.data.categories,
  });

  if (!result.ok) {
    return c.json({ error: result.error }, 422);
  }

  return c.json({ ok: true, data: result.data }, 200);
});

// 3. Get current user's wedding workspace
apiApp.get("/weddings/me", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb();

  const memberships = await db
    .select({
      weddingId: weddingMembers.weddingId,
      role: weddingMembers.role,
      joinedAt: weddingMembers.joinedAt,
    })
    .from(weddingMembers)
    .where(eq(weddingMembers.userId, user.id))
    .orderBy(desc(weddingMembers.joinedAt));

  if (memberships.length === 0) {
    return c.json({ wedding: null });
  }

  // Prefer shared couple workspace (partner role or latest joined) so invited partner always lands in the shared space
  const partnerMembership = memberships.find((m) => m.role === "partner");
  const membership = partnerMembership ?? memberships[0];
  if (!membership) {
    return c.json({ wedding: null });
  }

  const weddingId = membership.weddingId;

  const [
    [wedding],
    [goal],
    savingRows,
    categoryRows,
    expenseRows,
    vendorRows,
    surveyRows,
    [concept],
    [memberCountRow],
    aiMessageRows,
    aiDraftRows,
    invitationRows,
  ] = await Promise.all([
    db.select().from(weddings).where(eq(weddings.id, weddingId)).limit(1),
    db
      .select()
      .from(savingGoals)
      .where(eq(savingGoals.weddingId, weddingId))
      .limit(1),
    db
      .select()
      .from(savingEntries)
      .where(eq(savingEntries.weddingId, weddingId))
      .orderBy(desc(savingEntries.entryDate), desc(savingEntries.createdAt)),
    db
      .select()
      .from(budgetCategories)
      .where(eq(budgetCategories.weddingId, weddingId))
      .orderBy(asc(budgetCategories.sortOrder), asc(budgetCategories.createdAt)),
    db
      .select()
      .from(expenses)
      .where(eq(expenses.weddingId, weddingId))
      .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt)),
    db
      .select()
      .from(vendors)
      .where(eq(vendors.weddingId, weddingId))
      .orderBy(desc(vendors.createdAt)),
    db
      .select()
      .from(vendorSurveys)
      .where(eq(vendorSurveys.weddingId, weddingId))
      .orderBy(desc(vendorSurveys.createdAt)),
    db
      .select()
      .from(weddingConcepts)
      .where(eq(weddingConcepts.weddingId, weddingId))
      .limit(1),
    db
      .select({ total: count() })
      .from(weddingMembers)
      .where(eq(weddingMembers.weddingId, weddingId)),
    db
      .select()
      .from(aiChatMessages)
      .where(eq(aiChatMessages.weddingId, weddingId))
      .orderBy(desc(aiChatMessages.createdAt))
      .limit(30),
    db
      .select()
      .from(aiActionDrafts)
      .where(eq(aiActionDrafts.weddingId, weddingId)),
    db
      .select()
      .from(weddingInvitations)
      .where(eq(weddingInvitations.weddingId, weddingId))
      .orderBy(desc(weddingInvitations.createdAt))
      .catch(() => []),
  ]);

  if (!wedding) {
    return c.json({ wedding: null });
  }

  const surveysByVendor = new Map<string, typeof surveyRows>();
  for (const survey of surveyRows) {
    const existing = surveysByVendor.get(survey.vendorId) ?? [];
    existing.push(survey);
    surveysByVendor.set(survey.vendorId, existing);
  }

  const draftByMessageId = new Map<string, (typeof aiDraftRows)[number]>();
  for (const draft of aiDraftRows) {
    draftByMessageId.set(draft.messageId, draft);
  }

  const aiMessages = [...aiMessageRows].reverse().map((msg) => {
    const draft = draftByMessageId.get(msg.id);
    return {
      id: msg.id,
      role: msg.role,
      content: msg.content,
      createdAt: msg.createdAt,
      draft: draft
        ? {
            id: draft.id,
            actionType: draft.actionType,
            payload: draft.payloadJson,
            status: draft.status,
          }
        : null,
    };
  });

  return c.json({
    wedding: {
      id: wedding.id,
      profile: {
        partnerAName: wedding.partnerAName,
        partnerBName: wedding.partnerBName,
        targetDate: wedding.targetDate ?? goal?.targetDate ?? null,
        isDateUnsure: (wedding.targetDate ?? goal?.targetDate ?? null) === null,
        city: wedding.city ?? "",
        guestEstimate: wedding.guestEstimate,
      },
      savingGoalAmount: goal?.targetAmount ?? 0,
      savingEntries: savingRows,
      budgetCategories: categoryRows,
      expenses: expenseRows,
      vendors: vendorRows.map((vendor) => ({
        ...vendor,
        surveys: surveysByVendor.get(vendor.id) ?? [],
      })),
      concept: concept ?? {
        weddingId: wedding.id,
        themePreset: "navy-gold",
        themeTitle: "",
        styleTradition: "",
        paletteHexes: [],
        guestEstimate: wedding.guestEstimate ?? 0,
        priorities: [],
        referenceLinks: [],
      },
      aiMessages,
      invitations: invitationRows,
      memberCount: Number(memberCountRow?.total ?? 1),
    },
  });
});

// 4. Create new wedding workspace
apiApp.post("/weddings", requireAuth, async (c) => {
  const parsed = await parseJsonBody(c, CreateWeddingBodySchema);
  if (!parsed.ok) return parsed.response;

  const user = c.get("user");
  const db = getDb();
  const body = parsed.data;

  const created = await db.transaction(async (tx) => {
    const [wedding] = await tx
      .insert(weddings)
      .values({
        partnerAName: body.partnerAName,
        partnerBName: body.partnerBName,
        targetDate: body.targetDate ? toPgDate(body.targetDate) : null,
        city: body.city ?? null,
        guestEstimate: body.guestEstimate ?? null,
      })
      .returning();

    if (!wedding) {
      throw new Error("Gagal membuat workspace pernikahan");
    }

    await tx.insert(weddingMembers).values({
      weddingId: wedding.id,
      userId: user.id,
      role: "owner",
    });

    await tx.insert(savingGoals).values({
      weddingId: wedding.id,
      targetAmount: body.savingGoalAmount ?? 100_000_000,
      targetDate: wedding.targetDate,
    });

    await tx.insert(weddingConcepts).values({
      weddingId: wedding.id,
      themePreset: body.themePreset ?? "navy-gold",
      themeTitle: body.themeTitle ?? "",
      guestEstimate: body.guestEstimate ?? null,
    });

    await tx.insert(budgetCategories).values(
      DEFAULT_BUDGET_CATEGORIES.map((category) => ({
        weddingId: wedding.id,
        name: category.name,
        allocatedAmount: category.allocatedAmount,
        sortOrder: category.sortOrder,
      })),
    );

    return wedding;
  });

  return c.json({ weddingId: created.id, wedding: created }, 201);
});

// 5. Idempotent guest snapshot migration
apiApp.post("/weddings/migrate-guest", requireAuth, async (c) => {
  const parsed = await parseJsonBody(c, GuestWorkspaceSnapshotSchema);
  if (!parsed.ok) return parsed.response;

  const snapshot = parsed.data;
  const user = c.get("user");
  const db = getDb();

  const [existing] = await db
    .select({ id: weddings.id })
    .from(weddings)
    .where(eq(weddings.guestMigrationId, snapshot.clientMigrationId))
    .limit(1);

  if (existing) {
    const [membership] = await db
      .select({ weddingId: weddingMembers.weddingId })
      .from(weddingMembers)
      .where(
        and(
          eq(weddingMembers.weddingId, existing.id),
          eq(weddingMembers.userId, user.id),
        ),
      )
      .limit(1);

    if (!membership) {
      return c.json(
        { error: "Migration ID sudah digunakan oleh workspace lain" },
        409,
      );
    }

    return c.json({ weddingId: existing.id, alreadyMigrated: true }, 200);
  }

  const weddingId = await db.transaction(async (tx) => {
    const targetDate = snapshot.profile.targetDate
      ? toPgDate(snapshot.profile.targetDate)
      : null;

    const resolvedGuestEstimate =
      snapshot.profile.guestEstimate ?? snapshot.concept.guestEstimate ?? null;

    const [wedding] = await tx
      .insert(weddings)
      .values({
        partnerAName: snapshot.profile.partnerAName,
        partnerBName: snapshot.profile.partnerBName,
        targetDate,
        city: snapshot.profile.city?.trim() || null,
        guestEstimate: resolvedGuestEstimate,
        guestMigrationId: snapshot.clientMigrationId,
      })
      .returning();

    if (!wedding) {
      throw new Error("Gagal migrasi workspace");
    }

    await tx.insert(weddingMembers).values({
      weddingId: wedding.id,
      userId: user.id,
      role: "owner",
    });

    await tx.insert(savingGoals).values({
      weddingId: wedding.id,
      targetAmount: snapshot.savingGoalAmount,
      targetDate,
    });

    if (snapshot.savingEntries.length > 0) {
      await tx.insert(savingEntries).values(
        snapshot.savingEntries.map((entry) => ({
          weddingId: wedding.id,
          amount: entry.amount,
          source: entry.source,
          entryDate: toPgDate(entry.entryDate),
          note: entry.note,
          createdBy: user.id,
        })),
      );
    }

    const categoriesToInsert =
      snapshot.budgetCategories.length > 0
        ? snapshot.budgetCategories.map((cat, idx) => ({
            clientId: cat.id,
            name: cat.name,
            allocatedAmount: cat.allocatedAmount,
            sortOrder: idx + 1,
          }))
        : DEFAULT_BUDGET_CATEGORIES.map((cat) => ({
            clientId: "",
            name: cat.name,
            allocatedAmount: cat.allocatedAmount,
            sortOrder: cat.sortOrder,
          }));

    const insertedCategories = await tx
      .insert(budgetCategories)
      .values(
        categoriesToInsert.map((cat) => ({
          weddingId: wedding.id,
          name: cat.name,
          allocatedAmount: cat.allocatedAmount,
          sortOrder: cat.sortOrder,
        })),
      )
      .returning();

    const categoryIdMap = new Map<string, string>();
    const categoryNameMap = new Map<string, string>();
    insertedCategories.forEach((row, index) => {
      const source = categoriesToInsert[index];
      if (source?.clientId) {
        categoryIdMap.set(source.clientId, row.id);
      }
      categoryNameMap.set(row.name.toLowerCase(), row.id);
    });

    const fallbackCategoryId = insertedCategories[0]?.id;

    // Insert vendors first so migrated expenses can keep their vendorId link
    const vendorIdMap = new Map<string, string>();
    for (const vendor of snapshot.vendors) {
      const matchedCategoryId =
        categoryNameMap.get(vendor.category.toLowerCase()) ?? null;

      const parsedSchedule = vendor.surveyScheduledAt
        ? new Date(vendor.surveyScheduledAt)
        : null;
      const validSchedule =
        parsedSchedule && !Number.isNaN(parsedSchedule.getTime())
          ? parsedSchedule
          : null;

      const [insertedVendor] = await tx
        .insert(vendors)
        .values({
          weddingId: wedding.id,
          categoryId: matchedCategoryId,
          name: vendor.name,
          city: vendor.city,
          contact: vendor.contact ?? "",
          initialEstimate: vendor.quotedPrice,
          status: vendor.status,
          surveyScheduledAt: validSchedule,
        })
        .returning();

      if (insertedVendor) {
        vendorIdMap.set(vendor.id, insertedVendor.id);
        const hasSurveyData =
          vendor.rating >= 1 ||
          vendor.notes.trim().length > 0 ||
          Boolean(vendor.packageName?.trim()) ||
          (vendor.pros?.length ?? 0) > 0 ||
          (vendor.cons?.length ?? 0) > 0;
        if (hasSurveyData) {
          const clampedRating = Math.min(
            5,
            Math.max(1, Math.round(vendor.rating || 3)),
          );
          await tx.insert(vendorSurveys).values({
            weddingId: wedding.id,
            vendorId: insertedVendor.id,
            packageName: vendor.packageName?.trim() ?? "",
            quotedPrice: vendor.quotedPrice,
            pros: vendor.pros ?? [],
            cons: vendor.cons ?? [],
            rating: clampedRating,
            notes: vendor.notes,
          });
        }
      }
    }

    if (snapshot.expenses.length > 0 && fallbackCategoryId) {
      await tx.insert(expenses).values(
        snapshot.expenses.map((expense) => ({
          weddingId: wedding.id,
          categoryId:
            categoryIdMap.get(expense.categoryId) ?? fallbackCategoryId,
          vendorId: expense.vendorId
            ? (vendorIdMap.get(expense.vendorId) ?? null)
            : null,
          title: expense.title,
          amount: expense.amount,
          paymentType: expense.paymentType,
          expenseDate: toPgDate(expense.expenseDate),
          note: expense.note,
        })),
      );
    }

    await tx.insert(weddingConcepts).values({
      weddingId: wedding.id,
      themePreset: snapshot.concept.themePreset,
      themeTitle: snapshot.concept.themeTitle,
      styleTradition: snapshot.concept.styleNote,
      guestEstimate: resolvedGuestEstimate ?? 0,
    });

    return wedding.id;
  });

  return c.json({ weddingId, alreadyMigrated: false }, 201);
});

// 6. Accept partner invite (atomic FOR UPDATE lock, max 2 members)
apiApp.post("/invites/:code/accept", inviteAcceptRateLimit, requireAuth, async (c) => {
  const code = c.req.param("code")?.trim();
  if (!code || code.length < 8 || code.length > 128) {
    return c.json({ error: "Kode undangan tidak valid" }, 400);
  }

  const user = c.get("user");
  const db = getDb();
  const codeHash = sha256Hex(code);

  const outcome = await db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(weddingInvites)
      .where(
        and(
          eq(weddingInvites.codeHash, codeHash),
          isNull(weddingInvites.usedAt),
        ),
      )
      .limit(1);

    if (!invite) {
      return { status: 404 as const, body: { error: "Kode undangan tidak ditemukan atau sudah digunakan" } };
    }

    if (invite.expiresAt.getTime() <= Date.now()) {
      return { status: 410 as const, body: { error: "Kode undangan sudah kedaluwarsa" } };
    }

    // Lock the wedding row atomically to prevent race conditions exceeding 2 members
    await tx.execute(
      sql`SELECT id FROM weddings WHERE id = ${invite.weddingId} FOR UPDATE`,
    );

    const existingMembers = await tx
      .select({ userId: weddingMembers.userId, role: weddingMembers.role })
      .from(weddingMembers)
      .where(eq(weddingMembers.weddingId, invite.weddingId));

    const alreadyMember = existingMembers.find((m) => m.userId === user.id);
    if (alreadyMember) {
      return {
        status: 200 as const,
        body: {
          weddingId: invite.weddingId,
          role: alreadyMember.role,
          alreadyMember: true,
        },
      };
    }

    if (existingMembers.length >= 2) {
      return {
        status: 409 as const,
        body: { error: "Workspace sudah penuh (maksimal 2 pasangan)" },
      };
    }

    await tx.insert(weddingMembers).values({
      weddingId: invite.weddingId,
      userId: user.id,
      role: "partner",
    });

    const now = new Date();
    // Mark current invite as used and invalidate any other active invites for this wedding
    await tx
      .update(weddingInvites)
      .set({ usedAt: now })
      .where(
        and(
          eq(weddingInvites.weddingId, invite.weddingId),
          isNull(weddingInvites.usedAt),
        ),
      );

    return {
      status: 200 as const,
      body: { weddingId: invite.weddingId, role: "partner", alreadyMember: false },
    };
  });

  return c.json(outcome.body, outcome.status);
});

// Tenant-scoped wedding routes
const weddingRoutes = new Hono<AppEnv>();
weddingRoutes.use("*", requireAuth, requireWeddingMember);

// 6b. Update wedding profile (ST-01 AC1)
weddingRoutes.patch("/", async (c) => {
  const parsed = await parseJsonBody(c, UpdateWeddingProfileBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const data = parsed.data;

  const updateSet: Record<string, unknown> = {};
  if (data.partnerAName !== undefined) updateSet.partnerAName = data.partnerAName;
  if (data.partnerBName !== undefined) updateSet.partnerBName = data.partnerBName;
  if (data.targetDate !== undefined) {
    updateSet.targetDate = data.targetDate ? toPgDate(data.targetDate) : null;
  }
  if (data.city !== undefined) updateSet.city = data.city;
  if (data.guestEstimate !== undefined) updateSet.guestEstimate = data.guestEstimate;

  const [updated] = await db
    .update(weddings)
    .set(updateSet)
    .where(eq(weddings.id, weddingId))
    .returning();

  if (!updated) {
    return c.json({ error: "Workspace pernikahan tidak ditemukan" }, 404);
  }

  return c.json({ wedding: updated });
});

// 7. Create invite code
weddingRoutes.post("/invites", async (c) => {
  const weddingId = c.get("weddingId");
  const user = c.get("user");
  const db = getDb();

  const [memberRow] = await db
    .select({ total: count() })
    .from(weddingMembers)
    .where(eq(weddingMembers.weddingId, weddingId));

  if (Number(memberRow?.total ?? 0) >= 2) {
    return c.json(
      { error: "Workspace sudah penuh (maksimal 2 pasangan)" },
      409,
    );
  }

  const code = randomBytes(16).toString("base64url");
  const codeHash = sha256Hex(code);
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

  await db.insert(weddingInvites).values({
    weddingId,
    codeHash,
    expiresAt,
    createdBy: user.id,
  });

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    "http://localhost:3000";

  return c.json(
    {
      code,
      inviteUrl: `${baseUrl.replace(/\/$/, "")}/invite/${code}`,
      expiresAt: expiresAt.toISOString(),
    },
    201,
  );
});

// 8. Savings goal & entries
weddingRoutes.patch("/savings/goal", async (c) => {
  const parsed = await parseJsonBody(c, UpdateSavingGoalBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const targetDate = parsed.data.targetDate
    ? toPgDate(parsed.data.targetDate)
    : parsed.data.targetDate === null
      ? null
      : undefined;

  const [goal] = await db
    .insert(savingGoals)
    .values({
      weddingId,
      targetAmount: parsed.data.targetAmount,
      targetDate: targetDate ?? null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: savingGoals.weddingId,
      set: {
        targetAmount: parsed.data.targetAmount,
        ...(targetDate !== undefined ? { targetDate } : {}),
        updatedAt: new Date(),
      },
    })
    .returning();

  if (targetDate !== undefined) {
    await db
      .update(weddings)
      .set({ targetDate })
      .where(eq(weddings.id, weddingId));
  }

  return c.json({ goal });
});

weddingRoutes.post("/savings/entries", async (c) => {
  const parsed = await parseJsonBody(c, CreateSavingEntryBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const user = c.get("user");
  const db = getDb();

  const [entry] = await db
    .insert(savingEntries)
    .values({
      weddingId,
      amount: parsed.data.amount,
      source: parsed.data.source,
      entryDate: toPgDate(parsed.data.entryDate),
      note: parsed.data.note,
      createdBy: user.id,
    })
    .returning();

  return c.json({ entry }, 201);
});

weddingRoutes.patch("/savings/entries/:entryId", async (c) => {
  const entryId = c.req.param("entryId");
  if (!entryId || !isValidUuid(entryId)) {
    return c.json({ error: "entryId tidak valid" }, 400);
  }

  const parsed = await parseJsonBody(c, UpdateSavingEntryBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const data = parsed.data;

  const updateSet: Record<string, unknown> = {};
  if (data.amount !== undefined) updateSet.amount = data.amount;
  if (data.source !== undefined) updateSet.source = data.source;
  if (data.entryDate !== undefined) updateSet.entryDate = toPgDate(data.entryDate);
  if (data.note !== undefined) updateSet.note = data.note;

  const [updated] = await db
    .update(savingEntries)
    .set(updateSet)
    .where(
      and(eq(savingEntries.id, entryId), eq(savingEntries.weddingId, weddingId)),
    )
    .returning();

  if (!updated) {
    return c.json({ error: "Catatan tabungan tidak ditemukan" }, 404);
  }

  return c.json({ entry: updated });
});

weddingRoutes.delete("/savings/entries/:entryId", async (c) => {
  const entryId = c.req.param("entryId");
  if (!entryId || !isValidUuid(entryId)) {
    return c.json({ error: "entryId tidak valid" }, 400);
  }

  const weddingId = c.get("weddingId");
  const db = getDb();

  const deleted = await db
    .delete(savingEntries)
    .where(
      and(eq(savingEntries.id, entryId), eq(savingEntries.weddingId, weddingId)),
    )
    .returning({ id: savingEntries.id });

  if (deleted.length === 0) {
    return c.json({ error: "Catatan tabungan tidak ditemukan" }, 404);
  }

  return c.json({ ok: true, id: entryId });
});

// 9. Budget categories
weddingRoutes.post("/budget/categories", async (c) => {
  const parsed = await parseJsonBody(c, CreateBudgetCategoryBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();

  const [category] = await db
    .insert(budgetCategories)
    .values({
      weddingId,
      name: parsed.data.name,
      allocatedAmount: parsed.data.allocatedAmount,
      sortOrder: parsed.data.sortOrder ?? 0,
    })
    .returning();

  return c.json({ category }, 201);
});

weddingRoutes.patch("/budget/categories/:categoryId", async (c) => {
  const categoryId = c.req.param("categoryId");
  if (!categoryId || !isValidUuid(categoryId)) {
    return c.json({ error: "categoryId tidak valid" }, 400);
  }

  const parsed = await parseJsonBody(c, UpdateBudgetCategoryBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();

  const [updated] = await db
    .update(budgetCategories)
    .set(parsed.data)
    .where(
      and(
        eq(budgetCategories.id, categoryId),
        eq(budgetCategories.weddingId, weddingId),
      ),
    )
    .returning();

  if (!updated) {
    return c.json({ error: "Kategori budget tidak ditemukan" }, 404);
  }

  return c.json({ category: updated });
});

weddingRoutes.delete("/budget/categories/:categoryId", async (c) => {
  const categoryId = c.req.param("categoryId");
  if (!categoryId || !isValidUuid(categoryId)) {
    return c.json({ error: "categoryId tidak valid" }, 400);
  }

  const weddingId = c.get("weddingId");
  const db = getDb();

  const [relatedExpenses] = await db
    .select({ total: count() })
    .from(expenses)
    .where(
      and(
        eq(expenses.categoryId, categoryId),
        eq(expenses.weddingId, weddingId),
      ),
    );

  if (Number(relatedExpenses?.total ?? 0) > 0) {
    return c.json(
      { error: "Kategori tidak dapat dihapus karena masih memiliki pengeluaran terkait" },
      409,
    );
  }

  const deleted = await db
    .delete(budgetCategories)
    .where(
      and(
        eq(budgetCategories.id, categoryId),
        eq(budgetCategories.weddingId, weddingId),
      ),
    )
    .returning({ id: budgetCategories.id });

  if (deleted.length === 0) {
    return c.json({ error: "Kategori budget tidak ditemukan" }, 404);
  }

  return c.json({ ok: true, id: categoryId });
});

// 10. Expenses
weddingRoutes.post("/expenses", async (c) => {
  const parsed = await parseJsonBody(c, CreateExpenseBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const data = parsed.data;

  const [category] = await db
    .select({ id: budgetCategories.id })
    .from(budgetCategories)
    .where(
      and(
        eq(budgetCategories.id, data.categoryId),
        eq(budgetCategories.weddingId, weddingId),
      ),
    )
    .limit(1);

  if (!category) {
    return c.json({ error: "Kategori budget tidak ditemukan pada workspace ini" }, 404);
  }

  if (data.vendorId) {
    const [vendor] = await db
      .select({ id: vendors.id })
      .from(vendors)
      .where(
        and(eq(vendors.id, data.vendorId), eq(vendors.weddingId, weddingId)),
      )
      .limit(1);

    if (!vendor) {
      return c.json({ error: "Vendor tidak ditemukan pada workspace ini" }, 404);
    }
  }

  if (data.receiptKey) {
    try {
      assertScopedStorageKey(weddingId, data.receiptKey);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : "receiptKey tidak valid" },
        400,
      );
    }
  }

  const [expense] = await db
    .insert(expenses)
    .values({
      weddingId,
      categoryId: data.categoryId,
      vendorId: data.vendorId ?? null,
      title: data.title,
      amount: data.amount,
      paymentType: data.paymentType,
      expenseDate: toPgDate(data.expenseDate),
      receiptKey: data.receiptKey ?? null,
      note: data.note,
    })
    .returning();

  return c.json({ expense }, 201);
});

weddingRoutes.patch("/expenses/:expenseId", async (c) => {
  const expenseId = c.req.param("expenseId");
  if (!expenseId || !isValidUuid(expenseId)) {
    return c.json({ error: "expenseId tidak valid" }, 400);
  }

  const parsed = await parseJsonBody(c, UpdateExpenseBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const data = parsed.data;

  if (data.categoryId) {
    const [cat] = await db
      .select({ id: budgetCategories.id })
      .from(budgetCategories)
      .where(
        and(
          eq(budgetCategories.id, data.categoryId),
          eq(budgetCategories.weddingId, weddingId),
        ),
      )
      .limit(1);
    if (!cat) {
      return c.json({ error: "Kategori budget tidak ditemukan pada workspace ini" }, 404);
    }
  }

  if (data.vendorId) {
    const [vendor] = await db
      .select({ id: vendors.id })
      .from(vendors)
      .where(and(eq(vendors.id, data.vendorId), eq(vendors.weddingId, weddingId)))
      .limit(1);
    if (!vendor) {
      return c.json({ error: "Vendor tidak ditemukan pada workspace ini" }, 404);
    }
  }

  if (data.receiptKey) {
    try {
      assertScopedStorageKey(weddingId, data.receiptKey);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : "receiptKey tidak valid" },
        400,
      );
    }
  }

  const updateSet: Record<string, unknown> = {};
  if (data.categoryId !== undefined) updateSet.categoryId = data.categoryId;
  if (data.vendorId !== undefined) updateSet.vendorId = data.vendorId;
  if (data.title !== undefined) updateSet.title = data.title;
  if (data.amount !== undefined) updateSet.amount = data.amount;
  if (data.paymentType !== undefined) updateSet.paymentType = data.paymentType;
  if (data.expenseDate !== undefined) updateSet.expenseDate = toPgDate(data.expenseDate);
  if (data.receiptKey !== undefined) updateSet.receiptKey = data.receiptKey;
  if (data.note !== undefined) updateSet.note = data.note;

  const [updated] = await db
    .update(expenses)
    .set(updateSet)
    .where(and(eq(expenses.id, expenseId), eq(expenses.weddingId, weddingId)))
    .returning();

  if (!updated) {
    return c.json({ error: "Pengeluaran tidak ditemukan" }, 404);
  }

  return c.json({ expense: updated });
});

weddingRoutes.delete("/expenses/:expenseId", async (c) => {
  const expenseId = c.req.param("expenseId");
  if (!expenseId || !isValidUuid(expenseId)) {
    return c.json({ error: "expenseId tidak valid" }, 400);
  }

  const weddingId = c.get("weddingId");
  const db = getDb();

  const deleted = await db
    .delete(expenses)
    .where(and(eq(expenses.id, expenseId), eq(expenses.weddingId, weddingId)))
    .returning({ id: expenses.id });

  if (deleted.length === 0) {
    return c.json({ error: "Pengeluaran tidak ditemukan" }, 404);
  }

  return c.json({ ok: true, id: expenseId });
});

// 11. Vendors & Surveys
weddingRoutes.post("/vendors", async (c) => {
  const parsed = await parseJsonBody(c, CreateVendorBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const data = parsed.data;

  if (data.categoryId) {
    const [category] = await db
      .select({ id: budgetCategories.id })
      .from(budgetCategories)
      .where(
        and(
          eq(budgetCategories.id, data.categoryId),
          eq(budgetCategories.weddingId, weddingId),
        ),
      )
      .limit(1);

    if (!category) {
      return c.json({ error: "Kategori budget tidak ditemukan pada workspace ini" }, 404);
    }
  }

  const [vendor] = await db
    .insert(vendors)
    .values({
      weddingId,
      categoryId: data.categoryId ?? null,
      name: data.name,
      city: data.city,
      contact: data.contact,
      initialEstimate: data.initialEstimate ?? null,
      status: data.status,
      surveyScheduledAt: data.surveyScheduledAt
        ? new Date(data.surveyScheduledAt)
        : null,
    })
    .returning();

  return c.json({ vendor }, 201);
});

weddingRoutes.patch("/vendors/:vendorId", async (c) => {
  const vendorId = c.req.param("vendorId");
  if (!vendorId || !isValidUuid(vendorId)) {
    return c.json({ error: "vendorId tidak valid" }, 400);
  }

  const parsed = await parseJsonBody(c, UpdateVendorBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const data = parsed.data;

  if (data.categoryId) {
    const [category] = await db
      .select({ id: budgetCategories.id })
      .from(budgetCategories)
      .where(
        and(
          eq(budgetCategories.id, data.categoryId),
          eq(budgetCategories.weddingId, weddingId),
        ),
      )
      .limit(1);

    if (!category) {
      return c.json({ error: "Kategori budget tidak ditemukan pada workspace ini" }, 404);
    }
  }

  const [updated] = await db
    .update(vendors)
    .set({
      ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.city !== undefined ? { city: data.city } : {}),
      ...(data.contact !== undefined ? { contact: data.contact } : {}),
      ...(data.initialEstimate !== undefined
        ? { initialEstimate: data.initialEstimate }
        : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.surveyScheduledAt !== undefined
        ? {
            surveyScheduledAt: data.surveyScheduledAt
              ? new Date(data.surveyScheduledAt)
              : null,
          }
        : {}),
    })
    .where(and(eq(vendors.id, vendorId), eq(vendors.weddingId, weddingId)))
    .returning();

  if (!updated) {
    return c.json({ error: "Vendor tidak ditemukan" }, 404);
  }

  return c.json({ vendor: updated });
});

weddingRoutes.delete("/vendors/:vendorId", async (c) => {
  const vendorId = c.req.param("vendorId");
  if (!vendorId || !isValidUuid(vendorId)) {
    return c.json({ error: "vendorId tidak valid" }, 400);
  }

  const weddingId = c.get("weddingId");
  const db = getDb();

  const deleted = await db
    .delete(vendors)
    .where(and(eq(vendors.id, vendorId), eq(vendors.weddingId, weddingId)))
    .returning({ id: vendors.id });

  if (deleted.length === 0) {
    return c.json({ error: "Vendor tidak ditemukan" }, 404);
  }

  return c.json({ ok: true, id: vendorId });
});

weddingRoutes.post("/vendors/:vendorId/surveys", async (c) => {
  const vendorId = c.req.param("vendorId");
  if (!vendorId || !isValidUuid(vendorId)) {
    return c.json({ error: "vendorId tidak valid" }, 400);
  }

  const parsed = await parseJsonBody(c, CreateVendorSurveyBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();

  const [vendor] = await db
    .select({ id: vendors.id })
    .from(vendors)
    .where(and(eq(vendors.id, vendorId), eq(vendors.weddingId, weddingId)))
    .limit(1);

  if (!vendor) {
    return c.json({ error: "Vendor tidak ditemukan" }, 404);
  }

  for (const key of parsed.data.attachmentKeys) {
    try {
      assertScopedStorageKey(weddingId, key);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : "Lampiran tidak valid" },
        400,
      );
    }
  }

  const [survey] = await db
    .insert(vendorSurveys)
    .values({
      weddingId,
      vendorId,
      packageName: parsed.data.packageName,
      quotedPrice: parsed.data.quotedPrice ?? null,
      pros: parsed.data.pros,
      cons: parsed.data.cons,
      rating: parsed.data.rating,
      notes: parsed.data.notes,
      attachmentKeys: parsed.data.attachmentKeys,
    })
    .returning();

  return c.json({ survey }, 201);
});

// 12. Wedding Concept
weddingRoutes.patch("/concept", async (c) => {
  const parsed = await parseJsonBody(c, UpdateConceptBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const data = parsed.data;

  const [concept] = await db
    .insert(weddingConcepts)
    .values({
      weddingId,
      themePreset: data.themePreset ?? "navy-gold",
      themeTitle: data.themeTitle ?? "",
      styleTradition: data.styleTradition ?? "",
      paletteHexes: data.paletteHexes ?? [],
      guestEstimate: data.guestEstimate ?? null,
      priorities: data.priorities ?? [],
      referenceLinks: data.referenceLinks ?? [],
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: weddingConcepts.weddingId,
      set: {
        ...(data.themePreset !== undefined ? { themePreset: data.themePreset } : {}),
        ...(data.themeTitle !== undefined ? { themeTitle: data.themeTitle } : {}),
        ...(data.styleTradition !== undefined
          ? { styleTradition: data.styleTradition }
          : {}),
        ...(data.paletteHexes !== undefined
          ? { paletteHexes: data.paletteHexes }
          : {}),
        ...(data.guestEstimate !== undefined
          ? { guestEstimate: data.guestEstimate }
          : {}),
        ...(data.priorities !== undefined ? { priorities: data.priorities } : {}),
        ...(data.referenceLinks !== undefined
          ? { referenceLinks: data.referenceLinks }
          : {}),
        updatedAt: new Date(),
      },
    })
    .returning();

  return c.json({ concept });
});

// 12b. Wedding Invitations (synced couple guest list, single + bulk insert)
weddingRoutes.post("/invitations", async (c) => {
  const parsed = await parseJsonBody(c, CreateInvitationsBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const items = "items" in parsed.data ? parsed.data.items : [parsed.data];

  const inserted = await db
    .insert(weddingInvitations)
    .values(
      items.map((item) => ({
        weddingId,
        name: item.name,
        phone: item.phone,
        tag: item.tag,
        side: item.side,
        pax: item.pax,
        note: item.note,
      })),
    )
    .returning();

  return c.json(
    {
      invitation: inserted[0] ?? null,
      invitations: inserted,
    },
    201,
  );
});

weddingRoutes.patch("/invitations/:invId", async (c) => {
  const invId = c.req.param("invId");
  if (!invId || !isValidUuid(invId)) {
    return c.json({ error: "invId tidak valid" }, 400);
  }

  const parsed = await parseJsonBody(c, UpdateInvitationBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const db = getDb();
  const data = parsed.data;

  const updateSet: Record<string, unknown> = {};
  if (data.name !== undefined) updateSet.name = data.name;
  if (data.phone !== undefined) updateSet.phone = data.phone;
  if (data.tag !== undefined) updateSet.tag = data.tag;
  if (data.side !== undefined) updateSet.side = data.side;
  if (data.pax !== undefined) updateSet.pax = data.pax;
  if (data.note !== undefined) updateSet.note = data.note;
  if (data.sent !== undefined) {
    updateSet.sent = data.sent;
    updateSet.sentAt = data.sent ? new Date() : null;
  }
  if (data.rsvpStatus !== undefined) {
    updateSet.rsvpStatus = data.rsvpStatus;
    updateSet.rsvpAt = data.rsvpStatus === "pending" ? null : new Date();
  }

  const [updated] = await db
    .update(weddingInvitations)
    .set(updateSet)
    .where(
      and(
        eq(weddingInvitations.id, invId),
        eq(weddingInvitations.weddingId, weddingId),
      ),
    )
    .returning();

  if (!updated) {
    return c.json({ error: "Tamu undangan tidak ditemukan" }, 404);
  }

  return c.json({ invitation: updated });
});

weddingRoutes.delete("/invitations/:invId", async (c) => {
  const invId = c.req.param("invId");
  if (!invId || !isValidUuid(invId)) {
    return c.json({ error: "invId tidak valid" }, 400);
  }

  const weddingId = c.get("weddingId");
  const db = getDb();

  const deleted = await db
    .delete(weddingInvitations)
    .where(
      and(
        eq(weddingInvitations.id, invId),
        eq(weddingInvitations.weddingId, weddingId),
      ),
    )
    .returning({ id: weddingInvitations.id });

  if (deleted.length === 0) {
    return c.json({ error: "Tamu undangan tidak ditemukan" }, 404);
  }

  return c.json({ ok: true });
});

// Public RSVP endpoint for digital wedding invitation integration (no auth; scoped strictly to valid invitation UUID)
apiApp.post("/public/rsvp/:invId", guestChatRateLimit, async (c) => {
  const invId = c.req.param("invId");
  if (!invId || !isValidUuid(invId)) {
    return c.json({ error: "ID undangan tidak valid" }, 400);
  }

  const parsed = await parseJsonBody(c, PublicRsvpBodySchema);
  if (!parsed.ok) return parsed.response;

  const db = getDb();
  const [updated] = await db
    .update(weddingInvitations)
    .set({
      rsvpStatus: parsed.data.status,
      rsvpAt: new Date(),
      ...(parsed.data.pax !== undefined ? { pax: parsed.data.pax } : {}),
    })
    .where(eq(weddingInvitations.id, invId))
    .returning({
      id: weddingInvitations.id,
      name: weddingInvitations.name,
      pax: weddingInvitations.pax,
      rsvpStatus: weddingInvitations.rsvpStatus,
      rsvpAt: weddingInvitations.rsvpAt,
    });

  if (!updated) {
    return c.json({ error: "Tamu undangan tidak ditemukan" }, 404);
  }

  return c.json({ ok: true, invitation: updated });
});

// 13. Private R2 Uploads (presign PUT & GET)
weddingRoutes.post("/uploads/presign", uploadPresignRateLimit, async (c) => {
  const parsed = await parseJsonBody(c, PresignUploadBodySchema);
  if (!parsed.ok) return parsed.response;

  const validation = validateUploadRequest({
    fileName: parsed.data.fileName,
    contentType: parsed.data.contentType,
    sizeBytes: parsed.data.sizeBytes,
  });

  if (!validation.ok) {
    return c.json({ error: validation.error }, 400);
  }

  if (!isR2Configured()) {
    return c.json({ error: "Storage R2 belum dikonfigurasi (.env)" }, 503);
  }

  const weddingId = c.get("weddingId");
  const result = await createPresignedUploadUrl({
    weddingId,
    folder: parsed.data.folder,
    fileName: parsed.data.fileName,
    contentType: parsed.data.contentType,
    sizeBytes: parsed.data.sizeBytes,
  });

  return c.json(result, 200);
});

weddingRoutes.post("/uploads/download", async (c) => {
  const parsed = await parseJsonBody(c, DownloadUploadBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");

  try {
    assertScopedStorageKey(weddingId, parsed.data.key);
  } catch (err) {
    const status = err instanceof StorageScopeError ? 403 : 400;
    return c.json(
      { error: err instanceof Error ? err.message : "Akses file ditolak" },
      status,
    );
  }

  if (!isR2Configured()) {
    return c.json({ error: "Storage R2 belum dikonfigurasi (.env)" }, 503);
  }

  const result = await createPresignedDownloadUrl({
    weddingId,
    key: parsed.data.key,
  });

  return c.json(result, 200);
});

// 14. Authenticated AI Chat + Human-in-the-Loop Drafts
weddingRoutes.post("/ai/chat", async (c) => {
  const parsed = await parseJsonBody(c, AuthAiChatBodySchema);
  if (!parsed.ok) return parsed.response;

  const weddingId = c.get("weddingId");
  const user = c.get("user");
  const db = getDb();

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [quotaRow] = await db
    .select({ total: count() })
    .from(aiChatMessages)
    .where(
      and(
        eq(aiChatMessages.weddingId, weddingId),
        eq(aiChatMessages.role, "user"),
        gte(aiChatMessages.createdAt, startOfDay),
      ),
    );

  const usedToday = Number(quotaRow?.total ?? 0);
  if (usedToday >= AI_DAILY_QUOTA) {
    return c.json(
      {
        error: `Kuota harian AI tercapai (maksimal ${AI_DAILY_QUOTA} pesan per hari)`,
        remainingQuota: 0,
      },
      429,
    );
  }

  const [contextSummary, recentMessages] = await Promise.all([
    buildWeddingContextSummary(weddingId),
    db
      .select({
        role: aiChatMessages.role,
        content: aiChatMessages.content,
      })
      .from(aiChatMessages)
      .where(eq(aiChatMessages.weddingId, weddingId))
      .orderBy(desc(aiChatMessages.createdAt))
      .limit(10),
  ]);

  const history = recentMessages.reverse();

  const aiResult = await generateWeddingAiReply({
    message: parsed.data.message,
    contextSummary,
    history,
  });

  const saved = await db.transaction(async (tx) => {
    const nowMs = Date.now();
    await tx.insert(aiChatMessages).values({
      weddingId,
      userId: user.id,
      role: "user",
      content: parsed.data.message,
      createdAt: new Date(nowMs),
    });

    const [assistantMsg] = await tx
      .insert(aiChatMessages)
      .values({
        weddingId,
        userId: user.id,
        role: "assistant",
        content: aiResult.reply,
        createdAt: new Date(nowMs + 1),
      })
      .returning();

    if (!assistantMsg) {
      throw new Error("Gagal menyimpan pesan asisten AI");
    }

    let persistedDraft: {
      id: string;
      actionType: string;
      payload: Record<string, unknown>;
    } | null = null;

    if (aiResult.draft) {
      const validatedDraft = AiActionDraftSchema.safeParse(aiResult.draft);
      if (validatedDraft.success) {
        const [draftRow] = await tx
          .insert(aiActionDrafts)
          .values({
            weddingId,
            messageId: assistantMsg.id,
            actionType: validatedDraft.data.actionType,
            payloadJson: validatedDraft.data.payload as Record<string, unknown>,
            status: "pending",
          })
          .returning();

        if (draftRow) {
          persistedDraft = {
            id: draftRow.id,
            actionType: draftRow.actionType,
            payload: draftRow.payloadJson,
          };
        }
      }
    }

    return {
      messageId: assistantMsg.id,
      draft: persistedDraft,
    };
  });

  return c.json({
    messageId: saved.messageId,
    reply: aiResult.reply,
    draft: saved.draft,
    remainingQuota: Math.max(0, AI_DAILY_QUOTA - (usedToday + 1)),
    mode: aiResult.mode,
  });
});

weddingRoutes.post("/ai/drafts/:draftId/confirm", async (c) => {
  const draftId = c.req.param("draftId");
  if (!draftId || !isValidUuid(draftId)) {
    return c.json({ error: "draftId tidak valid" }, 400);
  }

  const weddingId = c.get("weddingId");
  const user = c.get("user");
  const db = getDb();

  let outcome:
    | { status: 200; body: { ok: true; actionType: string; recordId: string } }
    | { status: 400 | 404 | 409; body: { error: string } };
  try {
    outcome = await db.transaction(async (tx) => {
    // Atomically claim the pending draft inside the transaction to prevent double-click race conditions
    const [draft] = await tx
      .update(aiActionDrafts)
      .set({
        status: "confirmed",
        confirmedBy: user.id,
        confirmedAt: new Date(),
      })
      .where(
        and(
          eq(aiActionDrafts.id, draftId),
          eq(aiActionDrafts.weddingId, weddingId),
          eq(aiActionDrafts.status, "pending"),
        ),
      )
      .returning();

    if (!draft) {
      const [existing] = await tx
        .select({ status: aiActionDrafts.status })
        .from(aiActionDrafts)
        .where(
          and(
            eq(aiActionDrafts.id, draftId),
            eq(aiActionDrafts.weddingId, weddingId),
          ),
        )
        .limit(1);

      if (!existing) {
        return { status: 404 as const, body: { error: "Draf AI tidak ditemukan" } };
      }

      return {
        status: 409 as const,
        body: { error: "Draf AI sudah dikonfirmasi atau dibatalkan" },
      };
    }

    const validated = AiActionDraftSchema.safeParse({
      actionType: draft.actionType,
      payload: draft.payloadJson,
    });

    if (!validated.success) {
      throw new Error("INVALID_AI_DRAFT_PAYLOAD");
    }

    const action = validated.data;
    let recordId = "";

    switch (action.actionType) {
      case "create_saving": {
        const [entry] = await tx
          .insert(savingEntries)
          .values({
            weddingId,
            amount: action.payload.amount,
            source: action.payload.source,
            entryDate: toPgDate(action.payload.entryDate),
            note: action.payload.note,
            createdBy: user.id,
          })
          .returning({ id: savingEntries.id });
        recordId = entry?.id ?? "";
        break;
      }
      case "create_expense": {
        const existingCategories = await tx
          .select({ id: budgetCategories.id, name: budgetCategories.name })
          .from(budgetCategories)
          .where(eq(budgetCategories.weddingId, weddingId))
          .orderBy(asc(budgetCategories.sortOrder));

        let resolvedCategoryId: string | undefined;

        if (action.payload.categoryId) {
          resolvedCategoryId = existingCategories.find(
            (cat) => cat.id === action.payload.categoryId,
          )?.id;
        }
        if (!resolvedCategoryId && action.payload.categoryName) {
          const targetName = action.payload.categoryName.toLowerCase();
          resolvedCategoryId = existingCategories.find(
            (cat) => cat.name.toLowerCase() === targetName,
          )?.id;
        }
        if (!resolvedCategoryId) {
          resolvedCategoryId = existingCategories[0]?.id;
        }
        if (!resolvedCategoryId) {
          const [createdCat] = await tx
            .insert(budgetCategories)
            .values({
              weddingId,
              name: action.payload.categoryName || "Lain-lain",
              allocatedAmount: 0,
              sortOrder: 1,
            })
            .returning({ id: budgetCategories.id });
          resolvedCategoryId = createdCat?.id;
        }

        if (!resolvedCategoryId) {
          throw new Error("Kategori budget tidak tersedia");
        }

        const [expense] = await tx
          .insert(expenses)
          .values({
            weddingId,
            categoryId: resolvedCategoryId,
            title: action.payload.title,
            amount: action.payload.amount,
            paymentType: action.payload.paymentType,
            expenseDate: toPgDate(action.payload.expenseDate),
            note: action.payload.note,
          })
          .returning({ id: expenses.id });
        recordId = expense?.id ?? "";
        break;
      }
      case "create_vendor": {
        const existingCategories = await tx
          .select({ id: budgetCategories.id, name: budgetCategories.name })
          .from(budgetCategories)
          .where(eq(budgetCategories.weddingId, weddingId));

        const matchedCat = existingCategories.find(
          (cat) =>
            cat.name.toLowerCase() === action.payload.category.toLowerCase(),
        );

        const [vendor] = await tx
          .insert(vendors)
          .values({
            weddingId,
            categoryId: matchedCat?.id ?? null,
            name: action.payload.name,
            city: action.payload.city,
            initialEstimate: action.payload.quotedPrice,
            status: action.payload.status,
          })
          .returning({ id: vendors.id });
        recordId = vendor?.id ?? "";
        break;
      }
      case "update_concept": {
        const [concept] = await tx
          .insert(weddingConcepts)
          .values({
            weddingId,
            themePreset: action.payload.themePreset ?? "navy-gold",
            themeTitle: action.payload.themeTitle ?? "",
            styleTradition: action.payload.styleNote ?? "",
            guestEstimate: action.payload.guestEstimate ?? null,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: weddingConcepts.weddingId,
            set: {
              ...(action.payload.themePreset !== undefined
                ? { themePreset: action.payload.themePreset }
                : {}),
              ...(action.payload.themeTitle !== undefined
                ? { themeTitle: action.payload.themeTitle }
                : {}),
              ...(action.payload.styleNote !== undefined
                ? { styleTradition: action.payload.styleNote }
                : {}),
              ...(action.payload.guestEstimate !== undefined
                ? { guestEstimate: action.payload.guestEstimate }
                : {}),
              updatedAt: new Date(),
            },
          })
          .returning({ weddingId: weddingConcepts.weddingId });
        recordId = concept?.weddingId ?? weddingId;
        break;
      }
    }

    return {
      status: 200 as const,
      body: {
        ok: true,
        actionType: action.actionType,
        recordId,
      },
    };
  });
  } catch (err) {
    if (err instanceof Error && err.message === "INVALID_AI_DRAFT_PAYLOAD") {
      return c.json(
        { error: "Payload draf AI tidak lolos validasi keamanan" },
        400,
      );
    }
    throw err;
  }

  return c.json(outcome.body, outcome.status);
});

weddingRoutes.post("/ai/drafts/:draftId/cancel", async (c) => {
  const draftId = c.req.param("draftId");
  if (!draftId || !isValidUuid(draftId)) {
    return c.json({ error: "draftId tidak valid" }, 400);
  }

  const weddingId = c.get("weddingId");
  const db = getDb();

  const updated = await db
    .update(aiActionDrafts)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(aiActionDrafts.id, draftId),
        eq(aiActionDrafts.weddingId, weddingId),
        eq(aiActionDrafts.status, "pending"),
      ),
    )
    .returning({ id: aiActionDrafts.id });

  if (updated.length === 0) {
    const [existing] = await db
      .select({ status: aiActionDrafts.status })
      .from(aiActionDrafts)
      .where(
        and(
          eq(aiActionDrafts.id, draftId),
          eq(aiActionDrafts.weddingId, weddingId),
        ),
      )
      .limit(1);

    if (!existing) {
      return c.json({ error: "Draf AI tidak ditemukan" }, 404);
    }

    return c.json({ error: "Draf AI sudah diproses sebelumnya" }, 409);
  }

  return c.json({ ok: true, id: draftId });
});

apiApp.route("/weddings/:weddingId", weddingRoutes);
