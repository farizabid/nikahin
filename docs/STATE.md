# Project State & Handover — Wedding Planner

> **Fungsi File:** Memori ringkas lintas sesi & pasca-`/compact`. Wajib dibaca Project Lead di awal sesi baru / setelah `/compact` dan diperbarui setiap selesai 1 milestone atau Story.

---

## 1. Status Terkini (Per 2026-12-05)
- **Fase Aktif:** **Sprint 0 — Foundation SELESAI (`Done`)** → Siap masuk **Sprint 1 — MVP (`FOUND-1`, `FOUND-2`, `ST-01`–`ST-06`)**.
- **Tiket Sprint 0:**
  - `WED-1` (PM — PRD Pivot v2 & 10 MVP Stories): **Done**
  - `WED-2` (Lead — Architecture Pivot v2): **Done**
  - `WED-3` (UI/UX — Approved High-Fidelity Mockups & Locked Design System): **Done** (`docs/design/mockups/desktop-approved.jpg` & `mobile-approved.jpg`)
- **Langkah Berikutnya (Sprint 1):**
  1. **Wave 0 (Foundation — Paralel `dev` + `devops`):**
     - `FOUND-1` (`dev`): Scaffold monorepo `pnpm` + Turborepo, `apps/web` (Next.js App Router, Tailwind, `shadcn/ui`, `Framer Motion`, `Lucide`, `next/font/google`), `packages/{api,domain,validation,db,config}`, Better Auth, Hono `/api/v1/*`, Drizzle schema Pivot v2, Vitest.
     - `FOUND-2` (`devops`): GitHub Actions CI, `docker-compose.yml` (Postgres + MinIO S3), `.env.example`, Cloudflare Pages/Vercel Preview URL untuk review dari HP.
  2. **Sprint 1 Vertical Slices (`EP-1` & `EP-2`):** `ST-01` (Auth & Pasangan) → `ST-02` & `ST-03` (Tabungan & Proyeksi) → `ST-04` & `ST-05` (Budget & Pengeluaran + Bukti Bayar) → `ST-06` (Dashboard Tabungan vs Budget vs Realisasi + Beranda sesuai mockup approved).
  3. **Sprint 2 (`EP-3` & `EP-4`):** `ST-07` & `ST-08` (Pipeline Vendor, Hasil Survey & Komparasi) → `ST-09` (Konsep & Moodboard) → `ST-10` (AI Wedding Assistant Chat & Konfirmasi Simpan).

---

## 2. Keputusan Terkunci (Jangan Tanya Ulang)
- **Produk (Pivot v2 — `docs/prd/PRD-wedding-planner.md` & `USER-STORIES-MVP.md`):**
  - **4 Pilar Inti MVP (2 Sprint, 10 Stories `ST-01`–`ST-10`):** (1) **Tabungan Pernikahan (Nabung)** + proyeksi; (2) **Budget & Pengeluaran IDR** (`BIGINT`, tanpa float) + komparasi Tabungan vs Budget vs Realisasi; (3) **Vendor Potensial & Catatan Hasil Survey** (6 status pipeline, plus-minus, rating, foto/PDF maks 5 MB, komparasi 2–3 vendor); (4) **Konsep Pernikahan & AI Wedding Assistant** (chat kontekstual + bantu nyatat lewat **Kartu Preview Konfirmasi** wajib sebelum simpan, 0 mutasi otomatis AI).
  - **Dibuang ke Phase 2:** RSVP publik, Buku Ucapan, Seating, Rundown & Offline Hari-H, Mobile Native Expo RN, Multi-klien WO.
- **Visual Direction Terkunci (`docs/DESIGN_SYSTEM.md`):**
  - **North Star:** `docs/design/mockups/desktop-approved.jpg` & `mobile-approved.jpg` (inspirasi `https://inv.akaddigitech.id/wedding-planner/`).
  - **Palet:** Pure White `#FFFFFF` + Pearl Mist `#F4F9FB` + Deep Royal Petrol Teal `#0B556B` (`#147A96`) + Champagne Gold `#D4A44C` + Watercolor Eucalyptus asli.
  - **Font (`next/font/google`):** `Great Vibes` (nama pasangan) + `Playfair Display` (judul seremonial) + `Plus Jakarta Sans` (`tabular-nums`).
  - **Motion:** Framer Motion `[0.22, 1, 0.36, 1]`, countdown live berdetak, donut ring animasi, 1 tombol AI bersih di mobile (tanpa menimpa bottom nav).
