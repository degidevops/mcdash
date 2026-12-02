# MCDash — Project Context for AI Agents

> **File ini berisi konteks lengkap project MCDash.**
> Untuk AI agent mana pun yang membaca file ini: ikuti instruksi di bawah.

---

## Instruksi Umum

- **Bahasa respons**: Selalu dalam Bahasa Indonesia
- **Build**: `cargo build --release --bin mcdash`
- **Test**: `cargo test --release` (87 tests harus passing semua) + `cd web && npm test` (16 tes unit frontend: kernel signal + registry aksi/undo-redo halaman /chart)
- **Push**: `git push origin main` (credential store sudah dikonfigurasi)
- **Environment**: Termux ARM64 (Android), Rust + TypeScript
- **Zero dependency**: Frontend murni TypeScript tanpa React/Vue/library external

---

## Identitas Project

- **Nama**: MCDash — TPO Dashboard & Professional Trading Chart
- **Stack**: Rust (backend: axum + tokio) + TypeScript (frontend: pure, zero-dep)
- **Repo**: https://github.com/degidevops/mcdash.git
- **Data Source**: Binance klines (futures/spot), TradingView, MT5

---

## Arsitektur

```
mcdash/
├── Cargo.toml              # Workspace: crates/core + crates/server
├── config.json             # Runtime config (simbol, timezone, profil TPO)
├── GEMINI.md               # Context untuk Antigravity/Gemini agent
├── CLAUDE.md               # Context untuk Claude agent (file ini)
├── .agents/docs/           # Proposal & dokumentasi arsitektur
│   └── chart-proposal.md   # Arsitektur chart profesional (BACA INI)
├── crates/
│   ├── core/               # Library: TPO engine, period, profile, bias
│   │   ├── src/
│   │   │   ├── lib.rs      # Re-exports (Bar, Bars, Series, TpoEngine, Snap, dll)
│   │   │   ├── engine.rs   # TpoEngine: rebuild, snapshot, dump
│   │   │   ├── period.rs   # Period: TPO letters, POC, VA computation
│   │   │   │               #   Mode: VaBound, PocRule, VaTieBreak, VaStop
│   │   │   ├── profile.rs  # Profile: multi-period management
│   │   │   ├── series.rs   # Bar { o, h, l, c, v } & Series (ATR)
│   │   │   ├── config.rs   # Config parsing & validation
│   │   │   ├── bias.rs     # Bias calculation (open vs VA)
│   │   │   ├── snapshot.rs # Snap, PerSnap, ProfSnap, Context (ts-rs → TS types)
│   │   │   ├── wire.rs     # WebSocket frame types (Meta, Msg, Frame)
│   │   │   ├── calendar.rs # Timezone, session boundaries
│   │   │   └── util.rs     # Helpers (mql_round, decimals_of)
│   │   └── tests/
│   │       ├── golden.rs   # 8 golden snapshot tests
│   │       └── ts_parity.rs
│   └── server/             # Binary: HTTP + WebSocket (axum + tokio)
│       └── src/
│           ├── main.rs     # CLI args, startup, --dump, --once
│           ├── app.rs      # Shared state (RwLock), frame builders
│           ├── http.rs     # Routes: /, /api/snapshot, /api/config, /ws
│           ├── runner.rs   # Config → engine → feeds → snapshot loop
│           │               #   KEY: self.bars: HashMap<i64, BTreeMap<i64, Bar>>
│           │               #   Ini adalah sumber data OHLCV untuk chart baru
│           ├── notifier.rs # Telegram notifier
│           └── feed/
│               ├── mod.rs      # FeedEvent enum
│               ├── binance.rs  # Binance REST klines + WebSocket live
│               ├── tradingview.rs
│               └── mt5.rs
├── web/                    # Frontend TypeScript (zero-dependency)
│   ├── index.html          # Dashboard HTML (inline CSS, dark theme)
│   ├── package.json        # Build: tsc atau tsrs
│   ├── src/
│   │   ├── client.ts       # Dashboard: WS connect, render, morph
│   │   ├── history.ts      # Historical analysis per profil
│   │   ├── morph.ts        # DOM diffing (innerHTML replacement)
│   │   ├── types.ts        # Type helpers, ORDER, NAME, KEYS
│   │   ├── gen/            # Auto-generated dari Rust (ts-rs): Frame.ts, Snap.ts, dll
│   │   └── chart/          # Halaman /chart (TV-0 selesai 2026-12-02):
│   │       ├── app.ts          # ChartApp — SEMUA mutasi state via dispatch()
│   │       ├── kernel/signal.ts    # signal/computed/effect/batch (tanpa DOM)
│   │       ├── state/          # chart-state.ts (semua sinyal) + settings-schema.ts (validasi, node-safe)
│   │       ├── actions/        # registry.ts (dispatch+History undo/redo) + view/drawing/chart actions
│   │       └── ...             # viewport, panzoom (kirim ViewIntent), drawing, tpo, renderer, client
│   └── dist/               # Compiled JS output (build script membersihkan dist dulu; nama file WAJIB lowercase — server hanya melayani [a-z0-9_/-]+.js)
└── tests/                  # JSON fixtures untuk golden tests
```

