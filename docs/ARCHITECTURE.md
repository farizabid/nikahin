# Architecture — Wedding Planner

> **Status:** Approved Blueprint (`WED-2` — Gate 2)
> **Owner:** Tech Lead / Architect (`lead`) · **Sumber Fungsional:** [PRD-wedding-planner.md](prd/PRD-wedding-planner.md) & [USER-STORIES-MVP.md](prd/USER-STORIES-MVP.md)

## 1. Tech Stack Terkunci (Phase 1 Web MVP & Kesiapan Phase 2 `EP-6`)

| Lapisan | Pilihan Terkunci | Alasan & Batasan Free-Tier |
| :--- | :--- | :--- |
| **Monorepo & Tooling** | `pnpm` Workspaces + Turborepo + TypeScript (strict) | Satu repositori berbagi kontrak validasi & domain logic antara Web (`apps/web`) dan Mobile (`apps/mobile` di `EP-6`). |
| **Frontend Web (Phase 1)** | Next.js (App Router), React, Tailwind CSS, TanStack Query | Mobile-first responsive UI + dukungan cetak A4 (`@media print` untuk `ST-11`) dan PWA offline shell (`ST-12`). |
| **Mobile Path (Phase 2 — `EP-6`)** | Expo (React Native + NativeWind) — *belum di-scaffold di Phase 1* | Mengonsumsi endpoint `/api/v1/*`, `@repo/validation`, dan `@repo/domain` yang sama persis tanpa rewrite backend. |
| **Backend / API Layer** | **Hono** (`@hono/zod-openapi`) di-mount pada `/api/v1/*` | REST/JSON + spesifikasi OpenAPI 3.1 tervalidasi Zod. Di Phase 1 satu deploy dengan Next.js (`route.ts`), siap dipisah ke Worker/Node saat scale. **Dilarang menaruh domain logic di Next.js Server Actions.** |
| **Domain Logic (TDD)** | `packages/domain` (Pure TypeScript, 0 I/O) | Menampung seluruh kalkulasi kritis (`ST-01` s.d. `ST-12`): integer IDR, termin, WA `62...`, CSV, kapasitas meja, bentrok rundown. |
| **Validation & Contracts** | `packages/validation` (Zod v3) | Single source of truth validasi input di API, Form Web, dan kelak Mobile App. |
| **Database & ORM** | **Neon Serverless PostgreSQL** + **Drizzle ORM** | Free tier 1 GB/project, 100 CU-jam/bln, DB branching, *tanpa auto-pause 7 hari*. Postgres lokal via Docker untuk dev/CI. |
| **Auth & Multi-Workspace** | **Better Auth** (Email/Password) + Workspace RBAC | Open-source tanpa batas MAU. Mendukung dual-transport: `HttpOnly` Cookie (Web) & `Authorization: Bearer` (`@better-auth/expo` di `EP-6`). |
| **Private File Storage** | **Cloudflare R2** (S3-compatible, Private Bucket + Presigned URL) | Free tier 10 GB + **0 egress fee** untuk bukti bayar (`ST-04`, maks 5 MB) & kontrak vendor (`ST-05`, maks 10 MB). |
| **Offline Cache Hari-H (`ST-12`)** | Service Worker (App Shell) + **IndexedDB** per `weddingId` | Snapshot baca-saja untuk Rundown, Vendor, dan Tamu/VIP; otomatis dibersihkan saat Logout. |
| **Testing** | Vitest (Unit TDD & API Integration) + Playwright (E2E/QA) | Menjamin akurasi kalkulasi IDR, RBAC `403`, dan alur kritis sebelum merge. |
| **Hosting & CI/CD** | Cloudflare / Vercel (Web+API) + GitHub Actions CI | Lint, typecheck, build, dan unit test otomatis pada setiap PR & push ke `main`. |

---

## 2. Struktur Monorepo & Batas Tanggung Jawab

