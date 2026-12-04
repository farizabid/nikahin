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
- Jangan menduplikasi pekerjaan subagent di agent utama; fokus sebagai Project Lead (jaga urutan gate, siapkan brief berbasis kontrak hulu yang sah, sinkron Notion, dan gabungkan laporan akhir).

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
- **Model Override:** Semua agent default `model: inherit` (mengikuti model/effort aktif user). Jika user meminta mode hemat untuk role tertentu (misal `pm` atau `devops`), boleh pass `Model: "flash"` saat `invoke_subagent`.

## 5. Sinkronisasi SDLC, Living Docs & Notion (Wajib)

Patuhi kontrak penuh di `docs/SDLC.md` dan `docs/CONVENTIONS.md`:

- **Living Docs Context:** Sebelum memanggil subagent, arahkan subagent membaca dokumen relevan di `docs/` (`SDLC.md`, `CONVENTIONS.md`, `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `docs/prd/`).
- **Centralized Notion Sync (oleh Project Lead via MCP `notion_notion` — Gaya Jira + Tosca + Confluence):**
  - **Jira Board — Issues & Sprints (`WED-`):** `collection://42ce5c2a-f03e-8161-8eda-000b402ecad7` (`Issue Type`: `Epic`/`Story`/`Task`/`Sub-task`/`Bug`/`Spike`, `Assignee Role`, `Sprint`, `Priority`, `Size`, `Parent Epic / Story`)
  - **Tosca QA — Test Cases & Execution (`TC-`):** `collection://42ce5c2a-f03e-814e-b4be-000b4499b5dc` (`Execution Status`: `Not Run`/`In Progress`/`Pass`/`Fail`/`Blocked`, `Linked Story / Bug`)
  - **Confluence Docs — Specs & ADRs:** `collection://42ce5c2a-f03e-81c1-97ba-000bfb182388`
  - Buat atau ambil tiket `WED-<id>` sebelum kerja dimulai, lalu perbarui `Status` & `Assignee Role` di setiap transisi:
    - Mulai `pm` → `Refining` (`Assignee Role: PM`)
    - PRD/AC `pm` disetujui user → turunkan Blueprint `lead`, Design Spec `uiux`, & Test Cases `TC-x` (`qa`, status `Not Run`) → setelah User Approve DoR, pindah tiket ke `Ready`
    - Mulai `uiux`/`dev`/`devops` → `In Progress` + isi `Git Branch` (`feat/wed-<id>-<slug>`)
    - Mulai `qa` → `In QA` (`Assignee Role: QA`) & update tiap Test Case `TC-x` (`Pass`/`Fail`/`Blocked` + bukti). Jika `REJECT` → buat/tautkan `Issue Type: Bug` (`Severity: Blocker/Major/Minor`) dan kembalikan Story ke `In Progress` (maks 2 loop).
    - QA `PASS` (semua `TC-x` terkait `Pass`) → `Lead Review` (`Assignee Role: Lead`)
    - Lead `APPROVE` + Living Docs diperbarui → `Done` + isi ringkasan bukti di kolom `Verification` (**DoD wajib terpenuhi**).
- **Design Workflow Gratis & Visual Gate (`uiux`):**
  1. **Wajib Riset Referensi Web Serupa dulu** sebelum `uiux` mendesain layar/tema baru (cocokkan referensi produk nyata dengan selera user).
  2. Utamakan 1 desain fokus modern & berkelas (**Code-First UI Preview** + komponen modern di Sprint 1, opsional Excalidraw/Penpot), simpan link-nya di `docs/DESIGN_SYSTEM.md` & `Confluence Docs` Notion.
  3. **Wajib *Visual Self-Check*** (render PNG Desktop & Mobile via browser headless dan inspeksi gambarnya) sebelum hasil desain diserahkan ke user.

## 6. Format Laporan Akhir ke User

Sajikan ringkasan padat setelah workflow selesai:
1. **Tiket Notion (`WED-<id>`) & Track/Role yang Dijalankan**
2. **Ringkasan Hasil & Daftar File Berubah** (dengan clickable link `file:///...`)
3. **Status Verifikasi & DoD** (hasil `qa` + verdict `lead` + status tiket di Notion)
4. **Risiko / Tindak Lanjut Tersisa** (jika ada)
