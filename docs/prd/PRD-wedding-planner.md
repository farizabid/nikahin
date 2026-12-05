# PRD — Wedding Planner (Pre-Wedding Financial, Vendor Survey & AI Concept Companion)

> **Status:** Draft Pivot v2 (Menunggu Approval User — PM Gate) · **Tanggal:** 2026-12-05

## 1. Summary
Aplikasi web **Wedding Planner** untuk pasangan calon pengantin di Indonesia yang sedang mempersiapkan pernikahan. Produk ini menyatukan **tabungan bersama (nabung)**, **budgeting & pencatatan pengeluaran IDR**, **pipeline & catatan hasil survey vendor potensial**, serta **AI Wedding Assistant** yang bisa diajak chat merancang konsep sekaligus membantu mencatat transaksi/vendor secara aman (*human-in-the-loop*).

## 2. Contacts
- **Product Owner / Sponsor:** User (Pengarah Visi Produk & Reviewer)
- **Delivery Lead:** Project Lead (Main Agent — Arsitektur, Gatekeeping & Rilis)

## 3. Background
Persiapan pernikahan di Indonesia berlangsung 3–18 bulan dengan transaksi bernominal besar dalam Rupiah (`DP`, `Termin`, `Pelunasan`, belanja harian) dan puluhan survey vendor lapangan. Calon pengantin saat ini memecah catatan di spreadsheet, chat WhatsApp, galeri foto brosur, dan chat AI generik yang tidak mengetahui kondisi dana/budget asli mereka.

## 4. Objective
Membantu pasangan menjaga keselarasan antara **kemampuan tabungan nyata**, **budget & pengeluaran**, **pilihan vendor berbasis fakta survey**, dan **konsep pernikahan** dalam satu ruang kerja terpusat.
- **KR1:** Pasangan dapat mengatur target tabungan, pagu budget kategori, dan mencatat transaksi pertama dalam **≤ 5 menit**.
- **KR2:** **100%** aksi pencatatan yang diekstrak AI Assistant melewati konfirmasi eksplisit user sebelum disimpan (`0` mutasi otomatis tanpa izin, `0` error pembulatan IDR).
- **KR3:** Pasangan dapat membandingkan minimal **2 vendor hasil survey** berdampingan (*side-by-side*) lengkap dengan paket, harga, plus-minus, dan rating.

## 5. Market Segment(s)
- **Segmen Utama:** Pasangan calon pengantin Indonesia (usia 23–35 tahun) yang merencanakan pernikahan mandiri / semi-mandiri dengan kendali anggaran ketat.
- **Batasan MVP:** 1 acara pernikahan per workspace, maksimal 2 akun login kolaborator (Pasangan A & Pasangan B). Tidak mencakup WO multi-klien atau operasional hari-H di fase ini.

## 6. Value Proposition(s)
- **Who:** Pasangan calon pengantin yang sedang menabung, mensurvey vendor, dan merancang konsep nikah.
- **Why:** Menghindari *overbudget*, catatan survey tercecer, dan ide konsep yang tidak realistis terhadap tabungan nyata.
- **What Before:** Excel/Sheets yang kaku di HP, catatan survey tenggelam di chat WA, brosur tercecer di galeri, dan ChatGPT tanpa konteks budget asli.
- **How:** 4 modul terhubung — Tabungan + Proyeksi, Budget vs Realisasi, Pipeline & Komparasi Survey Vendor, serta AI Assistant kontekstual yang bisa diajak chat konsep & membuat draf catatan transaksi untuk dikonfirmasi 1 klik.
- **What After:** Posisi keuangan (*Tabungan Terkumpul vs Budget vs Realisasi*) selalu transparan, seleksi vendor berbasis fakta survey, dan pencatatan harian cukup lewat chat alami.
- **Alternatives:** Spreadsheet manual, Notes/Notion, atau AI generik.

## 7. Solution

