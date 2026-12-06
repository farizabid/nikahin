# Project State & Handover — Nikahin (Wedding Planner)

> **Fungsi File:** Memori ringkas lintas sesi & pasca-`/compact`. Wajib dibaca Project Lead di awal sesi baru / setelah `/compact` dan diperbarui setiap selesai 1 milestone atau Story.

---

## 1. Status Terkini (Per 2026-12-06)
- **Nama Brand Final (Terkunci):** **Nikah*in*** · **Tagline:** *Nikahin tanpa ribet*
- **Fase Aktif:** **Tahap 2 Full-Stack Core (`FOUND-1` & `FOUND-2` `Done`; `ST-01`–`ST-10` `In QA`) SELESAI & LOLOS QA KODE/KEAMANAN** → Menunggu aktivasi `.env` live (`DATABASE_URL`, `GEMINI_API_KEY`, opsional `GOOGLE_CLIENT_ID`/`R2_*`) untuk live staging E2E & deploy produksi.
- **Desain Terkunci di Penpot (`Nikahin — Home v2 (2026 Spatial)`):**
  - Tanpa sidebar kotak & tanpa 4 kotak menu: **Floating Liquid-Glass Dock** (mobile simetris 5-slot: `Beranda · Tabungan · [✦ AI] · Budget · Vendor`), Hero Melati-Gold Romantis (`Great Vibes` + countdown), **Twin-Ring Gold Progress Halo**, real photo Vendor Shortlist, & **4 Preset Tema Terkurasi** (`navy-gold`, `sage-ivory`, `burgundy-gold`, `blush-champagne`) dengan *View Transitions Circular Ripple*.
- **Yang Sudah Berjalan & Terverifikasi (Tahap 1 + Tahap 2):**
  - Monorepo `pnpm` + Turborepo: `@repo/config`, `@repo/validation` (Zod v3), `@repo/domain` (**23/23 Vitest pass**), `@repo/db` (12 tabel Drizzle + 4 tabel Better Auth PG + `client.ts` + `drizzle.config.ts`), `@repo/api` (Hono `/api/v1/*`, Better Auth Google OAuth + Email + Bearer, migrasi tamu idempoten, `FOR UPDATE` invite maks 2, R2/MinIO presigned upload `<=5MB`, **Real Gemini 2.5 Flash `@google/genai`** dengan 4 whitelist tool draf + atomic double-confirm guard + kuota 50/hari, **9/9 security test pass**), & `@repo/web` (Next.js 15 App Router, 5/5 package `typecheck` **0 error**, `next build` **10/10 halaman + 3 dynamic route lolos**).
  - Fitur Frontend Terhubung: Hybrid Guest (`localStorage`) + Authenticated (`Better Auth` + auto `migrate-guest`), Intro tangan cowo tanpa crop cincin, route `/start` (`/mulai` redirect 307 → `/start`) dengan latar animasi anime semi-siluet pengantin berjas & berkebaya putih berjalan di altar, kelopak sakura jatuh khusus tepi kiri-kanan di `/home`, Real AI Concierge Panel (`Gemini 2.5 Flash` + fallback parser lokal + Kartu Preview Konfirmasi wajib), `/invite/[code]`, komparasi 2–3 vendor berdampingan (`ST-08`), & tautan referensi konsep anti-XSS (`ST-09`).
  - QA Formal & Notion Sync: QA Tahap 1 **PASS**, QA Tahap 2 **PASS (0 defect)**; live smoke `http://localhost:3000/api/v1/health` (`200`), `/api/v1/weddings/me` (`401`), `/api/v1/ai/guest-chat` (`200`); Jira Board (`FOUND-1`/`FOUND-2` `Done`, `ST-01`–`ST-10` `In QA`) & 12 Test Case Tosca QA tersinkron ke Pivot v2.
