# Project State & Handover — Wedding Planner

> **Fungsi File:** Memori ringkas lintas sesi & pasca-`/compact`. Wajib dibaca Project Lead di awal sesi baru / setelah `/compact` dan diperbarui setiap selesai 1 milestone atau Story.

---

## 1. Status Terkini (Per 2026-12-05)
- **Fase Aktif:** Akhir **Sprint 0 — Foundation** → Siap masuk **Sprint 1 — MVP**.
- **Tiket Sprint 0:**
  - `WED-1` (PM — PRD & User Stories): **Done** (`TC-1`: **Pass**)
  - `WED-2` (Lead — Architecture, ADR-001, 16 Sub-tasks Sprint 1 & 14 Tosca TCs): **Done**
  - `WED-3` (UI/UX — Redesign 1 Prototype *Modern, Clinical, Classy*): **In Progress** (4 prototype lama ditolak saat retro; wajib cari referensi web serupa dulu + buat 1 desain tajam + *Visual Self-Check* PNG).
- **Efisiensi & Komunikasi (Diterapkan Pasca-Retro):**
  - `pm`, `qa`, `devops` → `model: flash`; `dev`, `uiux` → `model: inherit`.
  - Main Agent jalankan Project Lead & Code Review langsung (tanpa spawn `lead`).
  - Notion sync hemat: maks 2x per Story (mulai & selesai).
  - Prototype UI: maks 1 file Tailwind (≤400 baris) + riset referensi + PNG visual check.
  - Respon wajib **poin-inti saja** (tanpa narasi panjang kecuali user minta penjelasan); `/compact` tiap selesai milestone/Story.
- **Langkah Berikutnya (`WED-3`):**
  1. Cari referensi web wedding/event planner modern + *clinical & classy* SaaS.
  2. Hapus 4 prototype lama di `docs/design/prototypes/` → buat **1 prototype tunggal** + render PNG headless Chrome + inspeksi visual dulu.
  3. Setelah disetujui user → kunci `docs/DESIGN_SYSTEM.md` (`WED-3` → `Done`) → mulai **Sprint 1 (`FOUND-1` & `FOUND-2`)**.

---

## 2. Keputusan Terkunci (Jangan Tanya Ulang)
- **Hierarki & SDLC (`docs/SDLC.md`):**
  - Main Agent = **Project Lead** (pemimpin proyek, gatekeeper, & satu-satunya penyinkron Notion). Semua role (`pm`, `lead`, `uiux`, `dev`, `qa`, `devops`) tunduk pada Project Lead.
  - **Strict PM-First Gate:** Semua fitur & AC wajib turun dari `pm` sebelum `lead`/`uiux`/`qa`/`dev`/`devops` membuat turunannya.
  - **DoD Wajib:** Build/test hijau + semua Tosca Test Case terkait `Pass` (`qa`) + 2-axis `code-review` `APPROVE` (`lead`) + Living Docs & Notion terupdate. Anti-loop maks 2 putaran perbaikan.
- **Produk (`docs/prd/PRD-wedding-planner.md` & `USER-STORIES-MVP.md`):**
  - **Phase 1 (Web App MVP, 2 Sprint, 12 Stories `ST-01`–`ST-12`):** Indonesia-first (`Bahasa Indonesia`, `Rp`/IDR bulat `BIGINT`, multi-sesi *Lamaran/Akad/Pemberkatan/Resepsi*, KUA/seserahan, share `wa.me` gratis, RSVP publik tanpa login + buku ucapan tervalidasi, lampiran bukti bayar & kontrak privat, cetak PDF A4, cache baca-saja hari-H bersih saat logout). UI fokus 1 pernikahan; skema DB sudah siap multi-wedding.
  - **Phase 2 (`EP-6`, Backlog `ST-13`–`ST-16`):** Mobile App iOS/Android (Expo RN) offline-first, QR check-in/e-guestbook live, website undangan ber-tema & WA Business API, floorplan drag-and-drop, mode multi-klien WO.
- **Arsitektur & Stack (`docs/ARCHITECTURE.md` & `docs/adr/ADR-001-tech-stack-and-mobile-ready-api.md`):**
  - Monorepo `pnpm` + Turborepo + TypeScript strict: `apps/web` (Next.js App Router, Tailwind, TanStack Query) + `packages/{api,domain,validation,db,config}`.
  - **API-First Hono (`/api/v1/*` + OpenAPI 3.1)** — **dilarang menaruh domain logic di Next.js Server Actions** agar 100% siap Mobile Expo RN di Phase 2.
  - **Neon Serverless PostgreSQL + Drizzle ORM** (14 tabel tenant-scoped `wedding_id`), **Better Auth** (Cookie Web + Bearer Mobile), **Cloudflare R2 Private Bucket** (Presigned URL), **Vitest TDD + Playwright**, **GitHub Actions CI**.
