import { z } from "zod";

const MAX_IDR_AMOUNT = Number.MAX_SAFE_INTEGER;
const ISO_DATE_PREFIX_REGEX = /^\d{4}-\d{2}-\d{2}(?:T.*)?$/;

export const PositiveIdrAmountSchema = z
  .number()
  .int("Nominal harus berupa bilangan bulat Rupiah")
  .positive("Nominal harus lebih dari 0")
  .max(MAX_IDR_AMOUNT, "Nominal melebihi batas maksimum");

export const NonNegativeIdrAmountSchema = z
  .number()
  .int("Nominal harus berupa bilangan bulat Rupiah")
  .min(0, "Nominal tidak boleh negatif")
  .max(MAX_IDR_AMOUNT, "Nominal melebihi batas maksimum");

export const IsoDateStringSchema = z
  .string()
  .trim()
  .refine(
    (value) => ISO_DATE_PREFIX_REGEX.test(value) && !Number.isNaN(Date.parse(value)),
    { message: "Format tanggal harus valid (YYYY-MM-DD atau ISO 8601)" },
  );

export const SafeHttpUrlSchema = z
  .string()
  .trim()
  .url("URL tidak valid")
  .max(2048)
  .refine((value) => /^https?:\/\//i.test(value), {
    message: "URL wajib menggunakan protokol http:// atau https://",
  });

export const SafeMediaUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine((value) => value.startsWith("/") || /^https?:\/\//i.test(value), {
    message: "URL media harus path relatif (/) atau http(s)://",
  });

export const THEME_PRESETS = [
  "navy-gold",
  "sage-ivory",
  "burgundy-gold",
  "blush-champagne",
] as const;

export const ThemePresetSchema = z.enum(THEME_PRESETS);
export type ThemePreset = z.infer<typeof ThemePresetSchema>;

export const OnboardingProfileSchema = z.object({
  partnerAName: z.string().trim().min(1, "Nama pasangan pertama wajib diisi").max(80),
  partnerBName: z.string().trim().min(1, "Nama pasangan kedua wajib diisi").max(80),
  targetDate: IsoDateStringSchema.nullable(),
  isDateUnsure: z.boolean(),
  city: z.string().trim().max(120).optional(),
  guestEstimate: z.number().int().min(0).max(100_000).nullable().optional(),
  themeTitle: z.string().trim().max(120).optional(),
});
export type OnboardingProfile = z.infer<typeof OnboardingProfileSchema>;

export const SAVING_SOURCES = ["partner_a", "partner_b", "joint", "other"] as const;
export const SavingSourceSchema = z.enum(SAVING_SOURCES);
export type SavingSource = z.infer<typeof SavingSourceSchema>;

export const SavingEntrySchema = z.object({
  id: z.string().trim().min(1).max(128),
  amount: PositiveIdrAmountSchema,
  source: SavingSourceSchema,
  entryDate: IsoDateStringSchema,
  note: z.string().trim().max(500),
});
export type SavingEntry = z.infer<typeof SavingEntrySchema>;

export const PAYMENT_TYPES = ["dp", "termin", "lunas", "harian"] as const;
export const PaymentTypeSchema = z.enum(PAYMENT_TYPES);
export type PaymentType = z.infer<typeof PaymentTypeSchema>;

export const BudgetCategorySchema = z.object({
  id: z.string().trim().min(1).max(128),
  name: z.string().trim().min(1, "Nama kategori wajib diisi").max(80),
  allocatedAmount: NonNegativeIdrAmountSchema,
});
export type BudgetCategory = z.infer<typeof BudgetCategorySchema>;

export const ExpenseSchema = z.object({
  id: z.string().trim().min(1).max(128),
  categoryId: z.string().trim().min(1).max(128),
  vendorId: z.string().trim().max(128).nullable().optional(),
  title: z.string().trim().min(1, "Judul pengeluaran wajib diisi").max(160),
  amount: PositiveIdrAmountSchema,
  paymentType: PaymentTypeSchema,
  expenseDate: IsoDateStringSchema,
  receiptKey: z.string().trim().max(512).nullable().optional(),
  receiptLocalId: z.string().trim().max(128).nullable().optional(),
  receiptName: z.string().trim().max(200).nullable().optional(),
  receiptMimeType: z.string().trim().max(120).nullable().optional(),
  note: z.string().trim().max(500),
});
export type Expense = z.infer<typeof ExpenseSchema>;

export const VENDOR_STATUSES = [
  "to_survey",
  "scheduled",
  "surveyed",
  "shortlist",
  "deal",
  "rejected",
] as const;
export const VendorStatusSchema = z.enum(VENDOR_STATUSES);
export type VendorStatus = z.infer<typeof VendorStatusSchema>;

