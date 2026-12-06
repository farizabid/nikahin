# ADR-001: Tech Stack Terkunci & Arsitektur API-First Siap Mobile (`EP-6`)

- **Status:** Accepted (`WED-2` — Gate 2; keputusan *tech stack* tetap terkunci, cakupan fitur & model member `owner|partner` maks 2 mengikuti Pivot v2 di [ARCHITECTURE.md](../ARCHITECTURE.md))
- **Tanggal:** 2026-12-05
- **Owner:** Tech Lead / Architect (`lead`)
- **Konteks Terkait:** [PRD-wedding-planner.md](../prd/PRD-wedding-planner.md), [USER-STORIES-MVP.md](../prd/USER-STORIES-MVP.md), [ARCHITECTURE.md](../ARCHITECTURE.md)

---

## 1. Context

Wedding Planner dibangun dalam dua fase:
1. **Phase 1 — Web App MVP (`ST-01` s.d. `ST-12`):** Ruang kerja pernikahan khas Indonesia (multi-sesi, budget termin IDR bulat, lampiran bukti bayar & kontrak privat, CRM vendor + link `wa.me`, checklist KUA/seserahan, tamu + RSVP publik tanpa login, meja VIP, rundown hari-H, ekspor PDF A4, dan cache baca-saja offline).
2. **Phase 2 — Mobile App & Advanced (`EP-6`):** Aplikasi mobile iOS/Android offline-first (QR check-in, push notification) dan mode multi-klien Wedding Organizer (WO).

Batasan utama:
- Biaya infrastruktur awal harus **ramah free-tier (USD 0/bln)** namun mudah scale komersial (*SaaS-ready*).
- Tidak boleh ada rewrite backend atau duplikasi aturan bisnis saat masuk Phase 2 Mobile App.
- Keamanan tenant (`wedding_id`) dan privasi dokumen kontrak/bukti bayar wajib ketat sejak Sprint 1.

---

## 2. Decision

Kami menetapkan **TypeScript API-First Modular Monolith** dengan komposisi berikut:
1. **Monorepo `pnpm` + Turborepo:** Memisahkan `apps/web` (Next.js App Router) dari `packages/api` (Hono OpenAPI), `packages/domain` (pure TS TDD), `packages/validation` (Zod), dan `packages/db` (Drizzle ORM). Folder `apps/mobile` (Expo RN) baru ditambahkan pada `EP-6` (YAGNI).
2. **Kontrak HTTP `/api/v1/*` via Hono (`@hono/zod-openapi`):** Semua mutasi dan pembacaan data melalui HTTP REST/JSON tervalidasi Zod. **Next.js Server Actions dilarang untuk business logic** agar klien Mobile di `EP-6` langsung mengonsumsi endpoint identik. Di Phase 1, Hono di-mount di `apps/web/src/app/api/v1/[...route]/route.ts` (0 biaya deploy tambahan), dan siap diekstrak ke Cloudflare Workers / Node standalone kapan saja.
3. **Neon Serverless PostgreSQL + Drizzle ORM:** Dipilih dibanding Supabase Free untuk menghindari *auto-pause 7 hari*, memperoleh 1 GB storage + DB branching gratis, serta skema SQL type-safe (`BIGINT` untuk IDR bulat tanpa floating-point error).
4. **Better Auth + Workspace RBAC Aplikasi:** Dipilih karena open-source tanpa batas MAU, mendukung Cookie `HttpOnly` untuk Web dan Bearer Token (`@better-auth/expo`) untuk Mobile, dengan aturan RBAC (`OWNER`, `EDITOR`, `VIEWER`) serta guard *last owner* ditulis jelas dan mudah diuji di TypeScript (`packages/domain/rbac.ts`).
5. **Cloudflare R2 Private Bucket + Presigned URL:** Dipilih untuk bukti bayar (`ST-04`, ≤5 MB) & kontrak vendor (`ST-05`, ≤10 MB) karena kuota gratis **10 GB + 0 egress fee**, menjaga traffic file tidak membebani serverless API.
6. **Ekspor PDF A4 via Native Print View (`ST-11`) & Cache Baca-Saja via Service Worker + IndexedDB (`ST-12`):** Menghindari ketergantungan server Puppeteer/Chromium berat di free-tier sekaligus memastikan halaman hari-H tetap terbaca offline dan bersih saat logout.

---

## 3. Alternatives Considered & Trade-offs

| Alternatif | Alasan Ditolak |
| :--- | :--- |
| **Next.js Server Actions Monolith** | Mengikat domain logic ke protokol internal Next.js sehingga tidak dapat dipakai langsung oleh Expo/iOS/Android di `EP-6` tanpa menulis ulang seluruh API layer. |
| **Supabase All-in-One BaaS** | Free-tier melakukan *auto-pause* setelah 7 hari inaktif (mengganggu staging/demo), batas storage 1 GB + egress 5 GB cepat habis oleh dokumen kontrak/bukti bayar, dan RBAC multi-tenant terkunci di raw SQL RLS. |
| **Server-Side PDF (Puppeteer / Playwright)** | Membutuhkan memori besar (>512 MB), rawan timeout di serverless free-tier, dan menambah kompleksitas binary Chromium; CSS `@media print` A4 sudah memenuhi seluruh AC `ST-11`. |
| **Microservices / Message Broker sejak Phase 1** | Over-engineering (*melanggar YAGNI*); beban operasional tinggi tanpa kebutuhan skala di MVP. |

---

## 4. Consequences, Risks & Mitigations

- **Konsekuensi Positif:** Satu bahasa (TypeScript), 100% *pure logic* dapat diuji cepat lewat TDD (Vitest), biaya awal USD 0, nol vendor lock-in, dan jalur menuju Expo Mobile App (`EP-6`) tinggal menambah `apps/mobile`.
- **Risiko 1 — Cold Start DB Free-Tier:** Neon scale-to-zero dapat menimbulkan latensi awal ~300–500 ms setelah idle 5 menit. *Mitigasi:* Hanya berdampak di tahap dev/awal; hilang otomatis saat upgrade tier produksi berbayar.
- **Risiko 2 — Penyalahgunaan Kuota R2 via Presigned URL:** *Mitigasi:* Server wajib memvalidasi role (`OWNER`/`EDITOR`), MIME type whitelist, dan batas `Content-Length` (5 MB / 10 MB) sebelum menerbitkan presigned PUT URL berdurasi singkat (≤5 menit).
- **Risiko 3 — Kebocoran Data Privat di Perangkat Bersama (`ST-12`):** *Mitigasi:* Proses Logout wajib mengeksekusi penghapusan seluruh store IndexedDB & Cache API secara sinkron sebelum redirect ke `/login`.
- **Disengaja Ditunda (YAGNI):** Scaffolding `apps/mobile`, WhatsApp Business API berbayar, push notification queue, dan PostgreSQL RLS tambahan (ditambahkan pasca-MVP saat multi-klien WO aktif di `EP-6`).