```text
weddingplanner/
├── apps/
│   └── web/                              # Next.js App Router (Phase 1 Web + PWA)
│       └── src/
│           ├── app/
│           │   ├── api/auth/[...all]/    # Better Auth endpoint (Web Cookie + Mobile Bearer)
│           │   ├── api/v1/[...route]/    # Mount tunggal Hono API (/api/v1/*)
│           │   ├── (auth)/               # /login, /register, /invite/[token]
│           │   ├── onboarding/           # Setup proyek pernikahan (ST-01)
│           │   ├── (workspace)/w/[weddingId]/ # Modul workspace (budget, vendors, checklist, guests, tables, rundown, handbook, settings)
│           │   └── rsvp/[token]/         # Halaman RSVP publik tanpa login (ST-08)
│           ├── components/
│           │   ├── ui/                   # Primitif Design System (DESIGN_SYSTEM.md)
│           │   ├── layout/               # App shell, navigasi, banner offline (ST-12)
│           │   └── features/<modul>/     # Komponen UI per fitur (terisolasi per folder)
│           └── lib/                      # Typed API client, auth client, IndexedDB cache store
├── packages/
│   ├── db/src/schema/                    # Drizzle ORM schema (auth, weddings, budget, attachments, vendors, checklist, guests, rundown)
│   ├── validation/src/                   # Shared Zod schemas & DTO contracts
│   ├── domain/src/                       # Pure TS business rules (100% unit-tested TDD)
│   ├── api/src/                          # Hono routers, auth/RBAC middleware, R2 presign service
│   └── config/                           # Shared TypeScript & ESLint configs
├── .github/workflows/ci.yml              # GitHub Actions quality gate
├── docker-compose.yml                    # Local PostgreSQL (+ MinIO S3 dev opsional)
├── Dockerfile                            # Multi-stage production container
└── .env.example                          # Kontrak variabel lingkungan
```

**Aturan Ketergantungan (Dependency Direction):**
`apps/web` → `packages/validation`, `packages/domain`, `packages/api` (hanya di route handler server).
`packages/api` → `packages/validation`, `packages/domain`, `packages/db`.
`packages/domain` → **hanya pure TypeScript** (dilarang mengimpor DB, HTTP, atau React).

---

## 3. Model Data 1-ke-1 dengan PRD (`ST-01` s.d. `ST-12`)

Seluruh tabel domain menyimpan **`wedding_id UUID NOT NULL`** dengan composite index `(wedding_id, id)` untuk isolasi tenant ketat dan kesiapan multi-wedding WO (`EP-6`). Semua nominal Rupiah disimpan sebagai **`BIGINT` (bilangan bulat IDR tanpa desimal)**.

### A. Tabel Autentikasi (Dikelola Better Auth — `packages/db/src/schema/auth.ts`)
- `users`, `sessions`, `accounts`, `verifications` (`ST-01`).

### B. Tabel Domain Inti (14 Tabel — 100% Terpetakan ke `ST-01`..`ST-12`)