---

## Status Milestone

### ✅ SELESAI: M1 — TPO Calculation Alignment
- POC/VAH/VAL calculation aligned dengan ATAS & Sierra Chart
- Mode: `PocRule::Atas`, `VaBound::Center`, `VaTieBreak::Cbot`, `VaStop::Floor`
- 74 tests passing

### ✅ SELESAI: M2 — Git + GitHub Push
- Branch `main`, pushed ke origin
- Credential store configured

### ✅ SELESAI: M3 — Professional Trading Chart
**Goal**: Halaman `/chart` — full professional trading chart bergaya ATAS/DeepChart

**BACA PROPOSAL LENGKAP**: `.agents/docs/chart-proposal.md`

**Ringkasan arsitektur**:
- Hybrid WebGL2 + Canvas 2D, 3-layer rendering
- Candlestick + Volume + TPO overlay + Drawing tools
- Pure TypeScript, zero dependency
- Backend: expose Runner.bars via `/api/chart-bars` + `/ws/chart`

**Fase implementasi**:
1. **Phase 1**: Candlestick + Volume + Zoom/Pan + Realtime (✅ Selesai)
2. **Phase 2**: Crosshair + Multi-TF + Info Box + Y-Drag + Auto-Follow (✅ Selesai)
3. **Phase 3**: TPO Overlay + Level Lines (✅ Selesai)
4. **Phase 4**: Drawing Tools (Trendline, Fib, HLine, Rect) (✅ Selesai)
5. **Phase 5**: Polish (mobile, shortcuts, export) (✅ Selesai)

**Fitur sumber data chart (multi-source)**: dropdown di header `/chart` untuk ganti sumber
on-demand tanpa mengubah sumber utama config — `main` (config), `binance` (feed publik
Binance, simbol USD→USDT dipetakan otomatis), `tradingview` (feed WS anonim, simbol dari
`general.tv_symbol`, fallback `general.symbol`). Backend: `Shared.chart_bars_ext` per
`(kind, tf)` + `Runner.sync_chart_feeds()` (spawn on-demand, cooldown 10s, GC 15 menit),
endpoint `GET /api/chart-bars?source=…` + `GET /api/chart-info`, frame WS
`{"k":"chart","src",...,"tf","full","bars"}`. Frontend: merge live per-sumber, pilihan
diingat localStorage, TPO overlay hanya untuk sumber utama.

