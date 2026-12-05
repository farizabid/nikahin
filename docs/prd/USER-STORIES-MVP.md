# MVP Epics & User Stories — Wedding Planner (Pivot v2)

> **Status:** Draft Pivot v2 (Menunggu Approval User — PM Gate) · **Total:** 4 Epics, 10 MVP Stories (`ST-01`–`ST-10`)

## Peta Epic & Sprint

| Epic | Nama Epic | Stories | Target Sprint |
| :--- | :--- | :--- | :--- |
| `EP-1` | Workspace Pasangan & Tabungan Pernikahan (Nabung) | `ST-01`, `ST-02`, `ST-03` | Sprint 1 |
| `EP-2` | Budgeting, Pengeluaran & Komparasi Finansial | `ST-04`, `ST-05`, `ST-06` | Sprint 1 |
| `EP-3` | Pipeline & Hasil Survey Vendor | `ST-07`, `ST-08` | Sprint 2 |
| `EP-4` | Konsep Pernikahan & AI Wedding Assistant | `ST-09`, `ST-10` | Sprint 2 |

---

## `EP-1`: Workspace Pasangan & Tabungan Pernikahan (Nabung)

### `ST-01`: Autentikasi, Setup Profil Pernikahan & Kolaborasi Pasangan
- **User Story:** Sebagai calon pengantin, saya ingin mendaftar/login, mengisi profil rencana pernikahan, dan mengundang pasangan ke ruang kerja yang sama agar data tabungan, budget, dan survey sinkron dan privat.
- **Acceptance Criteria:**
  1. **Given** pengguna baru login tanpa workspace, **When** menyelesaikan onboarding (nama pasangan, target tanggal/bulan nikah opsional, kota/lokasi, estimasi tamu), **Then** sistem membuat 1 workspace terisolasi (`wedding_id`).
  2. **Given** pemilik membuat kode/tautan undangan pasangan, **When** pasangan login dan menerimanya, **Then** pasangan terhubung ke `wedding_id` yang sama dengan hak baca/tulis setara.
  3. **Given** workspace sudah punya 2 anggota, **When** kode undangan dicoba diklaim lagi, **Then** sistem menolak dan membatalkan kode lama.
  4. **Given** pengguna workspace A mencoba mengakses resource milik workspace B via URL/API, **Then** server mengembalikan `403`/`404` tanpa membocorkan eksistensi data.

### `ST-02`: Target Tabungan & Pencatatan Setoran Pasangan
- **User Story:** Sebagai calon pengantin, saya ingin mengatur target dana pernikahan dan mencatat setiap setoran dari saya, pasangan, atau sumber bersama dalam Rupiah.
- **Acceptance Criteria:**
  1. **Given** menu Tabungan dibuka, **When** mengatur target tabungan & target tanggal, **Then** nominal tersimpan sebagai integer `Rp` (`>= 0`, `BIGINT`) tanpa desimal.
  2. **Given** form setoran diisi (nominal `Rp > 0`, tanggal, sumber: `Pasangan A` / `Pasangan B` / `Bersama` / `Lainnya`, catatan opsional), **When** disimpan, **Then** total tabungan terkumpul bertambah atomik & muncul di riwayat urut terbaru.
  3. **Given** entri setoran diedit/dihapus dengan konfirmasi, **Then** total tabungan terhitung ulang secara akurat.
  4. **Given** nominal `<= 0` atau non-numerik, **Then** validasi menolak dengan pesan Bahasa Indonesia yang jelas.

### `ST-03`: Progres Tabungan & Proyeksi Pencapaian Dana
- **User Story:** Sebagai calon pengantin, saya ingin melihat persentase progres, kontribusi per sumber, dan proyeksi bulan target tercapai agar kami bisa mengatur ritme nabung bulanan.
- **Acceptance Criteria:**
  1. **Given** target > 0 dan minimal 1 setoran ada, **Then** tampil persentase progres (`Terkumpul / Target`), nominal kekurangan (`max(0, Target - Terkumpul)`), dan rincian kontribusi per sumber.
  2. **Given** tanggal target di masa depan diatur, **Then** tampil rekomendasi **"Perlu nabung Rp X / bulan"** berdasarkan sisa bulan menuju target.
  3. **Given** riwayat setoran tersedia, **Then** tampil estimasi bulan/tahun target tercapai & status indikator (`On Track`, `Perlu Percepat`, atau `Target Tercapai`).
  4. **Edge case:** Target `0` tidak menyebabkan division-by-zero; progres >100% menampilkan status surplus tanpa angka negatif.

