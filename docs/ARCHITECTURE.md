# Architecture — Wedding Planner (Pivot v2)

> **Status:** Locked Blueprint (`WED-2` v2 — selaras PRD Pivot v2 & `DESIGN_SYSTEM.md`)
> **Owner:** Project Lead · **Sumber Fungsional:** [PRD-wedding-planner.md](prd/PRD-wedding-planner.md) & [USER-STORIES-MVP.md](prd/USER-STORIES-MVP.md)

## 1. Tech Stack Terkunci (MVP Web + Siap Mobile Phase 2)

| Lapisan | Pilihan Terkunci | Alasan |
| :--- | :--- | :--- |
| **Monorepo & Tooling** | `pnpm` Workspaces + Turborepo + TypeScript (strict) | Kontrak validasi (`@repo/validation`) & domain (`@repo/domain`) terbagi bersih antara Web dan kelak Mobile. |
| **Frontend Web (MVP)** | Next.js (App Router), React, Tailwind CSS, `shadcn/ui`, `Framer Motion`, `Lucide`, TanStack Query | Komponen mewah siap pakai + animasi halus + `next/font/google` ter-bundle + mobile-first (`390px`). |
| **Backend / API Layer** | **Hono** (`@hono/zod-openapi`) di-mount pada `/api/v1/*` | REST/JSON + OpenAPI 3.1 tervalidasi Zod. **Dilarang menaruh domain logic di Next.js Server Actions.** |
| **Domain Logic (TDD)** | `packages/domain` (Pure TypeScript, 0 I/O) | Kalkulasi kritis (`ST-02`–`ST-06`): integer IDR `BIGINT`, proyeksi tabungan bulanan, komparasi Tabungan vs Budget vs Realisasi, status `Overbudget`. |
| **Validation & Contracts** | `packages/validation` (Zod v3) | Single source of truth untuk API, Form Web, & validasi ulang aksi AI Assistant. |
| **Database & ORM** | **Neon Serverless PostgreSQL** + **Drizzle ORM** | Free tier aman tanpa auto-pause; Docker Postgres lokal untuk dev & CI. |
| **Auth & Couple Workspace** | **Better Auth** (Google OAuth 1-klik + Email/Password, Cookie Web + Bearer Mobile) | 1 workspace per pernikahan, maksimal 2 kolaborator (Pasangan A & Pasangan B), isolasi mutlak `wedding_id`, + migrasi mulus dari mode tamu. |
| **Private File Storage** | **Cloudflare R2** (Private Bucket + Presigned URL, MinIO lokal) | Bukti bayar (`ST-05`) & foto/brosur survey vendor (`ST-08`), maks 5 MB (`JPG`/`PNG`/`PDF`), 0 egress fee. |
| **AI Wedding Assistant (`ST-10`)** | **Google Gemini API** (`@google/genai` di server Hono) | Konteks ringkas workspace + structured function-calling hanya untuk **draf preview** (*human-in-the-loop*), kuota harian 50 pesan/workspace. |
| **Testing & CI/CD** | Vitest (Unit TDD + Integration) + Playwright (E2E) + GitHub Actions | Quality gate lint, typecheck, test, build otomatis + Cloudflare Pages/Vercel Preview URL untuk review cepat dari HP. |

---

## 2. Struktur Monorepo

```text
weddingplanner/
├── apps/web/                              # Next.js App Router (Tailwind + shadcn/ui + Framer Motion + PWA)
│   ├── public/                            # manifest.webmanifest + assets/ (intro anime, melati banner, logo)
│   └── src/
│       ├── app/
│       │   ├── api/auth/[...all]/         # Better Auth handler (Google OAuth + Email)
│       │   ├── api/v1/[...route]/         # Mount tunggal Hono API (/api/v1/*)
│       │   ├── page.tsx                   # Intro animasi + modal Tentang Nikahin & Masuk
│       │   ├── start/                     # Guest-first onboarding 3 isian + latar animasi altar (/mulai redirect -> /start)
│       │   ├── (app)/                     # /home, /tabungan, /budget, /vendor, /konsep (Guest & Auth)
│       │   ├── (auth)/                    # /login, /register
│       │   └── invite/[code]/             # Terima undangan pasangan (kartu undangan WA)
│       ├── components/
│       │   ├── ui/                        # shadcn/ui + 4 Theme Presets (data-theme CSS variables)
│       │   ├── layout/                    # FloatingDock (Liquid-Glass), AiOrb & AiConciergeSheet
│       │   └── features/<modul>/          # intro, onboarding, home, savings, budget, vendors, concept, ai
│       └── lib/                           # Guest store (localStorage), API client, auth client, formatIDR
├── packages/
│   ├── db/src/schema/                     # Drizzle ORM schema (tenant-scoped wedding_id)
│   ├── validation/src/                    # Shared Zod schemas & AI action draft schemas
│   ├── domain/src/                        # Pure TS business calculations (TDD)
│   ├── api/src/                           # Hono routers, auth/tenant middleware, R2, Gemini AI service
│   └── config/                            # Shared TypeScript & ESLint configs
├── .github/workflows/ci.yml               # CI pipeline
├── docker-compose.yml                     # Local PostgreSQL + MinIO S3
└── .env.example                           # Kontrak env (DATABASE_URL, BETTER_AUTH_SECRET, R2_*, GEMINI_API_KEY)
```

---

