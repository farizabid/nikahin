# Engineering & Git Conventions — Wedding Planner

## 1. Git Branching Strategy
- **`main`**: selalu dalam kondisi build & test hijau (deployable).
- **Feature / Story branch:** `feat/wed-<id>-<slug-singkat>` (contoh: `feat/wed-1-guest-rsvp`)
- **Bugfix branch:** `fix/wed-<id>-<slug-singkat>` (contoh: `fix/wed-12-budget-rounding`)
- **Docs / Chore branch:** `chore/<topik>` atau `docs/<topik>`

## 2. Commit Message (Conventional Commits)
Format: `<type>(<scope>): <ringkasan singkat> [WED-<id>]`

Tipe yang dipakai:
- `feat`: fitur baru atau perubahan perilaku produk
- `fix`: perbaikan bug
- `test`: penambahan atau perbaikan test
- `refactor`: perubahan struktur kode tanpa mengubah perilaku
- `docs`: perubahan dokumentasi (`docs/`, `README.md`)
- `chore`: setup repo, CI, dependency, tooling

## 3. Struktur Living Docs (`docs/`)
Semua subagent wajib membaca file relevan di `docs/` sebelum bekerja agar konteks tetap sinkron lintas sesi:

```text
docs/
├── SDLC.md            # Kontrak SDLC, DoR/DoD, ID Notion, & aturan desain
├── CONVENTIONS.md     # Konvensi git, commit, dan struktur dokumen
├── ARCHITECTURE.md    # Tech stack, modul, skema data, & indeks ADR
├── DESIGN_SYSTEM.md   # Arah desain unslop, tokens, & link Penpot/Excalidraw
├── prd/               # Lean PRD & User Stories (disusun oleh pm)
└── adr/               # Architecture Decision Records (disusun oleh lead)
```

## 4. Handoff & Pull Request Checklist
Sebelum meminta `lead` review atau merge ke `main`:
- [ ] Perubahan hanya menyentuh scope tiket `WED-<id>` (tidak ada scope creep).
- [ ] Test & build lulus dengan bukti output terbaru.
- [ ] Tidak ada file `.env`, token, API key, atau kredensial nyata yang ter-commit.
- [ ] `docs/ARCHITECTURE.md` / `docs/DESIGN_SYSTEM.md` diperbarui jika ada perubahan arsitektur atau design token.
