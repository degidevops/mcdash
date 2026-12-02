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

## Status: M3 — Professional Trading Chart (SELESAI) → M4 aktif (TV-0, TV-1, TV-2, TV-3 SELESAI)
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
  - **TV-1 ✅ SELESAI (2026-12-02)**: reskin shell ala TradingView — token warna dark TV di `chart.html` (:root),
    top bar baru (logo, sumber, grup TF 1m-5m-15m-1h-4h-D, ƒx Indikator, undo/redo/fullscreen/ikon),
    **legend kiri-atas** (simbol·TF·sumber, OHLC/Chg/Vol saat crosshair, baris TPO + POC/VAH/VAL) menggantikan
    info box, drawing toolbar bergrup flyout (garis: trendline/hline/vline), hotkey baru (Alt+T/H/V/F,
    Alt+Shift+R, Ctrl+Alt+H, Ctrl+↑/↓/←/→, Alt+S, Alt+R) + dialog pemetaan lama→baru saat pertama kali;
    17 tes pass.
  - **TV-2 ✅ SELESAI (2026-12-02)**: navigasi & skala ala TradingView — `←/→` geser 1 bar (Ctrl=10 bar),
    `Shift+wheel` geser waktu, `Ctrl+wheel` zoom area fokus (waktu+harga di kursor, satu entri undo),
    mode skala harga log (`Alt+L`) / invert (`Alt+I`) / lock (`Alt+K`) di `Viewport` (transformasi di
    `yToScreen/screenToY`, `fitY` diabaikan saat locked), `Alt+G` go-to-date (dialog + aksi
    `view.goToIndex` yang bisa di-undo), dbl-click sumbu Y = auto-fit, badge harga terakhir di sumbu
    mengikuti arah candle (hijau/merah); 23 tes pass.
  - **TV-3 ✅ SELESAI (2026-12-02)**: context menu klik-kanan 4 target (`ctxmenu.ts`, semua item via `dispatch`):
    area chart (reset, hline/vline di kursor, zoom, snapshot, buka panel), objek gambar via `hitTest`
    (properti/clone/kunci/hapus — aksi baru `drawing.clone`), sumbu Y (auto-fit, log/invert/lock/reset price scale),
    sumbu X (go-to-date, `view.resetTimeScale`); aksi UI baru `ui.openPanel`/`ui.snapshot` (record:false); 26 tes pass.
  - Berikutnya: **TV-4** (sistem drawing lengkap: ray/ellipse/teks/measure, properties dialog, magnet, multi-select) — lihat tabel fase di `.agents/docs/ui-proposal.md` §7).
- Bahasa respons: **Bahasa Indonesia**
