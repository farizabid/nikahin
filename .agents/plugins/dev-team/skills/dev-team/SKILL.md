---
name: dev-team
description: >-
  Opt-in multi-role engineering team workflow (PM, Lead, UI/UX, Dev, QA, DevOps)
  with adaptive tracks, user checkpoints, and strict handoffs. ONLY activate when
  the user explicitly invokes team mode (e.g. "pakai mode tim", "panggil tim",
  "dev-team", "kerjakan pakai tim") or explicitly requests specific team roles
  (PM/Lead/UIUX/Dev/QA/DevOps). NEVER activate automatically for regular tasks.
---

# Dev Team Workflow (Opt-In)

Skill ini mengorkestrasi tim multi-role (`pm`, `lead`, `uiux`, `dev`, `qa`, `devops`) dengan **Main Agent berperan sebagai Orchestrator**.

## 1. Aturan Aktivasi, Hierarki & Gate Hulu → Hilir
- **Hanya aktif** saat user secara eksplisit meminta mode tim atau memanggil role tertentu.
- **Hierarki Mutlak:** Main Agent berperan sebagai **Project Lead** (pemimpin proyek & gatekeeper). Seluruh subagent (`pm`, `lead`, `uiux`, `dev`, `qa`, `devops`) tunduk pada arahan Project Lead.
- **Strict PM-First Gate (Dilarang Mendahului):**
  - Semua fitur, FSD/PRD, User Stories, dan **Acceptance Criteria (AC)** wajib turun resmi dari **`pm`** dan disetujui user terlebih dahulu.
  - **`dev`, `devops`, `qa`, `uiux`, dan `lead` dilarang** mendefinisikan fitur/entitas/AC sendiri sebelum output `pm` disahkan.
  - Paralelisme **hanya boleh** dilakukan antar role pada fase yang dependensi hulunya sudah sah (mis. `lead` + `uiux` + `qa` paralel *setelah* PRD/AC `pm` disetujui; `dev` + `uiux` + `devops` paralel *setelah* Blueprint `lead` & DoR disetujui).
- **Efisiensi Project Lead (Tanpa Double-Hop):** Main Agent langsung bertindak sebagai Project Lead sekaligus menjalankan Blueprint & Final Code Review (2 sumbu `code-review`) tanpa men-spawn subagent `lead` terpisah, kecuali user memintanya secara eksplisit.
- **Model Tiering:** `pm`, `qa`, & `devops` default `model: flash` (cepat & hemat token); `dev` & `uiux` tetap `model: inherit`.
- **Respon Poin-Inti:** Semua laporan ke user wajib singkat berbasis bullet-point (tanpa paragraf bertele-tele, kecuali user meminta penjelasan detail).

## 2. Roster Role & Kapan Dipakai

| Subagent (`TypeName`) | Peran | Hak Akses | Kapan Dipakai |
| :--- | :--- | :--- | :--- |
| `pm` | Product Manager | Read-only | Fitur baru / requirement ambigu (`create-prd`, `user-stories`) |
| `lead` | Tech Lead / Architect | Read + inspeksi command | Blueprint arsitektur & Final Review (`code-review`, `architecture-design`, `security-review`) |
| `uiux` | UI/UX & Frontend Polish | Read/Write/Command | UI, layout, UX, a11y, & *unslop* tampilan (`unslop`, `ui-ux-pro-max`) |
| `dev` | Software Engineer | Read/Write/Command | Implementasi logic, API, bugfix, & TDD (`test-driven-development`, `systematic-debugging`) |
| `qa` | Quality Assurance | Read/Write(test)/Command | Verifikasi AC, E2E/integration test, security check (`webapp-qa`, `chrome-devtools`) |
| `devops` | DevOps / Infra / Release | Read/Write/Command | Dockerfile, CI/CD, env, deploy (`docker-review`, `pipeline-review`) |

## 3. Pilih Track Workflow (Adaptif)

Pilih track paling ringan yang cukup untuk permintaan user:

1. **Track 1 — Cepat (Bugfix / Tweaks Jelas)**
   - Alur: `dev` → `qa`
   - Skip `pm`, `lead`, `uiux`, `devops` kecuali benar-benar relevan.
2. **Track 2 — Fitur Standar**
   - Fase 1 (Planning): `pm` (AC & scope) → `lead` (Blueprint + file ownership)
   - **Checkpoint User #1:** Sajikan ringkasan AC + Blueprint dan minta konfirmasi user sebelum coding dimulai *(lewati hanya jika user eksplisit bilang "langsung eksekusi tanpa tanya")*.
   - Fase 2 (Build): `uiux` dan `dev` (jalankan **paralel** jika file ownership terpisah jelas; jalankan **berurutan** atau pakai `Workspace: "share"` jika berpotensi menyentuh file yang sama).
   - Fase 3 (Quality Gate): `qa` → jika `PASS`, lanjut `lead` (Final Review Mode) → Laporan Akhir ke user.