**Keputusan teknis yang sudah diambil**:
- Layout: Price Y-axis (vertikal), Time X-axis (horizontal) — standar candlestick
- TPO: overlay semi-transparan di atas candlestick
- Multi-period: side-by-side (gaya ATAS "Multiples")
- Color: ATAS dark theme (#131722 background, teal bull, red bear)
- Halaman: terpisah `/chart`, navigasi 2 arah ↔ Dashboard
- Data: Binance klines dari Runner.bars (sudah ada, tinggal expose via API)

**File baru yang perlu dibuat (Phase 1)**:
```
web/chart.html                     # HTML halaman chart
web/src/chart/index.ts             # Entry point
web/src/chart/ChartApp.ts          # Orchestrator
web/src/chart/state/BarBuffer.ts   # OHLCV data store
web/src/chart/viewport/Viewport.ts # Transform matrix
web/src/chart/gl/GLContext.ts      # WebGL2 setup
web/src/chart/gl/CandleRenderer.ts # Instanced candlesticks
web/src/chart/gl/VolumeRenderer.ts # Volume histogram
web/src/chart/gl/GridRenderer.ts   # Grid lines
web/src/chart/overlay/AxisRenderer.ts     # Canvas 2D axes
web/src/chart/interaction/PanZoom.ts      # Mouse/touch handlers
web/src/chart/net/ChartClient.ts          # WS + REST client
```

**Backend changes (Rust)**:
```
crates/server/src/http.rs   # Tambah routes: /chart, /api/chart-bars, /ws/chart
crates/server/src/app.rs    # Expose bars ke Shared state
```

---

## Status Berikutnya: M4 — UI/UX Chart ala TradingView
**Acuan UI berubah**: UI & fitur `/chart` mengikuti **TradingView** (bukan DeepCharts lagi).
Engine tetap custom WebGL2 + Canvas 2D, zero-dependency.
**BACA PROPOSAL**: `.agents/docs/ui-proposal.md` (versi TradingView, disetujui 2026-12-01) — fase TV-0..TV-8; prasyarat TV-0 (kernel aksi + undo/redo).
Draf DeepCharts lama hanya di riwayat git (commit `5a90e52`).

### ✅ SELESAI (fase TV-0, 2026-12-02) — Kernel aksi + undo/redo
- `web/src/chart/kernel/signal.ts`: `signal/computed/effect/batch`, tanpa DOM.
- `web/src/chart/state/chart-state.ts` + `settings-schema.ts`: semua sinyal state chart (symbol, tf, source, viewport, tool, seleksi, settings, flag TPO) + skema validasi settings (node-safe, tanpa localStorage).
- `web/src/chart/actions/`: `registry.ts` (`dispatch(id, args, {record, group})` sebagai SATU-SATUNYA jalur mutasi state + `History` undo/redo limit 100 dengan pengelompokan gesture), `view.ts`, `drawing.ts`, `chart.ts` (validasi via `sanitizeSetting` & daftar TF/count).
- `app.ts` & `panzoom.ts` dimigrasi: PanZoom tidak memutasi `Viewport` lagi, hanya mengirim `ViewIntent` → `onViewIntent` menerjemahkannya ke `dispatch`; wheel/gesture digabung per grup (wheel: debounce 250ms; drag: `beginGroup('drag')`).
- Undo/redo: `Ctrl+Z`, `Ctrl+Shift+Z`/`Ctrl+Y` — berlaku untuk drawing (add/hapus/drag) dan viewport (pan/zoom/reset-to-live).
- Tes: `cd web && npm test` → 16 tes pass (`web/test/kernel.test.mjs`, `web/test/actions.test.mjs`, memakai `ActionApi` palsu dengan `Viewport`/`DrawingStore` asli).
- Catatan operasional: nama file baru di `web/src/chart/**` WAJIB lowercase (server hanya menyajikan `[a-z0-9_/-]+\.js`); `npm run build` kini membersihkan `dist/` sebelum compile.

### ✅ SELESAI (fase TV-1, 2026-12-02) — Reskin shell ala TradingView
- `chart.html`: token warna TV Dark di `:root` (--bg #131722, --panel #1e222d, --hover #2a2e39, --bd #2a2e39, --grid #363a45, --tx #d1d4dc, --mu #787b86, --accent #2962ff, --bull #26a69a, --bear #ef5350); top bar baru (kiri: logo+status, `#srcSel.tb-sel`, `#tfGroup` tombol data-tf; tengah: `#btnInd` "ƒx Indikator", `#cntBtn`; kanan: `#btnUndo`/`#btnRedo`/`#btnFull` + ikon settings/export/shortcut + link Dashboard); `.info` diganti `.legend#legend` (lgSym, lgOhlc, baris TPO `#lgTpoRow` + `#lgTpoName` + tombol data-lg tpo-vis/tpo-set/tpo-off, lgLevels POC/VAH/VAL); `.draw-toolbar` kini bergrup flyout (lines: trendline/hline/vline via `.dt-caret`/`.dt-fly`); modal shortcut diupdate + `#hkMap` pemetaan lama→baru (muncul sekali, flag localStorage `mcdash.tv1.hkmap.v1`).
- `app.ts`: `updateLegend()` (dipanggil tiap frame di `render()` + saat crosshair bergerak) — simbol·TF·sumber, OHLC/Chg/Vol dari bar di crosshair (atau bar terakhir), level dari `tpo.levels()` (method baru, periode developing); `bindTfGroup()/updateTfGroupUI()`; `bindTopActions()` (undo/redo via `history`, fullscreen); `updateUndoRedoBtns()` via `history.setOnChange`; `bindLegend()` (👁 toggle TPO via `chart.setTpoProfile` record:false, ⚙ buka panel indikator, ✕ matikan); flyout drawing toolbar di `bindDrawingUI`; keyboard: Ctrl+Alt+H = `drawing.toggleHiddenAll` (state baru + aksi + tes; drawingRenderer diskip saat hidden), Ctrl+↑/↓ zoom, Ctrl+←/→ pan cepat, Alt+T/H/V/F, Alt+Shift+R, Alt+S snapshot, Alt+R reset; hotkey tool single-letter lama (T/H/L/F/R) dilepas.
- `panzoom.ts` & aksi lama tidak berubah besar; `crosshair.drawInfo()` tidak terpakai lagi (legend DOM mengambil alih).
- Tes: `cd web && npm test` → **17 pass**; `npx tsc -p . --noEmit` clean; import graph dist 70 file, missing 0.
### ✅ SELESAI (fase TV-3, 2026-12-02) — Context menu klik-kanan ala TradingView
- `ctxmenu.ts` (baru): class `ContextMenu` murni DOM — `show(clientX, clientY, CtxItem[])`, tutup saat klik di luar/Esc/resize, posisi di-clamp agar tidak keluar layar; CSS `.ctx-menu`/`.ctx-item` di `chart.html`.
- `app.ts`: `bindContextMenus()` pada `#chartMain` (area chart vs objek via `drawingStore.hitTest`), `#yAxis`, `#xAxis`; `showAreaMenu` (Reset chart, garis horizontal/vertikal di kursor via `drawing.add` + `createDrawing`, zoom in/out, Snapshot PNG, Pengaturan/Indikator/Shortcuts), `showObjectMenu` (Properti…, Clone, Kunci checked, Hapus), `showYAxisMenu` (Auto fit, Log/Invert/Lock checked dari state, Reset price scale), `showXAxisMenu` (Ke tanggal…, Reset time scale); semua item memanggil `dispatch(...)`; `openPanel(panel, id?)` (aksi `ui.openPanel`) membuka panel settings/indikator/shortcut/goto/object; `buildApi()` tambah `openPanel` & `snapshot` (→ `exportPNG()`).
- Aksi baru: `drawing.clone {id}` (offset +3 bar, terekam, undo menghapus clone), `view.resetTimeScale` (~120 bar di ujung, terekam), `ui.openPanel`/`ui.snapshot` di `actions/ui.ts` baru (record:false); `ActionApi` tambah `openPanel`/`snapshot`; `registerAllActions` kini juga `registerUiActions`.
- Tes: `cd web && npm test` → **26 pass**; tsc clean; import graph dist 74 file, missing 0.
### ✅ SELESAI (fase TV-4, 2026-12-02) — Sistem drawing lengkap ala TradingView
- `drawing.ts`: `DrawingType` tambah `ray | crossline | ellipse | text | measure`; `Drawing.text?`; `pointsNeeded(type)`; `fmtDur(sec)`; `DrawingStore.selectedIds[]` + `setSelectedIds/toggleSelected/isSelected` (multi-select, `setSelected` jadi bridge); `presets` + `defaultFor(type)` + `loadPresets/savePresets` (localStorage `mcdash.drawing.presets.v1`); `hitTest` direfactor menjadi `pointHandleHit` + `bodyHit` (mendukung semua tipe baru & semua selectedIds); renderer tambah `drawCrossline/drawEllipse/drawText/drawMeasure` (label Δharga/Δ%/Δbar/Δwaktu) + `ray` via trendline `extend:'right'`; preview creation untuk semua tool.
- `actions/drawing.ts`: aksi baru `drawing.select {id, additive?}`, `drawing.removeMany {ids}`, `drawing.nudge {dTime,dPrice}` (semua terpilih, terekam), `drawing.copy`/`drawing.paste` (clipboard di `state.clipboard`, paste terekam + offset), `drawing.setMagnet {mode}` (record:false, persist `mcdash.drawing.magnet`), `drawing.setToolStyle {type,patch}` (preset, record:false), `drawing.lockSelected {locked}` (terekam). `chart-state.ts` tambah sinyal `magnetMode` & `clipboard`.
- `app.ts`: `Alt+Y/C/E/X/M` tool baru; `Ctrl+C/V` salin/tempel; panah = `drawing.nudge` saat ada seleksi (Shift=10x) selain pan viewport; `Ctrl+klik` multi-select, `Ctrl+drag body` = `drawing.clone` lalu drag hasilnya (`startDrag` diekstrak); magnet saat drag titik/body (`snapPrice`: weak=kelipatan tickSize, strong=OHLC bar terdekat; Ctrl sementara = strong) di mouse & touch; `Shift+drag` = `constrainPoint` (45°/horizontal untuk garis); tool 1-titik (hline/vline/crossline/text) langsung selesai saat klik; style default per tool via `defaultFor`; dbl-click objek = `ui.openPanel {panel:'object'}`; dropdown `#magnetSel`; panel objek tambah koordinat editable (`syncObjCoords`), input teks, tombol "Jadikan Default Tool"; `init` load presets + restore magnet.
- `chart.html`: toolbar — flyout garis tambah ray & crossline, grup shapes baru (rectangle/ellipse), tombol text & measure, dropdown magnet; panel objek tambah blok teks/koordinat/default; tabel shortcut TV-4; CSS `.dt-magnet/.obj-coords/.obj-coord/.cfg-input`.
- Tes: `cd web && npm test` → **38 pass** (tambah: pointsNeeded, createDrawing tipe baru, multi-select additive, nudge, removeMany, copy/paste, setMagnet/setToolStyle, lockSelected, hitTest 5 tipe baru, fmtDur); tsc clean; import graph dist 74 file, missing 0.
### ✅ SELESAI (fase TV-5, 2026-12-03) — Chart style ala TradingView
- 7 gaya di `CandleRenderer` (semua tetap 1 `drawArrays` TRIANGLES): `candle`, `hollow` (body naik = outline 4 quad), `bars` (vert l..h + tick open/close), `line` & `area` (segmen miring via `segQuad`, area fill ke yMin alpha 0.25), `ha` (rantai Heikin Ashi dihitung dari bar 0 saat rebuild), `baseline` (base = close bar pertama buffer, area 2 warna bull/bear relatif base).
- Pengaturan baru di skema settings: `chartStyle` (validasi `CHART_STYLES`) + `lineColor`; dropdown `#chartStyleSel` di top bar setelah grup TF + `#cfgStyleSel` & swatch `swLineColor` di panel pengaturan chart; perubahan via `dispatch('chart.setSetting', …, {record:false})`.
- Fallback Canvas 2D tetap menggambar candle (dicatat sebagai batasan).
- Tes: `web/test/chart-style.test.mjs` — sanitize chartStyle valid/invalid + `vertexCount` per gaya (line = (n-1)*6, area = (n-1)*12, candle = n*18, viewport kosong = 0). Total `npm test` = **38 pass**; tsc clean; import graph dist 74 file, missing 0.
- Berikutnya: **TV-6** — indikator bawaan (MA/EMA/VWAP/Bollinger/ATR/Volume Profile periode) via panel ƒx, lihat ui-proposal.md §7.
### ✅ SELESAI (fase TV-2, 2026-12-02) — Navigasi & skala harga ala TradingView
- `viewport.ts`: mode skala baru `logY` / `invertY` / `yLocked` + `setPriceMode()`; transformasi log & invert
  hanya di `yToScreen`/`screenToY` (dan `pan`/`zoomY`/`zoomYCenter` bekerja di domain transformasi agar
  anchor tidak melompat); `fitY(lo,hi,pad,force)` diabaikan saat `yLocked`; `scrollToIndex(idx,margin)`
  untuk go-to-date.
- `actions/view.ts`: aksi baru `view.panBars` (per-bar, terekam), `view.zoomYAt` (harga di kursor),
  `view.goToIndex` (terekam), `view.setPriceMode` (log/invert/lock, record:false + mirror ke sinyal
  `state.priceLog/priceInvert/priceLocked`), `view.resetPriceScale` (buka kunci + auto-fit).
- `panzoom.ts`: wheel pada chart — `Shift+wheel` = pan horizontal ~3 bar, `Ctrl/Cmd+wheel` = intent baru
  `zoomBoth` (waktu+harga di kursor), wheel biasa = zoom waktu (unchanged). Drag sumbu Y tetap zoom harga.
- `app.ts`: `←/→` = `view.panBars` ±1 bar, `Ctrl+←/→` = ±10 bar; `Alt+L/I/K` mode skala, `Alt+G` buka
  dialog go-to-date (`#gotoModal` + `datetime-local`, lompat via binary search ke `bars.t`, terekam);
  `onViewIntent` handle `zoomBoth` (dua dispatch dalam satu grup riwayat).
- `axis.ts`: badge harga terakhir di sumbu Y kini berwarna sesuai arah candle terakhir (bull/bear).
- `chart.html`: modal `#gotoModal` + baris shortcut baru di tabel.
- Tes: `cd web && npm test` → **23 pass** (tambah: panBars/goToIndex undo, setPriceMode record:false,
  resetPriceScale, round-trip log/invert `yToScreen↔screenToY`, yLocked abaikan fitY).
- Ditunda (catat di ui-proposal.md): percent scale, session break non-TPO; context menu sumbu = TV-3.
- Berikutnya: **TV-3** — context menu klik-kanan 4 target (area chart / objek / sumbu harga / sumbu waktu), lihat ui-proposal.md §3.5 & §7.

## Data Kunci

| Key | Value |
|-----|-------|
| Simbol | XAUUSDT (Binance Futures perpetual) |
| Tick size | 0.01 |
| TPO letters | 10m (sessional), 15m (daily/weekly) |
| Sessions | 6-hour blocks mulai 18:00 ET |
| Timezone | America/New_York |
| VA% | 70% |
| Point | 0.01 (auto dari Binance exchangeInfo) |

---

## Penting: Cara Kerja Data

Data OHLCV sudah di-fetch oleh `Runner` di `crates/server/src/runner.rs`:

```rust
struct Runner {
    bars: HashMap<i64, Bars>,  // key = timeframe (menit), value = BTreeMap<timestamp, Bar>
    // ... fields lain
}
```

`Bar` didefinisikan di `crates/core/src/series.rs`:
```rust
pub struct Bar { pub o: f64, pub h: f64, pub l: f64, pub c: f64, pub v: f64 }
pub type Bars = BTreeMap<i64, Bar>;  // key = epoch UTC detik
```

Feed Binance (`crates/server/src/feed/binance.rs`) mendukung timeframe:
1m, 3m, 5m, 15m, 30m, 1h, 2h, 4h, 6h, 8h, 12h, 1d

Untuk chart: tinggal expose `Runner.bars` via API baru, TIDAK perlu fetch tambahan.