| File Schema | Tabel | Kolom & Constraint Kunci | Pemetaan Story |
| :--- | :--- | :--- | :--- |
| `weddings.ts` | `weddings` | `id`, `partner1_name`, `partner2_name`, `primary_date` (DATE), `target_budget_idr` (`BIGINT > 0`), `rsvp_closed` (BOOL default `false`), `created_by`, timestamps | `ST-01`, `ST-08`, `ST-11` |
| `weddings.ts` | `wedding_events` | `id`, `wedding_id` (FK CASCADE), `type` (`LAMARAN`\|`AKAD`\|`PEMBERKATAN`\|`RESEPSI`), `label`, `event_date`, `start_time`, `end_time`, `venue_name`, `venue_address`, `sort_order` | `ST-01`, `ST-07`, `ST-08`, `ST-10`, `ST-11` |
| `weddings.ts` | `wedding_members` | `id`, `wedding_id` (FK CASCADE), `user_id` (FK CASCADE), `role` (`OWNER`\|`EDITOR`\|`VIEWER`), `UNIQUE(wedding_id, user_id)` | `ST-01`, `ST-02`, `ST-06`, `ST-10` |
| `weddings.ts` | `wedding_invitations` | `id`, `wedding_id` (FK CASCADE), `email` (nullable), `role`, `token_hash` (UNIQUE SHA-256), `status` (`PENDING`\|`ACCEPTED`\|`REVOKED`\|`EXPIRED`), `invited_by`, `expires_at`, `accepted_by`, `accepted_at` | `ST-02` |
| `budget.ts` | `budget_categories` | `id`, `wedding_id` (FK CASCADE), `name`, `sort_order` | `ST-01`, `ST-03`, `ST-05` |
| `budget.ts` | `budget_items` | `id`, `wedding_id` (FK CASCADE), `category_id` (FK **RESTRICT**), `vendor_id` (nullable FK **SET NULL**, partial `UNIQUE(wedding_id, vendor_id) WHERE vendor_id IS NOT NULL`), `name`, `estimated_idr` (`BIGINT ≥ 0`), `actual_idr` (`BIGINT ≥ 0`), `notes` | `ST-03`, `ST-04`, `ST-05`, `ST-11` |
| `budget.ts` | `payment_installments` | `id`, `wedding_id` (FK CASCADE), `budget_item_id` (FK CASCADE), `label`, `amount_idr` (`BIGINT > 0`), `due_date` (DATE), `status` (`UNPAID`\|`PAID`), `paid_at`, `notes` | `ST-04`, `ST-11` |
| `attachments.ts` | `attachments` | `id`, `wedding_id` (FK CASCADE), `entity_type` (`INSTALLMENT_PROOF`\|`VENDOR_CONTRACT`), `entity_id` (UUID), `storage_key` (UNIQUE), `file_name`, `mime_type`, `size_bytes`, `uploaded_by` | `ST-04`, `ST-05` |
| `vendors.ts` | `vendors` | `id`, `wedding_id` (FK CASCADE), `category_id` (nullable FK SET NULL), `name`, `pic_name`, `whatsapp_phone` (normalized `62...`), `status` (`SHORTLIST`\|`NEGOTIATION`\|`BOOKED`\|`PAID_OFF`), `deal_value_idr` (`BIGINT ≥ 0`), `notes` | `ST-05`, `ST-10`, `ST-11`, `ST-12` |
| `checklist.ts` | `checklist_items` | `id`, `wedding_id` (FK CASCADE), `title`, `phase` (`H_MINUS_12M`..`H_PLUS_7D`), `category`, `due_date`, `is_completed` (BOOL), `completed_at`, `assignee_member_id` (nullable FK `wedding_members` **SET NULL**), `notes`, `sort_order` | `ST-01`, `ST-06`, `ST-11` |
| `guests.ts` | `seating_tables` | `id`, `wedding_id` (FK CASCADE), `name`, `table_type` (`VIP`\|`REGULAR`), `capacity` (`INT ≥ 1`), `notes`, `sort_order` *(Sprint 2)* | `ST-09`, `ST-11`, `ST-12` |
| `guests.ts` | `guests` | `id`, `wedding_id` (FK CASCADE), `name`, `whatsapp_phone` (privat, normalized `62...`), `group_category` (`KELUARGA_PRIA`\|`KELUARGA_WANITA`\|`VIP`\|`REKAN`\|`LAINNYA`), `is_vip`, `invited_event_ids` (`JSONB` UUID[]), `pax_quota` (`INT 1..20`), `rsvp_token` (UNIQUE 32-char), `rsvp_status` (`PENDING`\|`ATTENDING`\|`DECLINED`), `confirmed_pax` (`INT ≥ 0`), `dietary_notes`, `rsvp_updated_at`, `table_id` (nullable FK `seating_tables` **SET NULL**) *(Sprint 2)* | `ST-07`, `ST-08`, `ST-09`, `ST-11`, `ST-12` |
| `guests.ts` | `guest_wishes` | `id`, `wedding_id` (FK CASCADE), `guest_id` (UNIQUE FK `guests` CASCADE), `message` (`VARCHAR(500)` plain text), `is_hidden` (BOOL default `false`) *(Sprint 2)* | `ST-08` |
| `rundown.ts` | `rundown_items` | `id`, `wedding_id` (FK CASCADE), `event_id` (FK `wedding_events` CASCADE), `start_time` (`HH:MM`), `end_time` (`HH:MM`, `start < end`), `activity`, `location`, `pic_member_id` (nullable FK `wedding_members` SET NULL), `pic_name`, `vendor_id` (nullable FK `vendors` **SET NULL**), `technical_notes` *(Sprint 2)* | `ST-10`, `ST-11`, `ST-12` |