- **Desain Anti-Slop & Hasil Retro Sprint 0 (`WED-3` — Perlu Redesign):**
  - 4 prototype lama di `docs/design/prototypes/` **ditolak user** (terlalu krem/serif & terasa seperti aplikasi tahun 2000-an).
  - **Arah Visual Baru dari User:** **Modern, Clinical, Classy** (bukan krem/serif jadul; patokan: Mercury / Attio / Linear Light / Stripe + web wedding/event planner modern).
  - **Aturan Wajib Baru (Hasil Retro):** (1) Wajib cari referensi web serupa nyata dulu sebelum `uiux` mulai mendesain; (2) Buat **1 desain fokus saja** (jangan 3–4 file); (3) Wajib *Visual Self-Check* render PNG via Chrome/Edge headless lokal & inspeksi gambarnya sebelum diserahkan ke user.
  - **Review dari HP ke Depan:** Mulai Sprint 1 pakai live HTTPS Preview URL (Cloudflare Pages Preview) agar review di HP instan.

---

## 3. Peta ID Notion (Source of Truth — Tanpa Search Ulang)
- **Project Home:** `42ce5c2a-f03e-8166-8d7c-ecfa86c49be3`
- **Jira Board (`WED-`):** DB `42ce5c2a-f03e-810c-9f92-eaf1e3090cf5` · DS `collection://42ce5c2a-f03e-8161-8eda-000b402ecad7`
- **Tosca QA (`TC-`):** DB `42ce5c2a-f03e-81a4-ad4c-cd02210e12e8` · DS `collection://42ce5c2a-f03e-814e-b4be-000b4499b5dc`
- **Confluence Docs:** DB `42ce5c2a-f03e-81e2-9182-fd7ce04c895b` · DS `collection://42ce5c2a-f03e-81c1-97ba-000bfb182388`
- **Sprint 0:** Epic `42ce5c2a-f03e-81d8-98a6-e3d9ec9e270b` · `WED-1` `42ce5c2a-f03e-8117-84ba-fa68384440a0` (`Done`) · `WED-2` `42ce5c2a-f03e-8105-b261-f942c7ec1959` (`Done`) · `WED-3` `42ce5c2a-f03e-81cb-9a57-f0d7331b7582` (`In Progress`)
- **Epics:** `EP-1` `42ce5c2a-f03e-8157-a2af-df62bf71e223` · `EP-2` `42ce5c2a-f03e-81e6-8248-ead325b50511` · `EP-3` `42ce5c2a-f03e-8112-8192-f14b2a326c6e` · `EP-4` `42ce5c2a-f03e-81a0-b04c-f29d3a847c03` · `EP-5` `42ce5c2a-f03e-81b7-ba23-c288aa2f011e` · `EP-6` `42ce5c2a-f03e-8120-ac82-fcf77bf5ec84`
- **Sprint 1 Stories:** `ST-01` `42ce5c2a-f03e-8138-aa31-fbc343ba2302` · `ST-02` `42ce5c2a-f03e-81f2-b746-f67462118650` · `ST-03` `42ce5c2a-f03e-81c6-a593-cca09ccce6e2` · `ST-04` `42ce5c2a-f03e-81ef-8ede-e546f42c1d25` · `ST-05` `42ce5c2a-f03e-81d1-8592-f69e7dc44e59` · `ST-06` `42ce5c2a-f03e-815a-893c-f38603594c96`
- **Sprint 1 Foundation Tasks:** `FOUND-1` `42ce5c2a-f03e-812b-9827-ee89d8e567bf` · `FOUND-2` `42ce5c2a-f03e-81c4-8617-d3aee52a2d9e`
- **Sprint 2 Stories:** `ST-07` `42ce5c2a-f03e-811f-b4b7-f7b5cf3d5975` · `ST-08` `42ce5c2a-f03e-816f-af33-ce44e7ad8710` · `ST-09` `42ce5c2a-f03e-8180-9819-c1f7488b45b9` · `ST-10` `42ce5c2a-f03e-81cf-b1cf-f56297416082` · `ST-11` `42ce5c2a-f03e-8135-b654-f815d4dba9b9` · `ST-12` `42ce5c2a-f03e-812a-9d66-d8a218770272`
