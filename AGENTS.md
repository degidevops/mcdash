# MCDash — AI Agent Context

> Ini adalah file konteks universal untuk AI coding agent mana pun.
> Baca file ini + `CLAUDE.md` + `.agents/docs/chart-proposal.md` untuk konteks lengkap.

Lihat `CLAUDE.md` untuk arsitektur, milestone, dan keputusan teknis.

## Quick Start

```bash
cargo test --release          # 87 tests harus passing
cargo build --release --bin mcdash
cd web && npm test            # 16 tes unit frontend (kernel signal + registry aksi/undo-redo)
```

## Status: M3 — Professional Trading Chart (SELESAI) → M4 aktif (TV-0 SELESAI)
- Halaman `/chart` — full professional trading chart bergaya ATAS/DeepChart
- Phase 1: Candlestick + Volume + Zoom/Pan + Realtime (✅ Selesai)
- Phase 2: Crosshair + Multi-TF + Info Box + Y-Drag + Auto-Follow (✅ Selesai)
- Phase 3: TPO Overlay + Level Lines (✅ Selesai)
- Phase 4: Drawing Tools (Trendline, Fib, HLine, Rect) (✅ Selesai)
- Phase 5: Polish (mobile gestures, shortcuts, export PNG, ATAS watermark, extrema markers, 2D fallback) (✅ Selesai)
- Arsitektur: Hybrid WebGL2 + Canvas 2D
- Proposal lengkap: `.agents/docs/chart-proposal.md`
- **M4 — UI/UX ala TradingView** (proposal: `.agents/docs/ui-proposal.md`, fase TV-0..TV-8)
  - **TV-0 ✅ SELESAI (2026-12-02)**: kernel signal (`web/src/chart/kernel/signal.ts`) + `state/chart-state.ts` +
    registry aksi (`actions/`) — semua mutasi state lewat `dispatch()`, undo/redo `Ctrl+Z/Y`
    (drawing + viewport, gesture terkelompok), tes unit `web/test/` (16 pass). `app.ts` & `panzoom.ts`
    dimigrasi: PanZoom kini hanya mengirim `ViewIntent`, tidak memutasi `Viewport` langsung.
  - Berikutnya: **TV-1** reskin shell ala TradingView.
- Bahasa respons: **Bahasa Indonesia**