## 3. Skema Database Inti (Drizzle PostgreSQL — Semua Tenant-Scoped `wedding_id`)

1. **`weddings`** (`id`, `partner_a_name`, `partner_b_name`, `target_date`, `city`, `guest_estimate`, `guest_migration_id UUID NULL UNIQUE`, `created_at`)
2. **`wedding_members`** (`wedding_id`, `user_id`, `role: owner|partner`, `joined_at`) — *enforce max 2 members per `wedding_id` via `FOR UPDATE` transaction lock*.
3. **`wedding_invites`** (`id`, `wedding_id`, `code_hash`, `expires_at`, `used_at`, `created_by`).
4. **`saving_goals`** (`wedding_id` PK, `target_amount BIGINT`, `target_date`, `updated_at`) & **`saving_entries`** (`id`, `wedding_id`, `amount BIGINT`, `source: partner_a|partner_b|joint|other`, `entry_date`, `note`, `created_by`).
5. **`budget_categories`** (`id`, `wedding_id`, `name`, `allocated_amount BIGINT`, `sort_order`) & **`expenses`** (`id`, `wedding_id`, `category_id`, `vendor_id NULL`, `title`, `amount BIGINT`, `payment_type: dp|termin|lunas|harian`, `expense_date`, `receipt_key NULL`, `note`).
6. **`vendors`** (`id`, `wedding_id`, `category_id`, `name`, `city`, `contact`, `initial_estimate BIGINT NULL`, `status: to_survey|scheduled|surveyed|shortlist|deal|rejected`, `survey_scheduled_at NULL`).
7. **`vendor_surveys`** (`id`, `wedding_id`, `vendor_id`, `package_name`, `quoted_price BIGINT NULL`, `pros TEXT[]`, `cons TEXT[]`, `rating SMALLINT 1..5`, `notes`, `attachment_keys TEXT[]` maks 5).
8. **`wedding_concepts`** (`wedding_id` PK, `theme_preset VARCHAR(32) NOT NULL DEFAULT 'navy-gold'`, `theme_title`, `style_tradition`, `palette_hexes TEXT[]`, `guest_estimate`, `priorities TEXT[]`, `reference_links TEXT[]` wajib `http(s)://`, `updated_at`).
9. **`ai_chat_messages`** (`id`, `wedding_id`, `user_id`, `role: user|assistant`, `content`, `created_at`) & **`ai_action_drafts`** (`id`, `wedding_id`, `message_id`, `action_type: create_saving|create_expense|create_vendor|update_concept`, `payload_json`, `status: pending|confirmed|cancelled`, `confirmed_by NULL`, `confirmed_at NULL`).

---

## 4. Kontrak API & Batas Keamanan AI (`/api/v1/*`)

- **Guest-First → Auth Migration (`POST /api/v1/weddings/migrate-guest`):** Mode tamu menyimpan snapshot di `localStorage` (`nikahin:guest:v1` + `clientMigrationId`). Saat login Google/Email, klien mengirim snapshot ke endpoint transaksi idempoten (`guest_migration_id UNIQUE`) lalu membersihkan storage lokal setelah `200/201`. Upload R2 & Gemini AI tetap dikunci untuk user terautentikasi.
- **Anti-FOUC 4 Preset Tema (`data-theme`):** Preset `navy-gold | sage-ivory | burgundy-gold | blush-champagne` dipasang via inline `<script>` tipis di `<head>` membaca `nikahin:theme` sebelum paint (`suppressHydrationWarning`) + transisi `document.startViewTransition` circular ripple.
- **Auth & Tenant Guard:** Middleware Hono memverifikasi sesi Better Auth (Google OAuth + Email) + keanggotaan `user_id` di `wedding_members` untuk setiap `/api/v1/weddings/:weddingId/*`; akses lintas tenant langsung ditolak `403`/`404`. Accept invite menggunakan lock `FOR UPDATE` agar maksimal 2 member atomik.
- **Integritas Finansial IDR:** Semua nominal `amount`/`allocated_amount`/`quoted_price` wajib integer aman (`z.number().int().min(0)`) disimpan sebagai `BIGINT` PostgreSQL (0 float).
- **Private Uploads:** `/api/v1/weddings/:weddingId/uploads/presign` mengunci `ContentLength <= 5 MB` & whitelist MIME (`image/jpeg`, `image/png`, `application/pdf`, tolak `.svg`/`.html`) pada signature PUT berumur `<= 5 menit`; akses baca hanya via signed URL `<= 15 menit` dengan verifikasi prefix `weddings/{weddingId}/`.
- **AI Safety Boundary (`ST-10` — Human-in-the-Loop):**
  - `POST /api/v1/weddings/:weddingId/ai/chat`: Merakit ringkasan data **hanya** dari `wedding_id` aktif, cek kuota harian (`<= 50/hari`), panggil Gemini dengan whitelist 4 tool draf (`create_saving_draft`, `create_expense_draft`, `create_vendor_draft`, `update_concept_draft`).
  - Tool call **TIDAK PERNAH** menulis ke tabel transaksi; hanya menyimpan baris `pending` di `ai_action_drafts` dan mengembalikan Kartu Preview ke UI.
  - `POST /api/v1/weddings/:weddingId/ai/drafts/:draftId/confirm`: Server memvalidasi ulang kepemilikan `wedding_id`, status `pending`, dan skema Zod + integer `Rp`, lalu mengeksekusi penulisan secara atomik (`db.transaction`).