export const VENDOR_MEDIA_KINDS = ["image", "video", "pdf"] as const;
export const VendorMediaKindSchema = z.enum(VENDOR_MEDIA_KINDS);
export type VendorMediaKind = z.infer<typeof VendorMediaKindSchema>;

export const VendorSurveyMediaSchema = z.object({
  id: z.string().trim().min(1).max(128),
  name: z.string().trim().min(1).max(200),
  kind: z.enum(VENDOR_MEDIA_KINDS),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().min(1).max(25 * 1024 * 1024),
  url: SafeMediaUrlSchema.optional(),
  localMediaId: z.string().trim().min(1).max(128).optional(),
  storageKey: z.string().trim().min(1).max(512).optional(),
  createdAt: z.string().optional(),
});
export type VendorSurveyMedia = z.infer<typeof VendorSurveyMediaSchema>;

export const VendorSummarySchema = z.object({
  id: z.string().trim().min(1).max(128),
  name: z.string().trim().min(1, "Nama vendor wajib diisi").max(120),
  category: z.string().trim().min(1, "Kategori vendor wajib diisi").max(200),
  city: z.string().trim().max(80),
  contact: z.string().trim().max(160).optional(),
  surveyScheduledAt: z.string().trim().max(40).nullable().optional(),
  packageName: z.string().trim().max(160).optional(),
  pros: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  cons: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  quotedPrice: NonNegativeIdrAmountSchema,
  rating: z.number().min(0).max(5),
  status: VendorStatusSchema,
  notes: z.string().trim().max(1000),
  photoUrl: SafeMediaUrlSchema.optional(),
  surveyMedia: z.array(VendorSurveyMediaSchema).max(5).optional(),
});
export type VendorSummary = z.infer<typeof VendorSummarySchema>;

export const ConceptStateSchema = z.object({
  themePreset: ThemePresetSchema,
  themeTitle: z.string().trim().max(120),
  guestEstimate: z.number().int().min(0).max(100_000),
  styleNote: z.string().trim().max(1000),
});
export type ConceptState = z.infer<typeof ConceptStateSchema>;

export const GuestWorkspaceSnapshotSchema = z.object({
  version: z.literal(1),
  clientMigrationId: z.string().uuid(),
  profile: OnboardingProfileSchema,
  savingGoalAmount: NonNegativeIdrAmountSchema,
  savingEntries: z.array(SavingEntrySchema),
  budgetCategories: z.array(BudgetCategorySchema),
  expenses: z.array(ExpenseSchema),
  vendors: z.array(VendorSummarySchema),
  concept: ConceptStateSchema,
});
export type GuestWorkspaceSnapshot = z.infer<typeof GuestWorkspaceSnapshotSchema>;

export const CreateSavingDraftSchema = z.object({
  actionType: z.literal("create_saving"),
  payload: z.object({
    amount: PositiveIdrAmountSchema,
    source: SavingSourceSchema,
    entryDate: IsoDateStringSchema,
    note: z.string().trim().max(500).default(""),
  }),
});

export const CreateExpenseDraftSchema = z.object({
  actionType: z.literal("create_expense"),
  payload: z.object({
    categoryId: z.string().trim().min(1).max(128).optional(),
    categoryName: z.string().trim().min(1).max(80).optional(),
    title: z.string().trim().min(1).max(160),
    amount: PositiveIdrAmountSchema,
    paymentType: PaymentTypeSchema,
    expenseDate: IsoDateStringSchema,
    note: z.string().trim().max(500).default(""),
  }),
});

export const CreateVendorDraftSchema = z.object({
  actionType: z.literal("create_vendor"),
  payload: z.object({
    name: z.string().trim().min(1).max(120),
    category: z.string().trim().min(1).max(80),
    city: z.string().trim().max(80).default(""),
    quotedPrice: NonNegativeIdrAmountSchema.default(0),
    status: VendorStatusSchema.default("to_survey"),
    notes: z.string().trim().max(1000).default(""),
  }),
});

export const UpdateConceptDraftSchema = z.object({
  actionType: z.literal("update_concept"),
  payload: z.object({
    themePreset: ThemePresetSchema.optional(),
    themeTitle: z.string().trim().min(1).max(120).optional(),
    guestEstimate: z.number().int().min(0).max(100_000).optional(),
    styleNote: z.string().trim().max(1000).optional(),
  }),
});

export const AiActionDraftSchema = z.discriminatedUnion("actionType", [
  CreateSavingDraftSchema,
  CreateExpenseDraftSchema,
  CreateVendorDraftSchema,
  UpdateConceptDraftSchema,
]);
export type AiActionDraft = z.infer<typeof AiActionDraftSchema>;
export type AiActionType = AiActionDraft["actionType"];
