import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const weddingMemberRoleEnum = pgEnum("wedding_member_role", ["owner", "partner"]);

export const savingSourceEnum = pgEnum("saving_source", [
  "partner_a",
  "partner_b",
  "joint",
  "other",
]);

export const paymentTypeEnum = pgEnum("payment_type", [
  "dp",
  "termin",
  "lunas",
  "harian",
]);

export const vendorStatusEnum = pgEnum("vendor_status", [
  "to_survey",
  "scheduled",
  "surveyed",
  "shortlist",
  "deal",
  "rejected",
]);

export const aiChatRoleEnum = pgEnum("ai_chat_role", ["user", "assistant"]);

export const aiActionTypeEnum = pgEnum("ai_action_type", [
  "create_saving",
  "create_expense",
  "create_vendor",
  "update_concept",
]);

export const aiDraftStatusEnum = pgEnum("ai_draft_status", [
  "pending",
  "confirmed",
  "cancelled",
]);

// 1. weddings
export const weddings = pgTable("weddings", {
  id: uuid("id").defaultRandom().primaryKey(),
  partnerAName: varchar("partner_a_name", { length: 120 }).notNull(),
  partnerBName: varchar("partner_b_name", { length: 120 }).notNull(),
  targetDate: date("target_date"),
  city: varchar("city", { length: 120 }),
  guestEstimate: integer("guest_estimate"),
  guestMigrationId: uuid("guest_migration_id").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 2. wedding_members (max 2 members enforced atomically via FOR UPDATE transaction lock)
export const weddingMembers = pgTable(
  "wedding_members",
  {
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    role: weddingMemberRoleEnum("role").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.weddingId, table.userId] }),
    index("wedding_members_user_id_idx").on(table.userId),
  ],
);

// 3. wedding_invites
export const weddingInvites = pgTable(
  "wedding_invites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    codeHash: varchar("code_hash", { length: 128 }).notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("wedding_invites_wedding_id_idx").on(table.weddingId)],
);

// 4. saving_goals & saving_entries
export const savingGoals = pgTable("saving_goals", {
  weddingId: uuid("wedding_id")
    .primaryKey()
    .references(() => weddings.id, { onDelete: "cascade" }),
  targetAmount: bigint("target_amount", { mode: "number" }).notNull(),
  targetDate: date("target_date"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const savingEntries = pgTable(
  "saving_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    amount: bigint("amount", { mode: "number" }).notNull(),
    source: savingSourceEnum("source").notNull(),
    entryDate: date("entry_date").notNull(),
    note: text("note").notNull().default(""),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("saving_entries_wedding_id_idx").on(table.weddingId),
    index("saving_entries_wedding_date_idx").on(table.weddingId, table.entryDate),
  ],
);

// 5a. budget_categories
export const budgetCategories = pgTable(
  "budget_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    allocatedAmount: bigint("allocated_amount", { mode: "number" }).notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("budget_categories_wedding_id_idx").on(table.weddingId)],
);

// 6. vendors (declared before expenses so expenses.vendorId references vendors.id cleanly)
export const vendors = pgTable(
  "vendors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => budgetCategories.id, {
      onDelete: "set null",
    }),
    name: varchar("name", { length: 160 }).notNull(),
    city: varchar("city", { length: 120 }).notNull().default(""),
    contact: varchar("contact", { length: 160 }).notNull().default(""),
    initialEstimate: bigint("initial_estimate", { mode: "number" }),
    status: vendorStatusEnum("status").notNull().default("to_survey"),
    surveyScheduledAt: timestamp("survey_scheduled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("vendors_wedding_id_idx").on(table.weddingId),
    index("vendors_wedding_status_idx").on(table.weddingId, table.status),
  ],
);

// 5b. expenses
export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => budgetCategories.id, { onDelete: "restrict" }),
    vendorId: uuid("vendor_id").references(() => vendors.id, { onDelete: "set null" }),
    title: varchar("title", { length: 160 }).notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    paymentType: paymentTypeEnum("payment_type").notNull(),
    expenseDate: date("expense_date").notNull(),
    receiptKey: text("receipt_key"),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("expenses_wedding_id_idx").on(table.weddingId),
    index("expenses_category_id_idx").on(table.categoryId),
    index("expenses_vendor_id_idx").on(table.vendorId),
  ],
);

// 7. vendor_surveys
export const vendorSurveys = pgTable(
  "vendor_surveys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    vendorId: uuid("vendor_id")
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade" }),
    packageName: varchar("package_name", { length: 160 }).notNull().default(""),
    quotedPrice: bigint("quoted_price", { mode: "number" }),
    pros: text("pros")
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    cons: text("cons")
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    rating: smallint("rating").notNull(),
    notes: text("notes").notNull().default(""),
    attachmentKeys: text("attachment_keys")
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("vendor_surveys_wedding_id_idx").on(table.weddingId),
    index("vendor_surveys_vendor_id_idx").on(table.vendorId),
    check("vendor_surveys_rating_range", sql`${table.rating} >= 1 AND ${table.rating} <= 5`),
  ],
);

// 8. wedding_concepts
export const weddingConcepts = pgTable("wedding_concepts", {
  weddingId: uuid("wedding_id")
    .primaryKey()
    .references(() => weddings.id, { onDelete: "cascade" }),
  themePreset: varchar("theme_preset", { length: 32 }).notNull().default("navy-gold"),
  themeTitle: varchar("theme_title", { length: 160 }).notNull().default(""),
  styleTradition: varchar("style_tradition", { length: 160 }).notNull().default(""),
  paletteHexes: text("palette_hexes")
    .array()
    .notNull()
    .default(sql`ARRAY[]::text[]`),
  guestEstimate: integer("guest_estimate"),
  priorities: text("priorities")
    .array()
    .notNull()
    .default(sql`ARRAY[]::text[]`),
  referenceLinks: text("reference_links")
    .array()
    .notNull()
    .default(sql`ARRAY[]::text[]`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// 9. ai_chat_messages & ai_action_drafts
export const aiChatMessages = pgTable(
  "ai_chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    role: aiChatRoleEnum("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("ai_chat_messages_wedding_created_idx").on(table.weddingId, table.createdAt),
  ],
);

export const aiActionDrafts = pgTable(
  "ai_action_drafts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    messageId: uuid("message_id")
      .notNull()
      .references(() => aiChatMessages.id, { onDelete: "cascade" }),
    actionType: aiActionTypeEnum("action_type").notNull(),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull(),
    status: aiDraftStatusEnum("status").notNull().default("pending"),
    confirmedBy: text("confirmed_by"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("ai_action_drafts_wedding_status_idx").on(table.weddingId, table.status),
    index("ai_action_drafts_message_id_idx").on(table.messageId),
  ],
);

// 10. wedding_invitations (synced couple guest list for WhatsApp invitations)
export const weddingInvitations = pgTable(
  "wedding_invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 32 }).notNull().default(""),
    tag: varchar("tag", { length: 24 }).notNull().default("teman"),
    side: varchar("side", { length: 24 }).notNull().default("joint"),
    pax: smallint("pax").notNull().default(1),
    sent: boolean("sent").notNull().default(false),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    rsvpStatus: varchar("rsvp_status", { length: 24 }).notNull().default("pending"),
    rsvpAt: timestamp("rsvp_at", { withTimezone: true }),
    note: varchar("note", { length: 200 }).notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("wedding_invitations_wedding_id_idx").on(table.weddingId),
    check("wedding_invitations_pax_positive", sql`${table.pax} >= 1 AND ${table.pax} <= 50`),
  ],
);
