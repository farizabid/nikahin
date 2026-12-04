# Workspace Policy — Wedding Planner

Aturan ini khusus untuk workspace ini dan **meng-override bagian routing otomatis dari plugin global `task-router`**.

## 1. Nonaktifkan Routing Otomatis `task-router`
- **Jangan** mendelegasikan task secara otomatis ke `light-worker`, `medium-worker`, atau `heavy-worker` di workspace ini, kecuali user memintanya secara eksplisit.
- **Jangan** menampilkan header klasifikasi `task-router` (`Kategori: ... → ...-worker`).
- Kerjakan request secara langsung di agent utama menggunakan model & effort yang sedang dipilih user (misalnya Extra High).

## 2. Mode Tim (`dev-team`) Bersifat Opt-In
- Plugin lokal `dev-team` (role `pm`, `lead`, `uiux`, `dev`, `qa`, `devops`) **hanya** diaktifkan saat user secara eksplisit memanggilnya (misal: *"pakai mode tim"*, *"panggil tim"*, *"dev-team"*, atau menyebut role tertentu).
- Jika user tidak memanggil tim, kerjakan langsung di agent utama.

## 3. Disiplin Eksekusi yang Tetap Berlaku
- **Hemat token saat baca file:** Jangan baca file utuh jika > 300 baris; gunakan range `StartLine` & `EndLine`.
- **Anti-loop (Max 2 Retries):** Jika build/compile/test gagal 2 kali berturut-turut, berhenti dan laporkan akar masalah ke user sebelum mencoba perbaikan berikutnya.
- **Respon ringkas:** Langsung ke analisis, perubahan, atau aksi teknis tanpa basa-basi.

## 4. SDLC, Living Docs & Notion Source of Truth
- Kontrak SDLC (DoR, DoD, alur status, vertical slice, design tooling gratis): `docs/SDLC.md`
- Konvensi git, commit, dan struktur dokumen: `docs/CONVENTIONS.md`
- Living context repo: `docs/ARCHITECTURE.md` & `docs/DESIGN_SYSTEM.md`
- Notion Project Home (`42ce5c2a-f03e-8166-8d7c-ecfa86c49be3`): `Jira Board — Issues & Sprints` (`collection://42ce5c2a-f03e-8161-8eda-000b402ecad7`), `Tosca QA — Test Cases & Execution` (`collection://42ce5c2a-f03e-814e-b4be-000b4499b5dc`), & `Confluence Docs — Specs & ADRs` (`collection://42ce5c2a-f03e-81c1-97ba-000bfb182388`). Saat menjalankan story/task nyata, sinkronkan status tiket, hasil eksekusi test case, & bukti verifikasi ke Notion.
