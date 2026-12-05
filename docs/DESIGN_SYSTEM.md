# Design System & Brand Identity — Nikahin (Locked v2)

> **Status:** Brand & Web Intro Approved (`Nikahin` — 2026-12-05)
> **Production Intro Asset:** [nikahin-intro.html](design/intro/nikahin-intro.html)
> **Vector Brand Logo:** [nikahin-logo.svg](design/intro/assets/nikahin-logo.svg)
> **Anime Transparent PNGs:** [hand-groom.png](design/intro/assets/hand-groom.png) · [hand-bride.png](design/intro/assets/hand-bride.png)
> **Tool Desain Resmi:** Penpot (`design.penpot.app` + Penpot MCP) & Mobbin MCP (riset referensi layar nyata).

## 1. Brand Identity — **Nikah*in***
- **Nama & Tagline:** **Nikah*in*** — *Nikahin tanpa ribet*
- **Logo Emblem:** Dua cincin emas bertaut (*interlocking rings*) dengan potongan berlian solitaire di cincin kanan, di atas wordmark `Nikah` (Royal Midnight Navy) + italic `in` (Brushed Champagne Gold).
- **Signature Opening Intro (Production Asset):**
  - Tangan anime pria (jas Royal Midnight Navy + manset kemeja putih + cufflink emas) & tangan anime wanita (kebaya brokat putih Indonesia + mutiara) meluncur lembut *edge-to-edge* berhenti hampir bertemu (0 tumpang tindih, 0 hentakan).
  - Cincin emas tunggal terlepas natural dari jari pria, berputar 3D mengikuti kurva halus ke atas menjadi cincin kanan emblem → cincin kedua tergambar bertaut → reveal **`Nikah` *`in`*** + **`Nikahin tanpa ribet`** + tombol **`Get Started →`** di tengah taburan bunga melati 5 kelopak & bokeh matahari hangat.

## 2. Core Design Tokens (Royal Midnight Navy & Champagne Gold)

| Token | Hex / Value | Pemakaian |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FFFFFF` / `#F6F8FC` | Latar kanvas utama cerah bersih |
| `--surface-card` | `#FFFFFF` | Kartu utama, modal, glass sheet |
| `--surface-tint` | `#EDF1F8` | Pill aktif, highlight lembut |
| `--border-hairline` | `#E3E8F2` | Garis pemisah tipis |
| `--brand-navy` | `#122344` | Tombol utama, wordmark `Nikah`, heading utama |
| `--brand-navy-hover` | `#0B172E` | Hover tombol utama |
| `--accent-gold` | `#C89F52` | Cincin emblem, wordmark italic `in`, aksen mewah |
| `--accent-gold-light` | `#EAD093` | Kilau halus, bokeh, border tipis tombol |
| `--ink-primary` | `#101B30` | Teks utama (kontras > 12:1) |
| `--ink-secondary` | `#526078` | Teks sekunder (kontras > 5.5:1) |
| `--semantic-ok` | `#0E8A7D` | Tabungan `On Track`, budget `Aman`, vendor `Deal` |
| `--semantic-warn` | `#D97706` | Budget `Mendekati Limit (≥80%)` |
| `--semantic-danger` | `#E11D48` | `Overbudget`, kas negatif, validasi error |

## 3. Typography (`next/font/google`)
- **Display & Brand Serif:** `Cormorant Garamond` (wordmark `Nikah` + italic `in`, judul seremonial & angka hero).
- **UI & Financial Sans:** `Plus Jakarta Sans` (label, tombol, navigasi, seluruh nominal IDR wajib `tabular-nums`).

## 4. Non-Negotiable UI Guardrails
- WCAG 2.1 AA (kontras teks ≥ 4.5:1, tap target mobile ≥ 44×44px, `:focus-visible`, `prefers-reduced-motion`).
- Mobile-first (`390px`) bebas horizontal overflow (`overflow-x: clip`) dan aset transparan murni (0 kotak latar putih berjenjang).
- Hindari layar penuh tombol/form kaku — gunakan *progressive disclosure* & interaksi bersih berkelas.
