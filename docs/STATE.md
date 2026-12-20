# Project State & Handover — Nikahin (Wedding Planner)

> **Fungsi File:** Memori ringkas lintas sesi & pasca-`/compact`. Wajib dibaca Project Lead di awal sesi baru / setelah `/compact` dan diperbarui setiap selesai 1 milestone atau Story.

---

## 1. Status Terkini (Per 2026-12-20)
- **Nama Brand Final (Terkunci):** **Nikah*in*** · **Tagline:** *Nikahin tanpa ribet*
- **Production URL (LIVE):** **`https://nikahin-psi.vercel.app`** — **10/10 rute HTTP `200 OK`**, `CSP`/`HSTS`/`X-Frame-Options: DENY` aktif, **4/4 integrasi produksi `true`** (`Neon Postgres` 16 tabel · `Supabase Storage` S3 Singapore `ap-southeast-1` private bucket `nikahin-private` · `Google OAuth` · `Gemini AI`).
- **Update Terbaru (2026-12-20):**
  - **Fix Upload S3 (`packages/api/src/storage.ts`):** `requestChecksumCalculation: "WHEN_REQUIRED"` & `responseChecksumValidation: "WHEN_REQUIRED"` untuk mencegah bug `x-amz-checksum-crc32=AAAAAA==` di presigned URL Supabase/R2.
  - **Navigasi 5 Menu Ringkas (`AppShell.tsx`):** `Beranda · Tabungan · Budget (2 tab: Rencana Budget | Pengeluaran) · Vendor · Undangan`, sedangkan `Konsep & Tema Acara` dipindahkan ke panel Akun (`CoupleInviteModal.tsx`).
  - **Menu Baru `/undangan`:** Daftar tamu dengan tag (`Teman`/`Keluarga`/`Tetangga`/`VIP`), pihak (`partner_a`/`partner_b`/`joint`), template pesan WA personal, tombol **Kirim WA 1 klik**, **Mode Kirim Beruntun**, serta sinkronisasi pax langsung ke simulasi `/budget?syncPax=X`.
  - **Upgrade `/vendor` & Wording:** Multi-select dropdown kategori dengan chip `×` + pencarian + `Pilih semua`; hint live perbandingan estimasi vs budget di form & kartu vendor; ubah `Tahap Pipeline` → `Status` + form Pros/Cons otomatis saat status `Sudah Survey`/`Deal`/`Ditolak`; seluruh wording `pagu` dibersihkan menjadi `budget`.