- **Langkah Berikutnya (Menuju Ready to Deploy & `Done`):**
  1. Isi `.env` dengan `GEMINI_API_KEY` (Google AI Studio), `DATABASE_URL` (Docker `docker compose up -d` atau Neon Postgres) + `BETTER_AUTH_SECRET`, serta opsional `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` & Cloudflare R2.
  2. Jalankan `pnpm --filter @repo/db db:push` & verifikasi live E2E (login Google/Email → migrasi tamu → chat Gemini 2.5 Flash → konfirmasi draf ke DB → undang pasangan).
  3. Geser `ST-01`–`ST-10` & Tosca QA dari `In QA` → **`Done` / `Pass`** lalu deploy ke Vercel/Cloudflare Pages.

---

## 2. Keputusan Terkunci (Jangan Tanya Ulang)
- **Produk (Pivot v2 — `docs/prd/PRD-wedding-planner.md` & `USER-STORIES-MVP.md`):**
  - **4 Pilar Inti MVP (2 Sprint, 10 Stories `ST-01`–`ST-10`):**
    1. **Tabungan Pernikahan (Nabung):** target dana `BIGINT` IDR, setoran per pasangan/bersama, progres & proyeksi bulan tercapai (`ST-01`–`ST-03`).
    2. **Budget & Pengeluaran:** pagu kategori nikah Indonesia, catat pengeluaran (`DP`/`Termin`/`Lunas`/`Harian`) + bukti bayar privat maks 5 MB, dashboard **Tabungan vs Budget vs Realisasi** (`ST-04`–`ST-06`).
    3. **Vendor Potensial & Hasil Survey:** pipeline 6 tahap (`To Survey` → `Deal`/`Ditolak`), hasil survey (paket, harga, plus-minus, rating 1–5, foto/PDF maks 5 file), & komparasi 2–3 vendor (`ST-07`–`ST-08`).
    4. **Konsep & AI Wedding Assistant:** halaman konsep acara + AI Chat kontekstual & **bantu nyatat lewat Kartu Preview Konfirmasi wajib** (*human-in-the-loop*, 0 mutasi otomatis AI, `ST-09`–`ST-10`).
  - **Out-of-Scope / Phase 2:** RSVP publik, Buku Ucapan, Seating, Rundown & Offline Hari-H, Mobile Native Expo RN, Multi-klien WO.
- **Identitas Visual & Brand (`docs/DESIGN_SYSTEM.md`):**
  - **Brand:** **Nikah*in*** (`Nikahin tanpa ribet`) — emblem 2 cincin emas bertaut (cincin kanan solitaire berlian).
  - **Palet Utama:** **Royal Midnight Navy (`#122344`)** + **Brushed Champagne Gold (`#C89F52` / `#EAD093`)** + **Pure White (`#FFFFFF`)** + cool alabaster (`#F6F8FC`).
  - **Tipografi:** `Cormorant Garamond` (display serif & wordmark `Nikah` + italic gold `in`) + `Plus Jakarta Sans` (UI & `tabular-nums` IDR).
  - **Atmosfer & Motion:** Cerah bercahaya (*Makoto Shinkai / Violet Evergarden* anime charm pada intro), kelopak bunga melati 5 kelopak & bokeh emas lembut, tanpa kesan form kaku / banyak tombol.
- **Tool Desain & MCP Aktif:**
  - **Penpot (`design.penpot.app`, gratis unlimited):** Server MCP resmi terpasang di `C:\Users\Pongo\Documents\penpot-mcp` & terdaftar di `C:\Users\Pongo\.gemini\config\mcp_config.json` (`http://localhost:4401/mcp`). Untuk menyalakan ulang server lokal: `npm --prefix C:\Users\Pongo\Documents\penpot-mcp run start:all` (lalu di kanvas Penpot browser tekan `Ctrl+Alt+P` → install `http://localhost:4400/manifest.json` → Connect).
  - **Mobbin (`mobbin_mobbin`):** Terpasang di Antigravity untuk riset referensi 600k+ layar aplikasi nyata.
