# Workspace Policy — Wedding Planner

Aturan ini khusus untuk workspace ini dan **meng-override bagian routing otomatis dari plugin global `task-router`**.

## 1. Nonaktifkan Routing Otomatis `task-router`
- **Jangan** mendelegasikan task secara otomatis ke `light-worker`, `medium-worker`, atau `heavy-worker` di workspace ini, kecuali user memintanya secara eksplisit.
- **Jangan** menampilkan header klasifikasi `task-router` (`Kategori: ... → ...-worker`).
- Kerjakan request secara langsung di agent utama menggunakan model & effort yang sedang dipilih user (misalnya Extra High).

## 2. Mode Tim (`dev-team`) Bersifat Opt-In
- Plugin lokal `dev-team` (role `pm`, `lead`, `uiux`, `dev`, `qa`, `devops`) **hanya** diaktifkan saat user secara eksplisit memanggilnya (misal: *"pakai mode tim"*, *"panggil tim"*, *"dev-team"*, atau menyebut role tertentu).
- Jika user tidak memanggil tim, kerjakan langsung di agent utama.

## 3. Disiplin Eksekusi & Mode Compact (Wajib)
- **Prioritas Konteks Ringkas (`Compact-First`):** Jaga konteks tetap bersih dan ringan. Setiap selesai 1 milestone/Story (atau sebelum konteks menumpuk panjang), perbarui `docs/STATE.md` terlebih dahulu lalu rekomendasikan user menjalankan `/compact` agar sesi tetap cepat & stabil tanpa kehilangan memori proyek.
- **Recovery Pasca-`/compact` / Sesi Baru:** Selalu baca `docs/STATE.md` terlebih dahulu untuk memulihkan status fase, keputusan terkunci, dan peta ID Notion sebelum meminta info ulang ke user atau melakukan search ulang.
- **Hemat token saat baca file:** Jangan baca file utuh jika > 300 baris; gunakan range `StartLine` & `EndLine`.
- **Handoff Subagent Padat:** Kirim hanya kontrak relevan (AC, File Ownership, path `docs/`) ke subagent, bukan log mentah panjang; tutup/bersihkan subagent lama yang sudah selesai fase bila tidak dilanjutkan.
- **Anti-loop (Max 2 Retries):** Jika build/compile/test gagal 2 kali berturut-turut, berhenti dan laporkan akar masalah ke user sebelum mencoba perbaikan berikutnya.
- **Respon Poin-Inti Saja (Wajib):** Jawab singkat dalam bentuk poin inti (hasil, aksi, keputusan, link file). Dilarang menulis paragraf panjang, narasi bertele-tele, atau mengulang konteks — berikan penjelasan detail **hanya** jika user memintanya secara eksplisit.
- **Efisiensi Eksekusi (Hasil Retro Sprint 0):**
  - Role ringan (`pm`, `qa`, `devops`) berjalan di `model: flash`; hanya `dev` & `uiux` memakai `model: inherit`.
  - Main Agent menjalankan peran Project Lead & Code Review langsung (jangan spawn subagent `lead` terpisah kecuali user meminta eksplisit).
  - Sinkronisasi Notion maksimal 2 titik per Story (mulai & selesai).
  - Desain UI: kunci arah visual dengan `image-generator` mockup dulu lalu langsung implementasi di `Next.js + Tailwind + shadcn/ui + Framer Motion` (hindari prototype HTML statis buangan).

## 4. SDLC, Living Docs & Notion Source of Truth
- **State & Handover terkini:** `docs/STATE.md` *(wajib update setiap selesai milestone/Story)*
- **Kontrak SDLC (PM-First Gate, DoR, DoD, Hierarki Project Lead):** `docs/SDLC.md`
- **Konvensi git, commit, & struktur dokumen:** `docs/CONVENTIONS.md`
- **Living context repo:** `docs/prd/PRD-wedding-planner.md`, `docs/prd/USER-STORIES-MVP.md`, `docs/ARCHITECTURE.md`, `docs/adr/ADR-001-tech-stack-and-mobile-ready-api.md`, & `docs/DESIGN_SYSTEM.md`
- **Notion Project Home (`42ce5c2a-f03e-8166-8d7c-ecfa86c49be3`):** `Jira Board — Issues & Sprints` (`collection://42ce5c2a-f03e-8161-8eda-000b402ecad7`), `Tosca QA — Test Cases & Execution` (`collection://42ce5c2a-f03e-814e-b4be-000b4499b5dc`), & `Confluence Docs — Specs & ADRs` (`collection://42ce5c2a-f03e-81c1-97ba-000bfb182388`). Saat menjalankan story/task nyata, sinkronkan status tiket, hasil eksekusi test case, & bukti verifikasi ke Notion.