- **Arsitektur & Efisiensi (`docs/ARCHITECTURE.md`, `docs/SDLC.md`, `AGENTS.md`):**
  - Monorepo `pnpm` + Turborepo + Next.js App Router + `shadcn/ui` + `Framer Motion` + Hono `/api/v1/*` + Neon Postgres + Drizzle + Better Auth + Cloudflare R2 + Gemini API (`@google/genai`, 50 msg/hari).
  - **Efisiensi:** `pm`/`qa`/`devops` di `model: flash`; `dev`/`uiux` di `inherit`; Main Agent jalankan Project Lead & Code Review langsung; Notion sync maks 2x/Story; kunci visual pakai `image-generator` lalu langsung bangun di Next.js (tanpa prototype HTML buangan); respon wajib **poin-inti saja**; `/compact` tiap selesai milestone/Story.
  - **Windows Sandbox Rule:** `pnpm install`/`pnpm add` dijalankan dengan `BypassSandbox: true`.

---

## 3. Peta ID Notion (Source of Truth — Tanpa Search Ulang)
- **Project Home:** `42ce5c2a-f03e-8166-8d7c-ecfa86c49be3`
- **Jira Board (`WED-`):** DB `42ce5c2a-f03e-810c-9f92-eaf1e3090cf5` · DS `collection://42ce5c2a-f03e-8161-8eda-000b402ecad7`
- **Tosca QA (`TC-`):** DB `42ce5c2a-f03e-81a4-ad4c-cd02210e12e8` · DS `collection://42ce5c2a-f03e-814e-b4be-000b4499b5dc`
- **Confluence Docs:** DB `42ce5c2a-f03e-81e2-9182-fd7ce04c895b` · DS `collection://42ce5c2a-f03e-81c1-97ba-000bfb182388`
- **Sprint 0 (`Done`):** Epic `42ce5c2a-f03e-81d8-98a6-e3d9ec9e270b` · `WED-1` `42ce5c2a-f03e-8117-84ba-fa68384440a0` · `WED-2` `42ce5c2a-f03e-8105-b261-f942c7ec1959` · `WED-3` `42ce5c2a-f03e-81cb-9a57-f0d7331b7582`
- **Confluence Design Spec:** `42ce5c2a-f03e-8167-9b93-e85ad4c46d5b`
- **Epics (`EP-1`–`EP-4` MVP):** `EP-1` `42ce5c2a-f03e-8157-a2af-df62bf71e223` · `EP-2` `42ce5c2a-f03e-81e6-8248-ead325b50511` · `EP-3` `42ce5c2a-f03e-8112-8192-f14b2a326c6e` · `EP-4` `42ce5c2a-f03e-81a0-b04c-f29d3a847c03`
- **Sprint 1 Foundation Tasks:** `FOUND-1` `42ce5c2a-f03e-812b-9827-ee89d8e567bf` · `FOUND-2` `42ce5c2a-f03e-81c4-8617-d3aee52a2d9e`
- **Sprint 1 Stories (`ST-01`–`ST-06`):** `ST-01` `42ce5c2a-f03e-8138-aa31-fbc343ba2302` · `ST-02` `42ce5c2a-f03e-81f2-b746-f67462118650` · `ST-03` `42ce5c2a-f03e-81c6-a593-cca09ccce6e2` · `ST-04` `42ce5c2a-f03e-81ef-8ede-e546f42c1d25` · `ST-05` `42ce5c2a-f03e-81d1-8592-f69e7dc44e59` · `ST-06` `42ce5c2a-f03e-815a-893c-f38603594c96`
- **Sprint 2 Stories (`ST-07`–`ST-10`):** `ST-07` `42ce5c2a-f03e-811f-b4b7-f7b5cf3d5975` · `ST-08` `42ce5c2a-f03e-816f-af33-ce44e7ad8710` · `ST-09` `42ce5c2a-f03e-8180-9819-c1f7488b45b9` · `ST-10` `42ce5c2a-f03e-81cf-b1cf-f56297416082`
