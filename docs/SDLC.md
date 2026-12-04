# SDLC Charter — Wedding Planner

Dokumen ini adalah kontrak kerja resmi yang wajib dipatuhi Main Agent (Orchestrator) dan seluruh role `dev-team` (`pm`, `lead`, `uiux`, `dev`, `qa`, `devops`).

---

## 1. Notion Source of Truth (Gaya Jira + Tosca + Confluence)

- **Project Home:** https://app.notion.com/p/42ce5c2af03e81668d7cecfa86c49be3?pvs=204 (`page_id`: `42ce5c2a-f03e-8166-8d7c-ecfa86c49be3`)
- **Jira Board — Issues & Sprints (`WED-`):** https://app.notion.com/p/42ce5c2af03e810c9f92eaf1e3090cf5 (`data_source_id`: `collection://42ce5c2a-f03e-8161-8eda-000b402ecad7`) — hirarki `Epic → Story → Sub-task / Bug`, tab `SDLC Board`, `Backlog & Sprints`, `Epics Roadmap`, `Bug Tracker`, + template Story & Bug.
- **Tosca QA — Test Cases & Execution (`TC-`):** https://app.notion.com/p/42ce5c2af03e81a4ad4ccd02210e12e8 (`data_source_id`: `collection://42ce5c2a-f03e-814e-b4be-000b4499b5dc`) — terhubung 2 arah ke Story/Bug (`Linked Story / Bug`), tab `Execution Board` & `Security & Critical Gate`, + template Tosca Test Case.
- **Confluence Docs — Specs & ADRs:** https://app.notion.com/p/42ce5c2af03e81e29182fd7ce04c895b (`data_source_id`: `collection://42ce5c2a-f03e-81c1-97ba-000bfb182388`) — dokumen `PRD`, `Architecture`, `ADR`, `Design Spec`, `QA Report`, `Runbook`.

### Aturan Sinkronisasi Terpusat (Centralized & Lean Sync)
- **Main Agent (Project Lead)** adalah satu-satunya pihak yang meng-update Notion (Jira Board, Tosca QA, Confluence).
- **Maksimal 2 titik update per Story** (saat mulai `In Progress` & saat selesai `Done` beserta hasil batch `TC-x`) agar tidak boros tool call/token; update tambahan hanya saat ada `Bug`/blocker.
- Sebelum pindah ke `Done`, tiket wajib memiliki **`ID`**, **`Issue Type`**, **`Sprint`**, **`Git Branch`**, **`Verification`**, dan seluruh **`TC-x`** terkait berstatus **`Pass`**.
- Bug yang ditemukan `qa` dicatat sebagai `Issue Type: Bug` (`Blocker` / `Major` / `Minor`) dan ditautkan ke `TC-x` yang `Fail`.

---

## 2. Hierarki Tim, Alur Status SDLC & Gerbang Ketergantungan Ketat

### Hierarki Proyek
- **Main Agent = Project Lead** (pemimpin proyek, pengambil keputusan teknis/gate, dan satu-satunya penyinkron Notion). Seluruh subagent (`pm`, `lead`, `uiux`, `dev`, `qa`, `devops`) **tunduk pada Project Lead**.

### Aturan Ketergantungan Hulu → Hilir (Wajib, Tanpa Terkecuali)
1. **PM Gate Pertama (`WED-1` / setiap Story baru):** Semua fitur, FSD, Lean PRD, User Stories, dan **Acceptance Criteria (AC)** wajib turun dari **`pm`** dan disetujui user terlebih dahulu. Role lain **dilarang** mendefinisikan fitur, entitas domain, test case final, atau desain implementasi sendiri sebelum kontrak `pm` sah.
2. **Design & Architecture Gate (Hanya setelah kontrak `pm` sah):** Baru setelah PRD/AC dari `pm` disetujui, **`lead`** (Arsitektur & Blueprint), **`uiux`** (Design System & Wireframe), dan **`qa`** (Test Case Matrix & Threat Model) boleh berjalan **paralel** dengan mengacu 1-ke-1 pada fitur & AC resmi dari `pm`.
3. **Implementation Gate (`Ready` / DoR terpenuhi):** **`dev`** dan **`devops`** **dilarang mulai** sebelum Blueprint `lead`, kontrak UI `uiux`, dan Approval User di Checkpoint #1 selesai. Di fase `In Progress`, paralelisme hanya boleh dilakukan jika file ownership sudah dipisah eksplisit oleh Project Lead.

```text
Backlog → Refining (PM Only) → [User Approve PRD/AC] → Ready (Lead Blueprint + UIUX Spec + QA Plan → User Approve DoR) → In Progress (Dev/UIUX/DevOps) → In QA (QA) → Lead Review (Lead) → Done
```