- **Arsitektur & Efisiensi (`docs/ARCHITECTURE.md`, `docs/SDLC.md`, `AGENTS.md`):**
  - Monorepo `pnpm` + Turborepo + Next.js App Router + Tailwind + `shadcn/ui` + `Framer Motion` + Hono `/api/v1/*` + Neon Postgres + Drizzle + Better Auth + Cloudflare R2 + Gemini API (`@google/genai`, 50 msg/hari).
  - `pm`/`qa`/`devops` pakai `model: flash`; `dev`/`uiux` pakai `inherit`; Main Agent jalankan Project Lead & Code Review langsung; Notion sync maks 2x/Story; respon wajib **poin-inti saja**; `pnpm install`/`pnpm add` di Windows wajib `BypassSandbox: true`.

---

## 3. Peta ID Notion (Source of Truth — Tanpa Search Ulang)
- **Project Home:** `42ce5c2a-f03e-8166-8d7c-ecfa86c49be3`
- **Jira Board (`WED-`):** DB `42ce5c2a-f03e-810c-9f92-eaf1e3090cf5` · DS `collection://42ce5c2a-f03e-8161-8eda-000b402ecad7`
- **Tosca QA (`TC-`):** DB `42ce5c2a-f03e-81a4-ad4c-cd02210e12e8` · DS `collection://42ce5c2a-f03e-814e-b4be-000b4499b5dc`
- **Confluence Docs:** DB `42ce5c2a-f03e-81e2-9182-fd7ce04c895b` · DS `collection://42ce5c2a-f03e-81c1-97ba-000bfb182388`
- **Sprint 0 (`Done`):** Epic `42ce5c2a-f03e-81d8-98a6-e3d9ec9e270b` · `WED-1` `42ce5c2a-f03e-8117-84ba-fa68384440a0` · `WED-2` `42ce5c2a-f03e-8105-b261-f942c7ec1959` · `WED-3` `42ce5c2a-f03e-81cb-9a57-f0d7331b7582`
- **Confluence Design Spec:** `42ce5c2a-f03e-8167-9b93-e85ad4c46d5b`
- **Epics (`EP-1`–`EP-4` MVP — perlu sync judul ke Pivot v2):** `EP-1` `42ce5c2a-f03e-8157-a2af-df62bf71e223` · `EP-2` `42ce5c2a-f03e-81e6-8248-ead325b50511` · `EP-3` `42ce5c2a-f03e-8112-8192-f14b2a326c6e` · `EP-4` `42ce5c2a-f03e-81a0-b04c-f29d3a847c03`
- **Sprint 1 Foundation Tasks:** `FOUND-1` `42ce5c2a-f03e-812b-9827-ee89d8e567bf` · `FOUND-2` `42ce5c2a-f03e-81c4-8617-d3aee52a2d9e`
- **Sprint 1 Stories (`ST-01`–`ST-06`):** `ST-01` `42ce5c2a-f03e-8138-aa31-fbc343ba2302` · `ST-02` `42ce5c2a-f03e-81f2-b746-f67462118650` · `ST-03` `42ce5c2a-f03e-81c6-a593-cca09ccce6e2` · `ST-04` `42ce5c2a-f03e-81ef-8ede-e546f42c1d25` · `ST-05` `42ce5c2a-f03e-81d1-8592-f69e7dc44e59` · `ST-06` `42ce5c2a-f03e-815a-893c-f38603594c96`
- **Sprint 2 Stories (`ST-07`–`ST-10`):** `ST-07` `42ce5c2a-f03e-811f-b4b7-f7b5cf3d5975` · `ST-08` `42ce5c2a-f03e-816f-af33-ce44e7ad8710` · `ST-09` `42ce5c2a-f03e-8180-9819-c1f7488b45b9` · `ST-10` `42ce5c2a-f03e-81cf-b1cf-f56297416082`