3. **Track 3 — Full Release / Project Baru**
   - Sama seperti Track 2, ditambah `devops` pada Fase 2 (setelah Checkpoint #1) dan verifikasi kesiapan build/deploy sebelum Laporan Akhir.
4. **Mode Parsial (Single / Custom Role)**
   - Jika user hanya meminta role tertentu (misal *"minta PM bikin AC dulu"* atau *"suruh QA audit halaman ini"*), panggil hanya role tersebut tanpa memaksa seluruh track.

## 4. Aturan Handoff & Anti-Loop

- **Kontrak Ringkas:** Kirim hanya ringkasan terstruktur dari tahap sebelumnya (Goal, AC, Blueprint, File Ownership) ke subagent berikutnya—jangan kirim transkrip panjang mentah.
- **QA Reject Loop (Maks 2 Putaran):**
  - Jika `qa` mengembalikan `VERDICT: REJECT`, kirim daftar defect konkret ke `dev` (atau `uiux` untuk defect UI), lalu panggil `qa` lagi untuk verifikasi ulang.
  - Jika masih `REJECT` setelah **2 putaran perbaikan**, **STOP** — jangan loop terus; eskalasikan akar masalah & bukti kegagalan ke user.
- **Lead Changes Requested:** Jika `lead` mengembalikan `CHANGES_REQUESTED`, lakukan perbaikan target oleh `dev`/`uiux` lalu verifikasi ulang seperlunya (tetap dalam batas anti-loop).
- **Model Tiering:** `pm`, `qa`, `devops` memakai `model: flash`; `dev` & `uiux` memakai `model: inherit`. Override hanya bila user meminta eksplisit.

## 5. Sinkronisasi SDLC, Living Docs & Notion (Wajib)

Patuhi kontrak penuh di `docs/SDLC.md` dan `docs/CONVENTIONS.md`:

- **Living Docs Context:** Sebelum memanggil subagent, arahkan subagent membaca dokumen relevan di `docs/` (`SDLC.md`, `CONVENTIONS.md`, `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `docs/prd/`).
- **Centralized Notion Sync (oleh Project Lead via MCP `notion_notion` — Gaya Jira + Tosca + Confluence):**
  - **Jira Board — Issues & Sprints (`WED-`):** `collection://42ce5c2a-f03e-8161-8eda-000b402ecad7` (`Issue Type`: `Epic`/`Story`/`Task`/`Sub-task`/`Bug`/`Spike`, `Assignee Role`, `Sprint`, `Priority`, `Size`, `Parent Epic / Story`)
  - **Tosca QA — Test Cases & Execution (`TC-`):** `collection://42ce5c2a-f03e-814e-b4be-000b4499b5dc` (`Execution Status`: `Not Run`/`In Progress`/`Pass`/`Fail`/`Blocked`, `Linked Story / Bug`)
  - **Confluence Docs — Specs & ADRs:** `collection://42ce5c2a-f03e-81c1-97ba-000bfb182388`
  - **Lean Notion Sync (Maks 2 Update per Story):**
    1. **Saat Mulai Story:** pindah status ke `In Progress` (`Git Branch` + `Assignee Role`).
    2. **Saat Selesai Story (`DoD` terpenuhi):** update seluruh `TC-x` terkait (`Pass`/`Fail`), catat `Bug` jika ada, isi `Verification`, & pindah tiket ke `Done` dalam 1 batch akhir.
    - *(Update perantara hanya dilakukan jika ada blocker/eskalasi ke user.)*
- **Design Workflow Gratis & Visual Gate (`uiux`):**
  1. **Wajib Riset Referensi Web Serupa dulu** sebelum `uiux` mendesain layar/tema baru (cocokkan referensi produk nyata dengan selera user).
  2. Buat **maksimal 1 desain fokus & ringkas** (Tailwind, target ≤400 baris untuk prototype), simpan link-nya di `docs/DESIGN_SYSTEM.md` & `Confluence Docs` Notion.
  3. **Wajib *Visual Self-Check*** (render PNG Desktop & Mobile via browser headless dan inspeksi gambarnya) sebelum hasil desain diserahkan ke user.

## 6. Format Laporan Akhir ke User (Poin-Inti Saja)

Maksimal 4–6 bullet singkat (tanpa narasi panjang kecuali user minta penjelasan):
- **Tiket & Status:** `WED-<id>` → status Notion
- **Hasil & File:** daftar file berubah (`file:///...`)
- **Verifikasi:** hasil `qa` + review Project Lead
- **Next / Risiko:** 1 baris (tambahkan saran `/compact` jika 1 milestone/Story selesai)