| Status | Pemilik Fase | Aksi Wajib | Syarat Keluar |
| :--- | :--- | :--- | :--- |
| `Backlog` | User / PM | Ide/kebutuhan mentah masuk daftar. | Dipilih untuk dikerjakan. |
| `Refining` | `pm` | Susun Lean PRD (`create-prd`) atau User Story + AC (`user-stories`). | Story lolos 3 C's + INVEST & AC terukur. |
| `Ready` | `lead` + User | `lead` buat Blueprint + **File Ownership**; tampilkan **Checkpoint #1** ke user. | **DoR terpenuhi** & user menyetujui. |
| `In Progress` | `uiux` / `dev` / `devops` | Implementasi per **vertical slice** di branch fitur; `dev` terapkan TDD untuk logic kritis. | Build + unit test hijau + bukti verifikasi. |
| `In QA` | `qa` | Uji semua AC, edge case, regresi, security dasar, & browser audit (`webapp-qa`). | `VERDICT: PASS` (0 `Blocker`, 0 `Major`). |
| `Lead Review` | `lead` | Audit 2 sumbu (`code-review`: Standards + Spec) & security boundary. | `VERDICT: APPROVE`. |
| `Done` | Orchestrator | Update Living Docs (`docs/`), tutup tiket Notion + bukti verifikasi, laporan ke user. | **DoD terpenuhi**. |

### Definition of Ready (DoR)
Coding **dilarang dimulai** sebelum:
1. Ada tiket di `Tasks & Stories` Notion dengan Story & Acceptance Criteria terukur.
2. Ada Blueprint teknis & pembagian File Ownership dari `lead` (untuk Track 2 & 3).
3. User menyetujui rencana di Checkpoint #1 (kecuali user eksplisit meminta eksekusi langsung).

### Definition of Done (DoD)
Tiket **dilarang dipindah ke `Done`** sebelum:
1. Compile/build, lint, dan unit test lulus dengan bukti perintah nyata.
2. `qa` memberi **`VERDICT: PASS`** (tidak ada bug `Blocker` atau `Major` terbuka).
3. `lead` memberi **`VERDICT: APPROVE`** pada final review.
4. Living docs terkait di `docs/` & properti tiket Notion (`Status`, `Git Branch`, `Verification`) sudah diperbarui.

### Aturan Anti-Loop & Eskalasi
- Jika `qa` memberi `VERDICT: REJECT`, tiket kembali ke `In Progress` (`dev` atau `uiux`) untuk perbaikan akar masalah.
- Maksimal **2 putaran perbaikan**; jika masih gagal, **STOP** dan eskalasi bukti akar masalah ke user.

---

## 3. Strategi Tool Desain Gratis & Visual Quality Gate (Alternatif Figma)

1. **Gerbang Riset Referensi Web Serupa (Wajib Sebelum Desain):**
   - Sebelum `uiux` mulai mendesain layar/arah visual baru, wajib mencari referensi web/aplikasi nyata yang sejenis & sesuai selera visual user (mis. *modern, clinical, classy* ala Mercury / Attio / Linear Light / Stripe + produk wedding/event modern), lalu menyepakati referensinya dulu sebelum menulis kode UI.
2. **Default Utama — 1 Desain Fokus + Wajib *Visual Self-Check*:**
   - Fokus pada **1 desain tajam** (tidak membuat banyak file variasi setengah matang).
   - Setiap prototype/layar wajib dirender ke screenshot PNG (Desktop & Mobile `390px`) dan **diinspeksi visual secara nyata** oleh `uiux` / Project Lead sebelum diserahkan ke user.
3. **Alat Tambahan Gratis (Opsional):**
   - **[Excalidraw](https://excalidraw.com):** untuk wireframe low-fi & user flow cepat (`.excalidraw` di repo).
   - **[Penpot](https://penpot.app):** untuk kolaborasi visual manual jika dibutuhkan (simpan link di `Confluence Docs` Notion & [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)).

---

## 4. Standar Severity Bug (`qa`)

- **`Blocker`:** Crash, kehilangan data, celah keamanan, atau AC utama gagal total. **Wajib diperbaiki sebelum `Done`.**
- **`Major`:** Alur utama terganggu, bug UI parah/overflow di mobile, atau validasi penting gagal. **Wajib diperbaiki sebelum `Done`.**
- **`Minor`:** Polish kosmetik kecil atau edge case non-kritis. Boleh dicatat sebagai tiket `Bug (Minor)` di `Backlog` atas persetujuan user tanpa memblokir rilis.

---

## 5. Ritme Delivery & Efisiensi Eksekusi
- **Vertical Slice:** Setiap Story dikerjakan sebagai 1 irisan vertikal utuh (Data → API → UI → QA → Done).
- **Model Tiering:** `pm`, `qa`, `devops` menggunakan `model: flash`; `dev` & `uiux` menggunakan `model: inherit`.
- **Direct Project Lead Review:** Main Agent menjalankan Blueprint & Final Code Review langsung tanpa spawn subagent `lead` terpisah (kecuali diminta user).
- **Prototype Ringkas:** Maksimal 1 prototype Tailwind (≤400 baris) + wajib riset referensi web & *Visual Self-Check* PNG.
- **Compact & Komunikasi Ringkas:** Update `docs/STATE.md` + rekomendasikan `/compact` tiap selesai 1 milestone/Story; semua respon ke user wajib poin-inti saja kecuali user meminta penjelasan detail.