### 7.1 Core Flow
1. Daftar/login → buat profil pernikahan & undang pasangan → atur target tabungan & pagu budget kategori.
2. Catat setoran tabungan rutin (lihat progres & proyeksi bulan tercapai) + catat pengeluaran (DP/termin/lunas/harian & bukti bayar).
3. Tambah vendor potensial → jadwalkan & catat hasil survey (paket, harga, plus-minus, rating, foto/PDF) → bandingkan vendor → tandai `Deal`.
4. Susun konsep pernikahan & chat dengan AI Assistant → AI memberi saran berbasis data asli atau menawarkan kartu konfirmasi pencatatan cepat ke Tabungan / Pengeluaran / Vendor / Konsep.

### 7.2 Key Features (MVP)
- **Tabungan Pernikahan (`EP-1`):** Target dana, catat setoran per sumber (`Pasangan A` / `Pasangan B` / `Bersama` / `Lainnya`), progres, & proyeksi ketercapaian.
- **Budget & Pengeluaran (`EP-2`):** Pagu kategori nikah Indonesia, catat pengeluaran + tipe bayar + bukti bayar privat, & dashboard **Tabungan vs Budget vs Realisasi**.
- **Pipeline & Survey Vendor (`EP-3`):** 6 status (`To Survey` → `Dijadwalkan` → `Sudah Survey` → `Shortlist` → `Deal`/`Ditolak`), catatan hasil survey (paket, harga, plus-minus, rating 1–5, lampiran privat maks 5 file), & perbandingan *side-by-side*.
- **Konsep & AI Assistant (`EP-4`):** Profil konsep acara + AI Chat kontekstual (membaca ringkasan data workspace) + ekstraksi pencatatan ke **Kartu Preview Konfirmasi** (*human-in-the-loop*).

### 7.3 Technology & Security Constraints
- **Integritas Finansial IDR:** Semua nominal disimpan & dihitung sebagai integer `Rp` (`BIGINT`, tanpa float/desimal).
- **Isolasi Tenant (`wedding_id`):** Seluruh data, lampiran (signed URL privat, maks 5 MB JPG/PNG/PDF), dan konteks AI wajib terisolasi per `wedding_id`.
- **AI Safety Boundary:** AI dilarang menulis langsung ke DB; seluruh aksi hanya menghasilkan draf preview (`create_saving_draft`, `create_expense_draft`, `create_vendor_draft`, `update_concept_draft`), wajib dikonfirmasi user, dan divalidasi ulang di server (anti *prompt-injection*).

### 7.4 Assumptions & Guardrails
- Akses utama saat survey lapangan menggunakan browser mobile (mobile-first wajib).
- Lampiran bukti bayar & foto survey dibatasi maks **5 MB/file** (`JPG`/`PNG`/`PDF`); chat AI menerapkan batas kuota harian wajar (mis. 50 pesan/hari/workspace) agar aman biaya API.

## 8. Release Plan
- **MVP (2 Sprint — 4 Epics, 10 Stories):**
  - **Sprint 1 (Fondasi & Finansial):** `ST-01` (Auth & Pasangan), `ST-02` & `ST-03` (Tabungan & Proyeksi), `ST-04` & `ST-05` (Budget & Pengeluaran), `ST-06` (Dashboard Tabungan vs Budget vs Realisasi).
  - **Sprint 2 (Vendor Survey, Konsep & AI Assistant):** `ST-07` & `ST-08` (Pipeline, Hasil Survey & Komparasi Vendor), `ST-09` (Konsep Pernikahan), `ST-10` (AI Assistant Chat & Pencatatan Terkonfirmasi).
- **Out-of-Scope / Phase 2 Backlog:** Tamu & RSVP publik, Buku Ucapan, QR Check-in, Seating Plan, Rundown Hari-H, Mode Offline Hari-H, Website Undangan/WA Blast, Mobile Native (Expo RN), Multi-klien WO, & sinkronisasi mutasi bank otomatis.