---

## 4. Kontrak API (`/api/v1/*`) — Pemetaan 1-ke-1 Story

Seluruh endpoint workspace ber-prefix eksplisit `/api/v1/weddings/:weddingId/...` dan mengekspor spesifikasi OpenAPI di `/api/v1/openapi.json`.

| Story | Endpoint | Peran Diizinkan | Catatan Kontrak & Edge-Case |
| :--- | :--- | :--- | :--- |
| `FOUND-1` | `GET /api/v1/health`, `* /api/auth/*` | Public / Auth | Healthcheck DB + Better Auth (Cookie Web & Bearer Mobile). |
| `ST-01` | `GET, POST /api/v1/weddings`<br>`GET, PATCH, DELETE /api/v1/weddings/:weddingId` | Auth (list/create)<br>`GET`: All · `PATCH`: Owner/Editor · `DELETE`: **Owner** | `POST` atomik membuat `weddings` + `wedding_events` + `OWNER` + seed ≥8 kategori budget & ≥10 checklist Indonesia. |
| `ST-02` | `GET /api/v1/weddings/:weddingId/members`<br>`PATCH, DELETE /api/v1/weddings/:weddingId/members/:memberId`<br>`GET, POST, DELETE /api/v1/weddings/:weddingId/invitations[/:id]`<br>`GET, POST /api/v1/invitations/:token[/accept]` | `GET`: All<br>Mutasi member/invite: **Owner**<br>Accept: Auth | Menolak ubah/hapus `OWNER` terakhir (`409`). Token undangan disimpan sebagai SHA-256 hash; expired/revoked ditolak (`410`/`400`). |
| `ST-03` | `GET, POST, PATCH, DELETE .../budget/categories[/:id]`<br>`GET, POST, PATCH, DELETE .../budget/items[/:id]`<br>`GET .../budget/export.csv` | `GET`/CSV: All<br>Mutasi: Owner/Editor | `DELETE` kategori berisi item mengembalikan `409` kecuali konfirmasi eksplisit (`?force=true` atau pindah kategori). CSV UTF-8 aman dari formula injection. |
| `ST-04` | `GET, POST .../budget/items/:itemId/installments`<br>`GET .../installments`<br>`PATCH, DELETE .../installments/:id` | `GET`: All<br>Mutasi: Owner/Editor | Jika total termin > `actual_idr`, API mengembalikan `409` dengan `excessIdr` sampai client mengirim `adjustActualIdr: true` atau `confirmExceedContract: true`. |
| `ST-04` & `ST-05` | `POST .../attachments/presign-upload`<br>`POST .../attachments`<br>`GET .../attachments/:id/download-url`<br>`DELETE .../attachments/:id` | `GET`: All<br>Upload/Delete: Owner/Editor | Validasi server-side ketat: `INSTALLMENT_PROOF` (JPG/PNG/PDF ≤5 MB), `VENDOR_CONTRACT` (PDF/JPG/PNG ≤10 MB). Download URL berdurasi singkat (≤300 dtk). |
| `ST-05` | `GET, POST, PATCH, DELETE .../vendors[/:id]`<br>`POST .../vendors/:id/link-budget` | `GET`: All<br>Mutasi: Owner/Editor | Normalisasi WA `62...`. `link-budget` idempoten (anti-duplikat). `DELETE` vendor tertaut wajib `?budgetAction=unlink\|delete`. |
| `ST-06` | `GET, POST, PATCH, DELETE .../checklist[/:id]` | `GET`: All<br>Mutasi: Owner/Editor | Filter `?phase=&status=&assigneeMemberId=`. Validasi `assignee_member_id` milik `weddingId` yang sama. |
| `ST-07` | `GET, POST, PATCH, DELETE .../guests[/:id]`<br>`POST .../guests/import-csv` | `GET`: All<br>Mutasi: Owner/Editor | Impor CSV parsial: simpan baris valid + laporkan `{ importedCount, errors: [{ rowNumber, reason }] }`. |
| `ST-08` | `GET, POST /api/v1/public/rsvp/:token`<br>`GET, PATCH, DELETE .../wishes[/:id]` | Public (rate-limited)<br>Moderasi: Owner/Editor | DTO publik **tidak pernah** mengembalikan `whatsapp_phone` atau daftar tamu lain. Validasi `1..pax_quota` jika `ATTENDING`, `0` jika `DECLINED`. Ucapan disanitasi plain-text ≤500 karakter. |
| `ST-09` | `GET, POST, PATCH, DELETE .../tables[/:id]`<br>`POST .../tables/:id/assign` | `GET`: All<br>Mutasi: Owner/Editor | Validasi kapasitas kursi berdasarkan pax efektif; memindahkan tamu otomatis membebaskan meja lama. |
| `ST-10` | `GET, POST, PATCH, DELETE .../rundown[/:id]` | `GET`: All<br>Mutasi: Owner/Editor | Validasi ketat `start_time < end_time`; response selalu terurut kronologis + flag `hasConflict` untuk jadwal tumpang tindih. |
| `ST-11` | `GET .../dashboard`<br>`GET .../handbook-data` | All (`Viewer` boleh cetak) | Agregasi langsung dari tabel sumber (0 duplikasi data). Ekspor PDF via route cetak A4 (`@media print`). |
| `ST-12` | `GET .../offline-snapshot` | All | Mengembalikan bundel `syncedAt` + Rundown, Vendor, Tamu/VIP & Meja untuk disimpan ke IndexedDB lokal. |

