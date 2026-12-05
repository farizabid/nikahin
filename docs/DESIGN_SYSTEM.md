# Design System & Direction — Wedding Planner (Locked v1)

> **Status:** Approved & Locked (`WED-3` — **Done**, 2026-12-05)
> **North Star Mockups (Disetujui User):**
> - Desktop: [desktop-approved.jpg](design/mockups/desktop-approved.jpg)
> - Mobile: [mobile-approved.jpg](design/mockups/mobile-approved.jpg)
> - Referensi Inspirasi: `https://inv.akaddigitech.id/wedding-planner/`

## 1. Visual Direction (Megah, Bright, Beranimasi)
- **Atmosphere:** Radiant pure white (`#FFFFFF`) cards on airy pearl-mist (`#F4F9FB`) canvas — terang, lapang, segar, tanpa kesan gelap atau krem kusam.
- **Signature Accent:** Deep Royal Petrol Teal (`#0B556B`, highlight `#147A96`) dipadukan kilau halus Champagne Gold (`#D4A44C`) pada cincin progres & detail seremonial.
- **Botanical & Visual Assets:** Ilustrasi **watercolor eucalyptus & white blossoms asli** (PNG/WebP transparan — bukan SVG garis mentah) di sudut hero card + foto venue/vendor cerah beresolusi baik.
- **Component Stack:** Tailwind CSS + `shadcn/ui` + `Framer Motion` + `Lucide` + `next/font/google` (ter-bundle di Next.js agar tajam di lokal & mobile).

## 2. Core Design Tokens

| Token | Hex / Value | Pemakaian |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F4F9FB` | Latar kanvas utama (airy pearl-mist) |
| `--surface-card` | `#FFFFFF` | Kartu utama, modal, drawer |
| `--surface-tint` | `#EAF5F8` | Pill aktif, badge lembut, chip countdown |
| `--border-hairline` | `#DFECEF` | Border halus kartu & divider |
| `--brand-teal` | `#0B556B` | Tombol utama, donut progress, heading seremonial |
| `--brand-teal-hover` | `#084254` | Hover tombol utama |
| `--brand-teal-mid` | `#147A96` | Progress bar aktif & highlight gradien lembut |
| `--accent-gold` | `#D4A44C` | Cincin aksen tabungan, rating bintang, detail mewah |
| `--ink-primary` | `#0F2933` | Teks utama (kontras > 12:1) |
| `--ink-secondary` | `#46616C` | Teks sekunder (kontras > 5.5:1) |
| `--semantic-ok` | `#0D9488` | Tabungan `On Track`, budget `Aman`, vendor `Deal` |
| `--semantic-warn` | `#D97706` | Budget `Mendekati Limit (≥80%)` |
| `--semantic-danger` | `#E11D48` | `Overbudget`, kas negatif, validasi error |

## 3. Typography (`next/font/google`)
- **Couple Calligraphic Script:** `Great Vibes` (khusus nama pasangan di Hero Greeting `"Welcome back, Nadia & Raka"`).
- **Editorial Display Serif:** `Playfair Display` (`#0B556B`, judul bagian & angka countdown utama).
- **UI & Financial Sans:** `Plus Jakarta Sans` untuk semua label, tombol, kartu, tabel, & seluruh nominal `Rp` wajib memakai `tabular-nums`.

## 4. Motion & Interaction (Framer Motion)
- **Easing standar:** `[0.22, 1, 0.36, 1]` (halus, mewah, tanpa memantul murahan).
- **Signature Motions:**
  1. Live ticking countdown (`hari / jam / menit / detik`).
  2. Animated circular progress ring (`stroke-dashoffset`) & smooth budget bar fills.
  3. Subtle entrance stagger & hover elevation (`y: -2px`, soft teal shadow).
  4. **AI Wedding Assistant:** Desktop sebagai panel kanan/drawer elegan; Mobile sebagai 1 tombol tunggal (`AI Catat` di topbar atau 1 FAB bersih di atas bottom nav — jangan menimpa ikon bottom nav).
- Wajib menghormati `prefers-reduced-motion`.

## 5. Non-Negotiable UI Guardrails
- WCAG 2.1 AA (kontras teks ≥ 4.5:1, tap target mobile ≥ 44×44px, `:focus-visible`).
- Mobile-first (`390px`) bebas horizontal overflow (`overflow-x: clip`), maksimal fokus bersih per layar (tidak menumpuk 10+ kartu penuh border).
- Semua komponen interaktif wajib mendukung state: `default`, `hover`, `active`, `loading` (skeleton), `empty`, `error`, `disabled`.