---

## `EP-2`: Budgeting, Pengeluaran & Komparasi Finansial

### `ST-04`: Pagu Anggaran (Budget) per Kategori Pernikahan
- **User Story:** Sebagai calon pengantin, saya ingin menyusun pagu anggaran per kategori nikah Indonesia agar batas biaya tiap pos jelas sebelum bertransaksi.
- **Acceptance Criteria:**
  1. **Given** halaman Budget dibuka pertama kali, **Then** tersedia preset kategori nikah Indonesia (Venue, Katering, Dekorasi, MUA & Busana, Dokumentasi, KUA/Administrasi, Seserahan/Mahar, Souvenir/Undangan, Lain-lain) yang dapat diaktifkan/diubah.
  2. **Given** pengguna menambah/mengubah/menghapus kategori kustom, **Then** Total Pagu Budget langsung terhitung ulang.
  3. **Given** kategori sudah memiliki transaksi pengeluaran, **When** pengguna mencoba menghapusnya, **Then** sistem mencegah penghapusan langsung dan meminta pemindahan/penghapusan transaksi terkait terlebih dahulu.

### `ST-05`: Pencatatan Pengeluaran, Termin Pembayaran & Bukti Bayar
- **User Story:** Sebagai calon pengantin, saya ingin mencatat setiap pengeluaran (`DP` / `Termin` / `Lunas` / `Harian`), menautkannya ke kategori/vendor, dan melampirkan bukti bayar privat.
- **Acceptance Criteria:**
  1. **Given** form pengeluaran valid (kategori, judul, nominal `Rp > 0`, tanggal, tipe bayar, vendor opsional), **When** disimpan, **Then** realisasi kategori bertambah & tampil di riwayat dengan filter kategori & tipe bayar.
  2. **Given** bukti bayar diunggah (`JPG`/`PNG`/`PDF`, maks 5 MB), **Then** file tersimpan privat dan hanya dapat diakses anggota `wedding_id` via signed URL berbatas waktu.
  3. **Given** realisasi kategori melampaui pagunya, **Then** tampil indikator `Overbudget (+Rp X)` tanpa memblokir pencatatan fakta transaksi.
  4. **Given** transaksi diedit/dihapus, **Then** seluruh total realisasi kategori dan ringkasan global langsung ter-update.

### `ST-06`: Dashboard Perbandingan Tabungan vs Budget vs Realisasi
- **User Story:** Sebagai calon pengantin, saya ingin membandingkan Tabungan Terkumpul, Total Budget, dan Realisasi Pengeluaran pada satu dashboard agar kondisi kas aktual selalu jelas.
- **Acceptance Criteria:**
  1. **Given** Dashboard dibuka, **Then** tampil 4 metrik integer `Rp`: **Tabungan Terkumpul**, **Total Budget**, **Realisasi Pengeluaran**, dan **Sisa Kas Tabungan Aktual** (`Tabungan Terkumpul - Realisasi Pengeluaran`).
  2. **Given** `Total Budget > Tabungan Terkumpul`, **Then** tampil indikator **Kekurangan Dana vs Budget**.
  3. **Given** daftar rincian kategori tampil, **Then** setiap kategori menunjukkan `Pagu`, `Terpakai`, `Sisa Pagu`, dan status (`Aman` / `Mendekati Limit >=80%` / `Overbudget`).
  4. **Edge case:** Bila `Realisasi > Tabungan Terkumpul`, Sisa Kas tampil eksplisit negatif `-Rp X` dengan warna peringatan.

---

## `EP-3`: Pipeline & Hasil Survey Vendor

### `ST-07`: Pipeline Daftar Vendor Potensial & Jadwal Survey
- **User Story:** Sebagai calon pengantin, saya ingin mencatat daftar vendor potensial, kontak, dan jadwal survey dalam pipeline agar tidak ada vendor terlewat.
- **Acceptance Criteria:**
  1. **Given** vendor baru ditambah (nama wajib, kategori wajib, kota/lokasi, kontak WA/IG/telp, estimasi awal opsional), **Then** tersimpan dengan status default `To Survey`.
  2. **Given** pengguna memindah status di antara 6 tahap (`To Survey` → `Dijadwalkan` → `Sudah Survey` → `Shortlist` → `Deal` / `Ditolak`, termasuk tanggal & jam bila `Dijadwalkan`), **Then** perubahan status dan jumlah per tahap langsung terbarui (termasuk pindah mundur).
  3. **Given** filter kategori, status, atau pencarian nama diterapkan, **Then** daftar tersaring seketika tanpa reload penuh.

