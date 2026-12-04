# User Stories & Backlog Resmi — Wedding Planner MVP

> **Owner:** Product Manager (`pm`) · **Sumber PRD:** `docs/prd/PRD-wedding-planner.md`
> **Sinkronisasi Jira Board Notion:** [Jira Board — Issues & Sprints](https://app.notion.com/p/42ce5c2af03e810c9f92eaf1e3090cf5)

---

## Daftar Epics

| Epic Code | Nama Epic | Target Rilis | Ringkasan Nilai Bisnis |
| :--- | :--- | :--- | :--- |
| `EP-1` | Workspace Pernikahan, Auth & Kolaborasi Peran | Phase 1 (Sprint 1) | Fondasi akun, proyek multi-sesi (siap multi-wedding di skema), dan akses tim aman berbasis RBAC. |
| `EP-2` | Budget Pernikahan & Jadwal Termin Pembayaran | Phase 1 (Sprint 1) | Kontrol penuh anggaran IDR bulat, jadwal cicilan DP–Pelunasan, lampiran bukti bayar, dan ekspor CSV. |
| `EP-3` | Vendor CRM, Lampiran Kontrak & Checklist Persiapan | Phase 1 (Sprint 1) | Direktori vendor pribadi tersinkron ke budget + checklist mundur khas Indonesia dengan penugasan PIC. |
| `EP-4` | Manajemen Tamu, RSVP Publik WA & Meja VIP | Phase 1 (Sprint 2) | Pendataan tamu & kuota, konfirmasi RSVP tanpa login via `wa.me`, buku ucapan, dan pemetaan meja VIP. |
| `EP-5` | Rundown Hari-H, Dashboard Komando, PDF & Cache Baca-Saja | Phase 1 (Sprint 2) | Pusat komando eksekusi, rundown menit-per-menit, ekspor PDF Buku Panduan A4, dan akses baca-saja hari-H. |
| `EP-6` | Phase 2 — Aplikasi Mobile (iOS/Android) & Fitur Lanjutan | Phase 2 (Backlog) | Mobile app hari-H offline-first, QR check-in/e-guestbook, undangan ber-tema, WA API, floorplan, & mode multi-klien WO. |

---

## Sprint 1 — MVP (`ST-01` s.d. `ST-06`)

### `ST-01` — Autentikasi & Onboarding Proyek Pernikahan
- **Parent Epic:** `EP-1` | **Sprint:** `Sprint 1 — MVP` | **Priority:** `Highest` | **Size:** `M (3)`
- **User Story:** Sebagai Calon Pengantin, saya ingin mendaftar/masuk dan membuat proyek pernikahan berisi tanggal, sesi acara (*Lamaran/Akad/Pemberkatan/Resepsi*), serta target pagu anggaran IDR, agar workspace siap pakai lengkap dengan template awal.
- **Scope:**
  - *In:* Registrasi, login/logout, form onboarding proyek pernikahan, multi-sesi acara, auto-generate kategori budget standar Indonesia & template checklist dasar.
  - *Out:* Login SSO pihak ketiga, perpindahan antar banyak proyek di UI (skema tetap memakai `wedding_id`).
- **Acceptance Criteria (QA Checklist):**
  1. Pengguna baru dapat mendaftar dengan email valid dan kata sandi (min. 8 karakter); email duplikat ditolak dengan pesan jelas tanpa membocorkan data akun lain.
  2. Form onboarding memvalidasi nama kedua mempelai wajib diisi, minimal 1 sesi acara aktif dengan tanggal valid, dan target pagu anggaran berupa bilangan bulat `> 0` (format `Rp`).
  3. Setelah submit onboarding sukses, sistem otomatis membentuk 1 proyek (`wedding_id`), minimal 8 kategori budget standar Indonesia (Venue, Katering, Dekorasi, MUA/Busana, Dokumentasi, Seserahan/Mahar, Administrasi KUA/Sipil, Lain-lain), dan minimal 10 item checklist bawaan.
  4. Pengguna langsung diarahkan ke workspace proyek sebagai `Owner` dan data tetap tersimpan setelah reload halaman.
  5. Pengguna yang belum login diarahkan ke halaman login saat mengakses route workspace mana pun.

### `ST-02` — Kolaborasi Berbasis Peran (`Owner`, `Editor`, `Viewer`)
- **Parent Epic:** `EP-1` | **Sprint:** `Sprint 1 — MVP` | **Priority:** `High` | **Size:** `M (3)`
- **User Story:** Sebagai Owner pernikahan, saya ingin mengundang pasangan, keluarga, atau WO dengan peran `Owner`, `Editor`, atau `Viewer`, agar perencanaan berjalan paralel tanpa risiko perubahan atau penghapusan yang tidak semestinya.
- **Scope:**
  - *In:* Undang anggota via email/tautan undangan ber-token, ubah peran, keluarkan anggota, penegakan izin API & UI.
  - *Out:* Audit log historis mendetail per field, batas kuota kolaborator berbayar.
- **Acceptance Criteria (QA Checklist):**
  1. Hanya `Owner` yang dapat mengirim undangan, mengubah peran, mengeluarkan anggota, atau menghapus proyek pernikahan.
  2. Penerima undangan yang valid bergabung ke workspace sesuai peran yang ditetapkan; tautan undangan yang sudah dipakai, dicabut, atau kedaluwarsa ditolak dengan pesan jelas.
  3. Pengguna berperan `Viewer` hanya dapat melihat data; seluruh aksi tulis/ubah/hapus disembunyikan di UI dan ditolak API dengan status `403`.
  4. Pengguna berperan `Editor` dapat membuat/mengubah data operasional (budget, vendor, checklist, tamu, rundown) tetapi ditolak (`403`) saat mencoba menghapus proyek atau mengubah peran anggota.
  5. Sistem menolak permintaan penurunan peran atau penghapusan `Owner` terakhir agar proyek tidak kehilangan pemilik.
  6. Permintaan API ke `wedding_id` milik proyek lain yang bukan keanggotaan pengguna selalu ditolak dengan status `403`.

### `ST-03` — Pengelolaan Pos Anggaran (Estimasi vs Aktual) Format IDR & Ekspor CSV
- **Parent Epic:** `EP-2` | **Sprint:** `Sprint 1 — MVP` | **Priority:** `Highest` | **Size:** `M (3)`
- **User Story:** Sebagai Calon Pengantin, saya ingin mencatat pos biaya beserta nilai estimasi dan aktual dalam Rupiah bulat per kategori, agar saya langsung tahu selisih biaya dan sisa pagu anggaran.
- **Scope:**
  - *In:* CRUD kategori & pos biaya, kalkulasi otomatis estimasi/aktual/sisa/selisih, indikator over-budget, filter kategori, ekspor CSV.
  - *Out:* Multi-mata uang dan konversi kurs.
- **Acceptance Criteria (QA Checklist):**
  1. Semua input nominal menerima bilangan bulat IDR `≥ 0` tanpa pecahan sen/floating-point error (input negatif, desimal, atau huruf ditolak dengan pesan validasi) dan ditampilkan berformat `Rp 1.500.000`.
  2. Total estimasi, total aktual, total selisih per kategori, dan sisa pagu (`pagu - total aktual`) terhitung akurat secara otomatis setiap ada tambah/ubah/hapus pos.
  3. Jika `total aktual > pagu anggaran` (atau aktual pos > estimasi pos), sistem menampilkan indikator visual over-budget yang jelas beserta nominal kelebihannya.
  4. Menghapus kategori yang masih memiliki pos biaya meminta konfirmasi eksplisit atau mencegah penghapusan tanpa kehilangan data tak terduga.
  5. Tombol Ekspor CSV mengunduh file UTF-8 valid berisi seluruh pos anggaran, kategori, estimasi, aktual, dan status terbayar sesuai filter aktif.

### `ST-04` — Jadwal Termin Pembayaran (DP–Termin–Pelunasan) & Lampiran Bukti Bayar
- **Parent Epic:** `EP-2` | **Sprint:** `Sprint 1 — MVP` | **Priority:** `Highest` | **Size:** `L (5)`
- **User Story:** Sebagai Calon Pengantin, saya ingin menjadwalkan termin pembayaran (DP, Termin 1, Pelunasan) pada setiap pos biaya dan mengunggah bukti bayar secara privat, agar tidak ada tagihan vendor yang terlewat atau salah hitung.
- **Scope:**
  - *In:* CRUD termin per pos biaya, status `Belum Bayar`/`Lunas`, tanggal jatuh tempo, indikator jatuh tempo ≤7 hari & lewat tempo, unggah lampiran bukti bayar privat (JPG/PNG/PDF).
  - *Out:* Pembayaran langsung via payment gateway atau pengingat otomatis via WA/email.
- **Acceptance Criteria (QA Checklist):**
  1. Setiap pos biaya dapat memiliki 1 atau lebih termin (label, nominal IDR bulat `> 0`, tanggal jatuh tempo, status `Belum Bayar`/`Lunas`).
  2. Jika penjumlahan seluruh termin pada satu pos melebihi nilai aktual/kontrak pos tersebut, sistem menampilkan peringatan eksplisit selisih kelebihan dan mensyaratkan penyesuaian nilai kontrak atau konfirmasi sadar sebelum menyimpan.
  3. Menandai termin sebagai `Lunas` otomatis menambah angka `Total Terbayar` dan mengurangi `Sisa Belum Dibayar` pada pos biaya maupun ringkasan anggaran.
  4. Termin `Belum Bayar` dengan jatuh tempo `≤ 7 hari` dari hari ini diberi label `Segera Jatuh Tempo`, dan `< hari ini` diberi label `Terlambat`.
  5. Unggah bukti bayar hanya menerima tipe JPG/PNG/PDF maksimal 5 MB; file tersimpan secara privat dan hanya dapat diakses oleh anggota workspace terautentikasi.

### `ST-05` — Direktori Vendor Pribadi, Lampiran Kontrak & Sinkronisasi Budget
- **Parent Epic:** `EP-3` | **Sprint:** `Sprint 1 — MVP` | **Priority:** `High` | **Size:** `M (3)`
- **User Story:** Sebagai Calon Pengantin, saya ingin mengelola daftar kandidat dan vendor terpilih beserta kontak WA, kontrak privat, dan nilai paketnya, agar data vendor dan pos anggaran selalu sinkron tanpa input ganda.
- **Scope:**
  - *In:* CRUD vendor pribadi (nama, kategori, PIC, nomor WA, status `Shortlist`/`Negosiasi`/`Booked`/`Lunas`, nilai deal, catatan, lampiran kontrak PDF/gambar privat), tautan otomatis ke 1 pos Budget, tombol buka chat `wa.me`.
  - *Out:* Direktori marketplace vendor publik dan rating/review publik.
- **Acceptance Criteria (QA Checklist):**
  1. Anggota (`Owner`/`Editor`) dapat menambah, mengubah, mencari, dan memfilter vendor berdasarkan kategori dan status.
  2. Nomor WhatsApp vendor dinormalisasi ke format internasional (`62...`) sehingga tombol "Hubungi WA" membuka tautan `https://wa.me/62...` dengan benar; format nomor tidak valid ditolak saat simpan.
  3. Saat status vendor diubah menjadi `Booked` dan memiliki nilai deal `> 0`, sistem menawarkan tautan otomatis untuk membuat/mengaitkan 1 pos biaya terkait di modul Budget; perubahan status berulang pada vendor yang sudah tertaut tidak membuat pos biaya duplikat.
  4. Lampiran kontrak menerima PDF/JPG/PNG maksimal 10 MB dan tersimpan privat (hanya anggota workspace yang dapat mengunduh/melihat).
  5. Menghapus vendor yang tertaut ke pos biaya menampilkan konfirmasi pilihan apakah pos biaya terkait dipertahankan (lepas tautan) atau ikut dihapus.

### `ST-06` — Checklist Persiapan Mundur (Termasuk KUA & Seserahan) + Penugasan PIC
- **Parent Epic:** `EP-3` | **Sprint:** `Sprint 1 — MVP` | **Priority:** `High` | **Size:** `M (3)`
- **User Story:** Sebagai Pengantin atau Koordinator/WO, saya ingin mengelola checklist tugas berdasarkan fase mundur (termasuk KUA/Catatan Sipil dan seserahan) serta menugaskan PIC, agar seluruh persiapan selesai tepat waktu.
- **Scope:**
  - *In:* CRUD tugas checklist, pengelompokan fase mundur (H-12 bln s.d. H+7) & kategori (termasuk Administrasi KUA/Sipil & Seserahan/Mahar), assign PIC dari anggota workspace, filter status/fase/PIC, hitung progres %.
  - *Out:* Dependensi tugas otomatis (Gantt chart) dan notifikasi push.
- **Acceptance Criteria (QA Checklist):**
  1. Template bawaan proyek mencakup tugas spesifik Indonesia (minimal: berkas KUA/Catatan Sipil, daftar seserahan/mahar, test food, fitting busana, dan technical meeting) dengan tenggat relatif terhadap tanggal acara utama.
  2. Anggota (`Owner`/`Editor`) dapat menambah, mengubah, menghapus, dan mencentang selesai/batal selesai pada setiap tugas dengan pembaruan persentase progres (`selesai / total`) secara langsung.
  3. Penugasan PIC hanya dapat memilih anggota terdaftar di workspace terkait (atau Belum Ditugaskan); jika anggota dikeluarkan, tugas miliknya tidak hilang melainkan kembali ke status Belum Ditugaskan.
  4. Daftar tugas dapat difilter secara kombinasi berdasarkan fase waktu, status (`Belum`, `Selesai`, `Terlambat`), dan PIC.
  5. Tugas dengan tenggat lewat hari ini yang belum dicentang otomatis ditandai `Terlambat`.

---

## Sprint 2 (`ST-07` s.d. `ST-12`)

### `ST-07` — Daftar Tamu, Grup/VIP, Kuota Pax & Impor CSV
- **Parent Epic:** `EP-4` | **Sprint:** `Sprint 2` | **Priority:** `Highest` | **Size:** `M (3)`
- **User Story:** Sebagai Calon Pengantin, saya ingin mendata daftar tamu beserta grup keluarga, status VIP, sesi undangan, dan kuota pax (termasuk impor CSV), agar jumlah undangan dan estimasi porsi katering terkontrol akurat.
- **Scope:**
  - *In:* CRUD tamu (nama, nomor WA privat, grup Keluarga Pria/Wanita/VIP/Rekan, sesi undangan, kuota pax), pencarian & filter, impor CSV massal dengan validasi per baris, ringkasan kuota & estimasi porsi.
  - *Out:* Pengiriman WA massal otomatis dan cetak stiker label fisik.
- **Acceptance Criteria (QA Checklist):**
  1. Form tamu memvalidasi nama wajib diisi dan kuota pax bilangan bulat minimal `1` (maksimal `20`); nomor WA/kontak tamu hanya dapat dilihat oleh anggota workspace terautentikasi.
  2. Setiap tamu dapat diberi penanda `VIP`, kategori grup, dan pilihan sesi acara yang diikuti (Akad saja, Resepsi saja, atau Keduanya).
  3. Impor CSV memproses file dengan template kolom standar, menyimpan baris valid, dan menampilkan ringkasan jumlah baris berhasil beserta daftar nomor baris + alasan error untuk baris tidak valid (tanpa menggagalkan seluruh file).
  4. Rekap di bagian atas halaman selalu menampilkan total undangan, total kuota pax, total VIP, dan estimasi porsi katering.
  5. Pencarian nama tamu dan filter kombinasi (Grup, VIP, Sesi, Status RSVP) menampilkan hasil akurat tanpa duplikasi baris.

### `ST-08` — Halaman RSVP Publik Tanpa Login, Share `wa.me` & Buku Ucapan
- **Parent Epic:** `EP-4` | **Sprint:** `Sprint 2` | **Priority:** `Highest` | **Size:** `L (5)`
- **User Story:** Sebagai Calon Pengantin, saya ingin membagikan tautan RSVP unik per tamu melalui pesan WhatsApp (`wa.me`) agar tamu dapat mengonfirmasi kehadiran, jumlah pax, dan ucapan langsung tanpa perlu membuat akun.
- **Scope:**
  - *In:* Generate token unik per tamu, tombol share `wa.me` dengan template pesan personal Bahasa Indonesia, halaman RSVP publik tanpa login (detail acara dasar, Hadir/Tidak Hadir, jumlah pax, catatan/alergi, ucapan opsional), pembaruan ulang jawaban, moderasi/hapus ucapan oleh Owner/Editor.
  - *Out:* Kustomisasi tema desain undangan, galeri foto, pemutar musik, dan amplop digital.
- **Acceptance Criteria (QA Checklist):**
  1. Di daftar tamu, tombol "Kirim via WA" membuka `https://wa.me/<nomor>?text=<pesan_ter-encode>` (atau salin pesan jika nomor WA kosong) yang memuat sapaan nama tamu dan tautan RSVP bertoken unik.
  2. Tamu yang membuka tautan bertoken valid dapat melihat nama dirinya, info sesi yang diundang, dan mengirim RSVP tanpa login; token acak/tidak valid menampilkan halaman error bersih tanpa mengekspos data tamu lain atau kontak privat.
  3. Jika tamu memilih `Hadir`, input jumlah pax wajib berupa bilangan bulat antara `1` sampai `kuota_pax` tamu tersebut (nilai `0`, negatif, atau `> kuota_pax` ditolak di UI & API); jika `Tidak Hadir`, jumlah pax otomatis tersimpan `0`.
  4. Ucapan opsional dibatasi maksimal 500 karakter, disanitasi dari HTML/script (mencegah XSS), dan dapat dihapus/disembunyikan oleh `Owner`/`Editor` di workspace.
  5. Tamu dapat membuka ulang tautan yang sama untuk memperbarui konfirmasi (sebelum RSVP ditutup oleh Owner), dan rekap status RSVP di workspace langsung terupdate tanpa data ganda.

### `ST-09` — Pengelompokan Meja & Daftar Tamu VIP
- **Parent Epic:** `EP-4` | **Sprint:** `Sprint 2` | **Priority:** `Medium` | **Size:** `S (2)`
- **User Story:** Sebagai Pengantin atau WO, saya ingin mengelompokkan tamu dan keluarga VIP ke daftar meja/area duduk beserta kapasitas kursinya, agar penempatan kursi VIP di gedung tertata tanpa kekurangan kursi.
- **Scope:**
  - *In:* CRUD meja/area duduk (nama meja, jenis VIP/Reguler, kapasitas kursi ≥1), penugasan/pemindahan tamu ke meja, penghitungan kursi terisi berdasar pax tamu, daftar tamu VIP belum kebagian meja.
  - *Out:* Canvas visual drag-and-drop denah ruangan (*floorplan* masuk Phase 2).
- **Acceptance Criteria (QA Checklist):**
  1. Anggota (`Owner`/`Editor`) dapat membuat, mengubah, dan menghapus meja dengan validasi nama wajib dan kapasitas bilangan bulat `≥ 1`.
  2. Setiap kartu meja menampilkan `kursi terisi / kapasitas` berdasarkan jumlah pax konfirmasi tamu (atau kuota pax bila tamu belum RSVP).
  3. Jika penempatan tamu membuat kursi terisi melebihi kapasitas meja, sistem menolak atau menampilkan peringatan *over-capacity* yang jelas sebelum penyimpanan.
  4. Satu tamu hanya dapat terdaftar di satu meja pada sesi yang sama; memindahkan tamu ke meja lain otomatis membebaskan kursi di meja sebelumnya.
  5. Tersedia filter/panel khusus "Tamu VIP Belum Mendapat Meja" agar tidak ada tamu kehormatan yang terlewat.

### `ST-10` — Penyusunan Rundown Hari-H Menit-per-Menit Multi-Sesi
- **Parent Epic:** `EP-5` | **Sprint:** `Sprint 2` | **Priority:** `Highest` | **Size:** `M (3)`
- **User Story:** Sebagai WO atau Calon Pengantin, saya ingin menyusun jadwal rundown menit-per-menit per sesi acara lengkap dengan PIC dan vendor terkait, agar alur hari-H terstruktur tanpa bentrok jadwal.
- **Scope:**
  - *In:* CRUD item rundown per sesi (*Lamaran/Akad/Pemberkatan/Resepsi*), jam mulai–selesai, aktivitas, lokasi, PIC anggota/teks panitia, tautan vendor terkait, catatan teknis, pengurutan kronologis otomatis, deteksi bentrok waktu.
  - *Out:* Timer live mundur realtime antar perangkat kru (masuk Phase 2 Mobile App).
- **Acceptance Criteria (QA Checklist):**
  1. Form item rundown memvalidasi jam mulai dan jam selesai wajib berformat waktu valid (`HH:MM`) dengan syarat ketat `jam_mulai < jam_selesai`; input terbalik atau sama ditolak dengan pesan error jelas.
  2. Seluruh item rundown pada satu sesi otomatis tampil terurut kronologis berdasarkan `jam_mulai` (lalu `jam_selesai`) tanpa perlu geser manual saat jam diubah.
  3. Jika dua atau lebih item dalam sesi yang sama memiliki rentang waktu saling tumpang tindih (`mulai_A < selesai_B && mulai_B < selesai_A`), sistem menampilkan penanda peringatan *Jadwal Bentrok* (namun tetap mengizinkan simpan untuk aktivitas paralel).
  4. Setiap item dapat menautkan vendor dari direktori pribadi dan PIC; jika vendor dihapus dari direktori, item rundown tetap utuh tanpa crash.
  5. Tampilan rundown dapat difilter berdasarkan sesi acara dan PIC.

### `ST-11` — Dashboard Komando & Ekspor PDF Buku Panduan Hari-H
- **Parent Epic:** `EP-5` | **Sprint:** `Sprint 2` | **Priority:** `High` | **Size:** `M (3)`
- **User Story:** Sebagai Calon Pengantin atau WO, saya ingin memantau ringkasan seluruh kesiapan pernikahan di satu Dashboard Komando dan mengekspor Buku Panduan Hari-H ke PDF A4, agar mudah mengambil keputusan dan dibagikan saat technical meeting.
- **Scope:**
  - *In:* Dashboard terintegrasi (countdown hari-H, ringkasan budget & termin jatuh tempo ≤7 hari, progres checklist, rekap RSVP/pax), pratinjau cetak & ekspor PDF Buku Panduan A4 (Ringkasan Acara, Rundown per sesi, Direktori Kontak Vendor `Booked`, Ringkasan Tamu VIP & Meja).
  - *Out:* Kustomisasi desain template PDF oleh pengguna.
- **Acceptance Criteria (QA Checklist):**
  1. Dashboard menampilkan angka real-time yang 100% konsisten dengan modul sumbernya: hari menuju tanggal acara utama, total pagu/aktual/terbayar/sisa IDR, jumlah termin `Segera Jatuh Tempo`/`Terlambat`, persentase checklist, dan total tamu (`Diundang`, `Hadir` + pax, `Tidak Hadir`, `Belum Jawab`).
  2. Jika proyek baru dibuat (data sebagian kosong), setiap kartu menampilkan *empty state* informatif dengan tautan aksi cepat ke modul terkait (bukan angka `NaN` atau halaman kosong).
  3. Klik "Ekspor / Cetak Buku Panduan Hari-H" menghasilkan tampilan cetak/PDF ukuran A4 memuat 4 bagian: Header Acara, Rundown kronologis per sesi, Daftar Kontak Vendor `Booked`, dan Daftar Tamu VIP beserta mejanya.
  4. Layout PDF A4 rapi tanpa kolom tabel terpotong horizontal, tidak ada tombol navigasi/sidebar aplikasi ikut tercetak, dan bekerja pada data sedikit maupun puluhan baris rundown.
  5. Anggota `Viewer` tetap dapat melihat Dashboard dan mengekspor PDF Buku Panduan, tetapi tidak melihat kontrol edit/hapus.

### `ST-12` — Cache Baca-Saja Hari-H (Offline-Resilient View)
- **Parent Epic:** `EP-5` | **Sprint:** `Sprint 2` | **Priority:** `Medium` | **Size:** `M (3)`
- **User Story:** Sebagai Pengantin atau Panitia Hari-H, saya ingin tetap bisa membuka Rundown, kontak Vendor, dan daftar Tamu/VIP terakhir dalam mode baca-saja saat koneksi internet di venue terputus, agar koordinasi lapangan tidak lumpuh.
- **Scope:**
  - *In:* Penyimpanan snapshot lokal aman di browser untuk 3 tampilan hari-H (Rundown, Kontak Vendor, Daftar Tamu/VIP + Meja), deteksi status online/offline, banner indikator mode baca-saja + stempel waktu sinkronisasi terakhir, pembersihan cache saat logout.
  - *Out:* Antrean sinkronisasi tulis offline (*offline mutation sync*) dan QR scanner (masuk Phase 2 Mobile App).
- **Acceptance Criteria (QA Checklist):**
  1. Saat pengguna membuka Rundown, Vendor, atau Tamu/VIP dalam kondisi online, aplikasi otomatis menyimpan snapshot data terbaru beserta stempel waktu `Terakhir disinkronkan`.
  2. Ketika koneksi jaringan diputus (simulasi *Offline* di browser DevTools) dan halaman dimuat ulang/dinavigasi ke 3 tampilan tersebut, data terakhir tetap tampil terbaca tanpa layar error putih.
  3. Saat offline, banner status *Mode Offline (Baca-Saja)* beserta waktu sinkronisasi terakhir tampil jelas, dan seluruh tombol aksi tulis/ubah/hapus dinonaktifkan (*disabled*) dengan keterangan singkat.
  4. Ketika koneksi internet kembali aktif, banner memperbarui status menjadi online dan data otomatis disegarkan ulang dari server.
  5. Saat pengguna menekan `Logout`, seluruh cache snapshot data privat (kontak tamu, vendor, rundown) langsung dibersihkan dari penyimpanan lokal browser.

---

## Phase 2 — Backlog Roadmap (`EP-6`, Belum Masuk Sprint)
- **`ST-13`:** Aplikasi Mobile (iOS/Android) Hari-H Offline-First & Push Notification Tim.
- **`ST-14`:** QR Code Check-In & E-Guestbook Meja Penerima Tamu dengan Hitung Katering Live.
- **`ST-15`:** Website Undangan Digital Ber-Tema, Galeri, Amplop Digital & Integrasi WA Business API.
- **`ST-16`:** Visual Drag-and-Drop Denah Meja (*Floorplan*) & Mode Multi-Klien WO Ber-Brand.
