# PRD — Wedding Planner (Web Phase 1 & Mobile Phase 2)

> **Status:** Draft Final PM (`WED-1`) — Menunggu konfirmasi akhir jika ada penyesuaian asumsi baseline.
> **Owner:** Product Manager (`pm`) · **Terhubung ke Notion:** [Confluence Docs — Specs & ADRs](https://app.notion.com/p/42ce5c2af03e81e29182fd7ce04c895b)

## 1. Summary
**Wedding Planner** adalah aplikasi ruang kerja (*workspace*) pernikahan terpadu khas Indonesia yang membantu pasangan pengantin, keluarga, dan panitia/Wedding Organizer (WO) merencanakan hingga mengeksekusi hari-H tanpa tersebar di banyak spreadsheet dan grup chat. Phase 1 hadir sebagai Web App responsif dengan modul operasional lengkap (Budget Termin IDR, Vendor, Checklist, Tamu & RSVP WhatsApp, Meja VIP, dan Rundown Hari-H), disiapkan secara arsitektural untuk ekspansi ke Aplikasi Mobile (iOS/Android) dan mode multi-klien WO pada Phase 2.

## 2. Contacts
- **Product Sponsor:** User (Pemilik Produk) — pengambil keputusan prioritas scope & persetujuan gerbang rilis.
- **Project Lead (Orchestrator):** Penanggung jawab sinkronisasi SDLC, Notion Board, dan persetujuan lintas fase.
- **Product Manager (`pm`):** Pemilik PRD, spesifikasi fungsional, dan Acceptance Criteria backlog.
- **Technical Lead (`lead`), UI/UX (`uiux`), Engineering (`dev`), QA (`qa`), DevOps (`devops`):** Tim eksekusi vertical slice sesuai kontrak `docs/SDLC.md`.

## 3. Background
Pernikahan di Indonesia melibatkan proses panjang (6–18 bulan), multi-sesi (*Lamaran*, *Akad Nikah/Pemberkatan*, *Resepsi*), anggaran bertahap (*DP–Termin–Pelunasan* dalam Rupiah), ratusan hingga ribuan tamu dengan kuota keluarga & VIP, serta dokumen spesifik seperti KUA/Catatan Sipil dan seserahan. Saat ini, pasangan dan panitia terpaksa menggabungkan 4–5 alat terpisah: Excel untuk budget, Notion/catatan untuk checklist, WhatsApp untuk koordinasi & RSVP, dokumen teks untuk rundown, serta layanan undangan pihak ketiga.

Kompetitor global (*Zola*, *The Knot*, *WithJoy*, *Bridebook*) tidak dirancang untuk kultur multi-sesi, Rupiah tanpa desimal, dan distribusi WhatsApp Indonesia. Sementara pemain lokal seperti *Bridestory* dominan di marketplace vendor dan pembayaran, belum menjadi ruang kerja operasional harian yang menyatu. Peluang utama ada pada satu alat kerja praktis, bersih, privat, dan siap komersial sejak fondasi awal.

## 4. Objective
Menghadirkan satu sumber kebenaran (*single source of truth*) operasional pernikahan agar pasangan dan tim hari-H dapat mengendalikan anggaran, memastikan kehadiran tamu, serta mengeksekusi acara secara tenang dan tepat waktu.

**Key Results (Target Validasi Rilis Phase 1 — 90 hari pasca-peluncuran awal):**
1. **Aktivasi Perencanaan:** ≥70% workspace baru menyelesaikan onboarding, mencatat minimal 5 pos anggaran beserta termin, dan mengundang minimal 1 kolaborator dalam 7 hari pertama.
2. **Konversi RSVP Terukur:** ≥60% tamu yang dikirimi tautan RSVP publik via WhatsApp mengisi konfirmasi kehadiran tanpa gagal autentikasi.
3. **Kesiapan Hari-H:** ≥80% proyek aktif berhasil mengekspor Buku Panduan Hari-H (PDF Rundown + Vendor + VIP) dan membuka tampilan cache baca-saja hari-H tanpa error pemblokir.

## 5. Market Segments
1. **Segmen Utama — Pasangan Calon Pengantin & Keluarga/Panitia di Indonesia:** Pasangan yang merencanakan pernikahan mandiri atau semi-WO bersama orang tua/panitia, membutuhkan kontrol biaya ketat (IDR), visibilitas tugas bersama, dan kepastian jumlah porsi katering.
2. **Segmen Sekunder — Wedding Organizer (WO) / Koordinator Hari-H:** Profesional atau koordinator yang diundang masuk ke workspace klien pada Phase 1, dan menjadi target ekspansi mode multi-klien pada Phase 2.

*Batasan Segmen:* Mayoritas akses perencanaan dilakukan dari desktop/laptop dan ponsel secara bergantian, sedangkan saat hari-H akses didominasi layar ponsel di lokasi dengan sinyal tidak selalu stabil.

## 6. Value Propositions (6-Part JTBD)

### Segmen Utama: Pasangan Pengantin & Keluarga/Panitia
- **Who:** Pasangan calon pengantin Indonesia dan keluarga/panitia yang berkolaborasi mengurus pernikahan multi-sesi.
- **Why:** Ingin anggaran tidak bocor, tenggat vendor/KUA tidak terlewat, jumlah porsi katering tepat, dan hari-H berjalan sesuai jadwal.
- **What before:** Mengelola Excel yang rawan salah rumus, bukti bayar tercecer di chat WA, daftar tamu ganda antar keluarga, dan rundown versi lama yang membingungkan panitia.
- **How:** Satu workspace web yang menautkan Budget Termin IDR, CRM Vendor + lampiran privat, Checklist bertanggal mundur, Tamu + link RSVP WhatsApp tanpa login, Meja VIP, dan Rundown Hari-H siap cetak PDF serta cache baca-saja.
- **What after:** Sisa anggaran dan jatuh tempo termin terlihat seketika, total pax hadir otomatis mengunci porsi katering, dan seluruh panitia memegang rundown serta daftar kontak vendor yang sama.
- **Alternatives:** Excel/Google Sheets (manual, tidak terintegrasi RSVP), *Bridestory* (fokus marketplace), *WithJoy/Zola* (tidak sesuai adat, IDR, dan alur WA Indonesia).
- **Value Proposition Statement:** *Satu workspace pernikahan lengkap khas Indonesia yang menyatukan anggaran termin, vendor, tamu RSVP WhatsApp, dan rundown hari-H dalam satu sumber kebenaran—menggantikan tumpukan spreadsheet dan grup chat.*

### Segmen Sekunder: Wedding Organizer / Koordinator Hari-H
- **Who:** Koordinator hari-H atau WO skala kecil–menengah yang membantu pasangan mengeksekusi acara.
- **Why:** Ingin seluruh data vendor, tamu VIP, dan rundown teknis tersusun rapi dan sinkron dengan klien sebelum *technical meeting*.
- **What before:** Menyalin ulang data klien dari berbagai file ke dokumen panduan manual menjelang hari-H.
- **How:** Akses peran kolaborator langsung di workspace pasangan dengan ekspor PDF Buku Panduan dan cache baca-saja hari-H.
- **What after:** Persiapan *technical meeting* lebih cepat tanpa salin-tempel manual dan kru lapangan membaca jadwal terbaru di lokasi acara.
- **Alternatives:** *Aisle Planner* (mahal, berbasis USD, bukan kultur lokal) atau Google Docs manual.
- **Value Proposition Statement:** *Ruang kolaborasi langsung antara pengantin dan koordinator hari-H yang langsung menghasilkan Buku Panduan Hari-H siap pakai.*

## 7. Solution

### 7.1 Alur Fungsional Utama (End-to-End)
1. **Onboarding:** Pengguna mendaftar → membuat proyek pernikahan (nama pasangan, tanggal, multi-sesi, pagu budget IDR) → sistem menghasilkan kategori budget standar Indonesia & checklist mundur awal.
2. **Perencanaan & Kolaborasi:** Owner mengundang pasangan/keluarga/WO dengan peran (`Owner`, `Editor`, `Viewer`) → mendata kandidat vendor & lampiran kontrak privat → mengubah status ke `Booked` (tersinkron ke Budget & jadwal termin DP–Pelunasan) → menjalankan checklist per PIC.
3. **Tamu & RSVP:** Menambahkan/impor daftar tamu (grup, VIP, kuota pax) → menyalin/membuka link pesan personal `wa.me` → tamu mengisi konfirmasi & ucapan di halaman RSVP publik tanpa login → memetakan meja VIP.
4. **Hari-H & Pasca-Acara:** Menyusun rundown menit-per-menit per sesi → mengekspor PDF Buku Panduan Hari-H untuk *technical meeting* → memantau data kunci via cache baca-saja saat sinyal lemah → menyelesaikan checklist pasca-acara.

### 7.2 Key Features (Phase 1 — Web App MVP)
1. **Workspace & RBAC:** Setup proyek multi-sesi (*Lamaran, Akad, Pemberkatan, Resepsi*) dan kolaborasi aman berbasis peran (`Owner`, `Editor`, `Viewer`).
2. **Dashboard Komando:** Countdown hari-H, ringkasan pagu vs aktual vs terbayar, pengingat termin ≤7 hari, progres checklist, dan rekap RSVP/estimasi pax.
3. **Budget & Termin IDR:** Estimasi vs aktual dalam Rupiah bulat, jadwal DP–Termin–Pelunasan, lampiran bukti bayar privat, peringatan over-budget/over-kontrak, dan ekspor CSV.
4. **Vendor CRM Pribadi:** Simpan kontak WA, kategori, nilai deal, status, lampiran kontrak privat, serta tautan otomatis ke item Budget saat `Booked`.
5. **Checklist Mundur Khas Indonesia:** Template H-12 bulan s.d. H+7 (termasuk KUA/Catatan Sipil & seserahan/mahar), penugasan PIC, dan filter fase/status.
6. **Tamu, RSVP Publik `wa.me` & Meja VIP:** Impor CSV tamu, link RSVP publik tanpa login + buku ucapan opsional tervalidasi, tombol share `wa.me` gratis, dan pengelompokan meja/VIP dengan validasi kapasitas.
7. **Rundown Hari-H, PDF & Cache Baca-Saja:** Jadwal menit-per-menit multi-sesi, deteksi bentrok waktu, ekspor PDF Buku Panduan (A4), dan tampilan cache baca-saja untuk rundown, vendor, serta daftar tamu saat offline.

### 7.3 Kesiapan Arsitektur & Data
Aplikasi Phase 1 dibangun sebagai Web App mobile-responsive dengan penyimpanan data terisolasi per proyek pernikahan (`wedding_id`) agar skema langsung siap menampung multi-wedding untuk WO dan integrasi API Mobile App pada Phase 2 tanpa migrasi ulang yang merusak data. Detail pemilihan stack, penyimpanan privat lampiran, dan mekanisme cache ditentukan pada tiket arsitektur `WED-2`.

### 7.4 Assumptions & Open Questions
**Baseline Assumptions (Disetujui sebagai Dasar Eksekusi Phase 1):**
1. **Fokus UI Phase 1:** Dioptimalkan untuk pengelolaan 1 pernikahan (Pasangan + kolaborator Keluarga/Panitia/WO), sementara model data disiapkan multi-wedding untuk Phase 2.
2. **Pasar & Bahasa:** Indonesia-first (Bahasa Indonesia, mata uang `Rp`/IDR bulat, multi-sesi lokal, KUA/Catatan Sipil, seserahan/mahar, share `wa.me` gratis).
3. **Halaman Publik Phase 1:** Halaman RSVP publik bersih tanpa login + tombol share `wa.me` gratis + ucapan opsional tervalidasi; website undangan ber-tema & WA Business API ditunda ke Phase 2.
4. **Operasional Hari-H & Privasi:** Cache baca-saja untuk rundown, vendor, dan tamu saat sinyal lemah; kontak tamu serta lampiran kontrak/bukti bayar disimpan privat khusus anggota workspace; QR check-in realtime/offline penuh masuk Phase 2 Mobile App.
5. **Model Bisnis:** Fondasi siap komersial (*Freemium B2C / SaaS-ready*), tanpa integrasi payment gateway/escrow pembayaran vendor di Phase 1.

**Open Questions (Untuk Validasi Pasca-MVP / Sebelum Phase 2):**
1. Paket batasan tier gratis vs berbayar (mis. batas jumlah tamu, kapasitas lampiran, atau tema undangan) untuk monetisasi Freemium.
2. Kebutuhan integrasi WhatsApp Business API berbayar untuk blast otomatis dibanding alur share `wa.me` manual.

## 8. Release
- **Phase 1 — Web App MVP (2 Sprint Awal):**
  - *Sprint 1 — MVP:* Fondasi proyek, Auth & RBAC, Budget IDR, Jadwal Termin + bukti bayar, Vendor CRM + kontrak, dan Checklist mundur.
  - *Sprint 2:* Daftar Tamu + impor CSV, Halaman RSVP publik `wa.me` + ucapan, Pengelompokan Meja VIP, Rundown Hari-H, Dashboard Komando + PDF Buku Panduan, dan Cache baca-saja hari-H.
- **Phase 2 — Mobile App (iOS/Android) & Advanced (Setelah Validasi Phase 1):**
  - Aplikasi mobile offline-first untuk eksekusi hari-H & push notification tim.
  - QR Code Check-in & E-Guestbook meja penerima tamu dengan hitung katering live.
  - Website Undangan Digital ber-tema (galeri, peta, amplop digital/registry) & WA Business API.
  - Visual drag-and-drop denah meja (*floorplan*), moodboard, dan mode Multi-Klien WO.
- **Explicit Non-Goals (Tidak Dikerjakan di Phase 1):**
  - Marketplace/direktori pencarian vendor publik dan sistem ulasan vendor.
  - Payment gateway, cicilan, atau escrow transaksi ke vendor.
  - Fitur chat internal pengganti WhatsApp.