---

## 5. Keamanan, Privasi & Resiliensi Hari-H

1. **Tenant Isolation & RBAC (`ST-02`):** Middleware `tenant-rbac.ts` memverifikasi sesi → cek `wedding_members(user_id, wedding_id)` → cek izin role sebelum handler berjalan. Permintaan lintas `wedding_id` selalu `403`. Seluruh query Drizzle wajib menyertakan klausa `eq(table.weddingId, ctx.weddingId)`.
2. **Privasi Dokumen & Kontak (`ST-04`, `ST-05`, `ST-07`, `ST-08`):** Bucket R2 bersifat **100% privat** (tanpa public URL). Nomor WA tamu tidak pernah keluar melalui endpoint `/api/v1/public/rsvp/:token`.
3. **Anti-XSS & CSV Safety (`ST-03`, `ST-08`):** Ucapan RSVP disimpan sebagai teks polos ter-strip HTML dan dirender tanpa `dangerouslySetInnerHTML`; nilai sel CSV yang diawali `=`, `+`, `-`, `@` di-prefix apostrof aman.
4. **Offline Cache Hygiene (`ST-12`):** Saat `Logout`, client wajib menghapus seluruh key IndexedDB snapshot proyek dan Cache Storage API sehingga data kontak tamu/vendor tidak tertinggal di perangkat bersama.

---

## 6. Kesiapan Ekspansi Phase 2 (`EP-6` — Mobile App & Multi-Klien WO)

- **Mobile App (`ST-13`, `ST-14`):** Cukup menambahkan `apps/mobile` (Expo RN) ke workspace `pnpm`. Auth Bearer token (`@better-auth/expo` + `expo-secure-store`), REST OpenAPI `/api/v1/*`, skema Zod (`@repo/validation`), dan pure logic (`@repo/domain`) langsung dipakai ulang tanpa perubahan arsitektur backend.
- **Multi-Klien WO (`ST-16`):** Relasi many-to-many `users ↔ wedding_members ↔ weddings` dan prefix URL `/w/[weddingId]` + `/api/v1/weddings/:weddingId/*` sudah mendukung banyak proyek per akun sejak hari pertama.

---

## 7. Architecture Decision Records (ADR)

| ID | Keputusan | Status | Dokumen |
| :--- | :--- | :--- | :--- |
| `ADR-001` | Tech Stack Terkunci & Arsitektur API-First Siap Mobile (`EP-6`) | Accepted | [ADR-001-tech-stack-and-mobile-ready-api.md](adr/ADR-001-tech-stack-and-mobile-ready-api.md) |