### `ST-08`: Catatan Hasil Survey, Lampiran & Perbandingan Antar Vendor
- **User Story:** Sebagai calon pengantin, saya ingin mencatat hasil survey vendor (paket, harga, plus-minus, rating, foto/brosur) dan membandingkan 2–3 vendor berdampingan sebelum memutuskan `Deal`.
- **Acceptance Criteria:**
  1. **Given** detail vendor dibuka, **When** pengguna menyimpan hasil survey (rincian paket, harga penawaran `Rp`, daftar `Plus`, daftar `Minus`, rating `1–5`, catatan, dan lampiran privat maks 5 file JPG/PNG/PDF ≤5 MB), **Then** data tersimpan terisolasi per `wedding_id`.
  2. **Given** pengguna memilih 2–3 vendor lalu menekan **"Bandingkan"**, **Then** tampil komparasi *side-by-side* (desktop) / kartu ringkas (mobile) berisi Harga Paket, Rating, Plus, Minus, dan Status.
  3. **Given** status vendor diubah ke `Deal` dengan harga final, **Then** sistem menawarkan opsi cepat (opsional) mencatat DP/kontrak ke kategori Budget/Pengeluaran terkait.

---

## `EP-4`: Konsep Pernikahan & AI Wedding Assistant

### `ST-09`: Pengelolaan Konsep & Rencana Acara Pernikahan
- **User Story:** Sebagai calon pengantin, saya ingin menyusun dan menyimpan ringkasan konsep pernikahan (tema, palet warna, gaya/adat, estimasi tamu, prioritas, tautan referensi) agar selaras dengan vendor dan konteks AI.
- **Acceptance Criteria:**
  1. **Given** halaman Konsep dibuka, **When** mengisi/mengubah tema utama, gaya/adat, palet warna, estimasi tamu, prioritas/non-prioritas, dan tautan referensi eksternal, **Then** data tersimpan per workspace.
  2. **Given** pengguna menempelkan tautan referensi eksternal, **Then** hanya protokol `http://` atau `https://` yang diizinkan (blokir `javascript:` / XSS).
  3. **Given** konsep sudah tersimpan, **Then** ringkasannya otomatis dimuat sebagai konteks AI Assistant (`ST-10`).

### `ST-10`: AI Assistant Chat — Konsultasi Konsep & Pencatatan Terkonfirmasi
- **User Story:** Sebagai calon pengantin, saya ingin mengobrol dengan AI Assistant untuk merancang konsep/estimasi biaya sekaligus menyuruhnya mencatat tabungan, pengeluaran, atau vendor/survey dengan konfirmasi sebelum tersimpan.
- **Acceptance Criteria:**
  1. **Given** pengguna bertanya soal konsep atau alokasi biaya di Chat AI, **Then** AI menjawab secara kontekstual berbasis ringkasan data asli workspace aktif (Tabungan, Budget, Konsep, Vendor) tanpa akses lintas workspace.
  2. **Given** pengguna menulis perintah pencatatan alami (mis. *"Catat nabung bersama 5 juta"*, *"Catat DP venue 15 juta"*, *"Tambah vendor Katering Berkah status To Survey"*), **Then** AI mengekstrak draf terstruktur dan menampilkan **Kartu Preview Konfirmasi** dengan tombol **"Simpan"** dan **"Batal/Edit"**.
  3. **Given** pengguna belum menekan **"Simpan"**, **Then** **0 baris data** tertulis ke DB; saat **"Simpan"** ditekan, server memvalidasi ulang skema, integer `Rp`, dan kepemilikan `wedding_id`.
  4. **Given** pesan berisi *prompt injection* atau aksi di luar whitelist (`create_saving_draft`, `create_expense_draft`, `create_vendor_draft`, `update_concept_draft`), **Then** sistem menolaknya dengan aman; bila LLM timeout/limit tercapai, fallback ramah tampil tanpa mengganggu form manual.