- **Desain & UX Terkunci (Sudah Dipoles & Lolos Uji HP/Web):**
  - Intro tanpa crop cincin tangan cowo (`/`), `/start` (`/mulai` redirect `307`) dengan ilustrasi anime pengantin Indonesia serong altar tajam (741 KB asli, tanpa wash kabut) & framing 3-kolom terbuka tengah, navigasi **left collapsible hover-to-expand sidebar** (`76px` → `248px` overlay halus) di Desktop + flush bottom-bar solid di Mobile (`Bayar` untuk `/pengeluaran`, 0 overlap), tipografi tegas **`Playfair Display` (`600–800`) + `Plus Jakarta Sans` (`400–800`) + `lining-nums tabular-nums`**, kelopak sakura GPU CSS di tepi kiri-kanan seluruh tab (`AppShell.tsx`), serta upload/gallery/HTML5 video player untuk Foto & Video Survey Vendor (`<= 25 MB`).
  - **`/budget` (Redesigned — Calm Editorial Twin of `/pengeluaran`):** Grid kartu 3-kolom penuh terbaca (menggantikan treemap & hover 3D tilt yang terlalu ramai) + bar proporsi tipis 1 baris + panel `Bantu Bagi Pagu` lipat (3 resep `Intimate`/`Ballroom`/`Akad` & simulasi tamu `100–600 pax`) + filter status (`Semua`/`Aman`/`Mendekati Limit`/`Overbudget`) + pencarian + klik kartu untuk expand quick-step (`-5jt`/`-1jt`/`+1jt`/`+5jt`) + Slide-Over Drawer (`+ Kategori` / `Atur Detail` / hapus 2-klik dengan guard `409`) + `Samakan Tabungan`.
  - **`/pengeluaran` (ACC Redesign):** Editorial Spotlight Receipt Gallery dengan **Spotlight khusus saat KLIK kartu** (hover tenang) + Category Pulse Strip + Stage Filter (`DP`/`Termin`/`Pelunasan`/`Harian`) + Vendor opsional + **`✦ Scan Nota AI`** (Gemini multimodal `POST /api/v1/ai/parse-receipt`, pre-fill saja / 0 auto-save) + Upload & Private Lightbox Bukti Bayar (`JPG`/`PNG`/`PDF <= 5 MB`, R2/IndexedDB) + badge `Overbudget (+Rp X)`.
  - **Penutupan AC Ketat (`ST-01`–`ST-10`):** Fix urutan `acceptWeddingInvite` sebelum `refreshFromServer` + skip auto-migrate di `/invite/*`; Onboarding `city` & `guestEstimate` + `PATCH /weddings/:id`; `/tabungan` target `>= 0`, `targetDate`, edit/hapus setoran inline, rincian kontribusi per sumber, pace status dinamis, & surplus; `/home` Sisa Kas Aktual (`-Rp X` danger), Kekurangan Dana vs Budget, & Sisa Pagu + status per kategori; `/vendor` kontak, jadwal survey, filter kategori + pencarian nama, Modal Detail/Edit Survey (`packageName`/`pros`/`cons`/`rating`/`notes`, selalu sync ke server), & komparasi lengkap; `/konsep` palet hex + prioritas terkirim penuh ke AI; `ai-draft-parser` prompt-injection guard; toast `syncError` di `AppShell`.
- **Infrastruktur Lokal & Security Hardening (Terverifikasi):**
  - Docker Compose (`docker-compose.yml`): `nikahin-postgres` (`postgres:16-alpine`, healthy, 16 tabel Drizzle + Better Auth ter-push) + `nikahin-s3` (`rustfs/rustfs:latest`, bucket privat `nikahin-private` + CORS aktif).
  - Server produksi lokal hidup di **`http://localhost:3001`** & Wi-Fi LAN `http://192.168.100.242:3001`.
  - Security Hardening: HTTP Security Headers (`CSP`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, `poweredByHeader: false`); `trustedOrigins` + `useSecureCookies` + minimal 8-char password; rate limit `POST /invites/:code/accept` & `POST /uploads/presign` + global safe `onError` + fail-fast `409` `POST /invites` saat anggota sudah 2; fix multi-turn AI chat ordering (`nowMs` vs `nowMs + 1` pada `ai_chat_messages`) agar draf lama tidak terulang.
  - Audit Dependensi (`pnpm audit --prod`): turun dari **7 → 1** (`drizzle-orm 0.45.4`, `postcss >= 8.5.23`, `uuid >= 11.1.1`; tersisa 1 advisory `zod` v3 yang dimitigasi batas `.max()` ketat).
  - Notion Synced: Jira Board `FOUND-1`/`FOUND-2` & `ST-01`–`ST-10` → **`Done`**; Tosca QA `TC-1`–`TC-13` → **`Pass`** (`2026-12-06`).
- **Langkah Berikutnya (Tahap 4 — Production Deploy):**
  1. Siapkan akun cloud produksi: **Neon Postgres** (database), **Cloudflare R2** (private bucket + CORS), & update Google OAuth Redirect URI ke domain produksi.
  2. Push repo ke GitHub & deploy `@repo/web` ke **Vercel** dengan env produksi (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `GOOGLE_CLIENT_ID`/`SECRET`, `GEMINI_API_KEY`, `R2_*`).
  3. Jalankan `db:push` ke Neon + smoke test produksi dari PC & HP.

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
