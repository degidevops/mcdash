# Riset 1:1 — UI & Fitur TradingView Supercharts sebagai patokan MCDash

> Ditulis 2026-12-03. Tujuan (per user): porting fitur TradingView secara 1:1 ke halaman `/chart` mcdash,
> baru setelah itu dilakukan penyesuaian sesuai keinginan user.
> Bahasa: Indonesia. Semua kutipan/struktur di bawah bersumber dari dokumentasi resmi TradingView.

## 0. Sumber riset (diakses 2026-12-03)

- Drawing tools lengkap: https://www.tradingview.com/support/solutions/43000703396-drawing-tools-available-on-tradingview/
- Chart types (20+): https://www.tradingview.com/support/solutions/43000703407-chart-types-available-on-tradingview/
- Chart settings / Supercharts: https://www.tradingview.com/support/solutions/43000748166-how-to-configure-your-supercharts/
- Hotkeys resmi (charting library): https://www.tradingview.com/charting-library-docs/latest/configuration/Shortcuts.md
- Object tree: https://www.tradingview.com/charting-library-docs/latest/ui_elements/object-tree.md +
  https://www.tradingview.com/support/solutions/43000484389-how-to-restore-hidden-drawings-indicators-charts/
- Hapus semua drawings: https://www.tradingview.com/support/solutions/43000473337-how-can-i-remove-all-drawings-indicators-from-the-chart/

## 1. Top toolbar (urutan kiri → kanan, ala TV)

1. Logo; 2. **Symbol button** — menampilkan simbol aktif, klik/ketik nama = Quick Search (`Ctrl+K`); 3. **Interval**: tombol 1m 5m 15m 30m 1h 2h 4h D W M + dropdown interval custom (ketik angka/`,`); 4. **Chart type** dropdown (ikon sesuai jenis); 5. **ƒx Indicators** (`/`); 6. compare/add symbol; …
   Kanan: **Undo ↶ / Redo ↷**, **Object tree ☰** (daftar pane→series/indikator/drawings), **Settings ⚙** (dialog ber-tab), **Snapshot 📷** (`Alt+S`, salin URL ke clipboard), **Fullscreen**, **? help** (dialog shortcut), link kembali ke dashboard.

## 2. Left drawing toolbar — grup & daftar lengkap (support 43000703396)

- **Cursors**: Cross, Dot, Arrow, Demonstration, Magic, Eraser (eraser + Ctrl = partial erase)
- **Trend tools**: Trendline, Ray, Info line, Extended line, Trend angle, Horizontal line, Horizontal ray, Vertical line, Crossline
- **Channels**: Parallel channel, Regression trend, Flat top/bottom, Disjoint channel
- **Pitchfork**: Classic, Inside, Schiff, Modified Schiff
- **Fibonacci**: Fib retracement, Trend-based fib extension, Fib channel, Fib time zone, Fib speed resistance fan, Trend-based fib time, Fib circles, Fib spiral, Fib speed resistance arcs, Fib wedge, Pitchfan
- **Gann**: Gann box, Gann square fixed (Shift = increment tetap), Gann square, Gann fan
- **Patterns**: XABCD, Cypher, Head & shoulders, ABCD, Triangle, Three drives, Elliott waves
- **Cycles**: Cyclic lines, Time cycles, Sine line
- **Forecasting & measurement**: Long position, Short position, Position forecast, Bars pattern, Ghost feed, Sector, Anchored VWAP, Fixed range volume profile, Anchored volume profile, Price range, Date range, Date & price range
- **Geometric shapes**: Rectangle, Rotated rectangle, Path, Circle, Ellipse, Polyline, Triangle, Arc, Curve, Double curve; **Brush**, **Highlighter**, **Arrow**, **Arrow marker**, **Arrow marks**
- **Annotations**: Text, Note, Price note, Pin, Table, Callout, Comment, Price label, Signpost
- **Content**: Image, X posts/ideas, Icons (emoji/sticker)
- **Utilities (menu ⋯ di bawah toolbar)**: Measure (`Shift`+klik), Zoom in/out, **Magnet** (off / weak / strong / snap to indicators; sementara: tahan `Ctrl` saat geser titik), **Keep drawing** (stay in drawing mode), **Lock all drawings**, **Hide** (drawings / indicators / positions & orders / all — `Ctrl+Alt+H`), **Sync drawings**, **Remove** (drawings / indicators / both)

## 3. Properties dialog per objek (WAJIB 1:1)

Akses: klik kanan objek → **Settings**, atau dbl-click objek, atau ikon ⚙ di floating toolbar objek.
Tab (urutan ala TV):
1. **Inputs** — koordinat tiap titik editable (Time & Price per point, bisa juga format relatif), PLUS input spesifik per jenis objek: Fib retracement = daftar level (nilai + label + visible + warna) bisa tambah/hapus; Text/Callout/Note = konten teks + ukuran font; Channel/pitchfork = jumlah garis & offset; Gann = skala/increment; Position tools = entry/SL/TP & qty; Volume profile = range & step; dst.
2. **Style** — warna garis, ketebalan (1–4), style (solid/dashed/dotted), fill & opacity (bentuk), extend left/right (line/ray/channel), label on/off + warna teks, font.
3. **Visibility** — checkbox Visible, checkbox Locked (terkunci dari drag).

Floating toolbar saat objek terpilih (muncul di dekat objek): warna, ketebalan, style garis, extend, **invert** (khusus fib/channel), label, lock, hide (👁), settings ⚙, delete 🗑.

Context menu klik kanan objek: Settings, Clone (`Ctrl+drag`), Lock/unlock, Hide, Delete, (fib: Invert, extend both), Send to back/front (z-order).

## 4. Object tree (tombol ☰ di top bar kanan)

Panel kanan: tree per **pane** → series utama, indikator, drawings. Tiap baris: ikon tipe + nama (auto: "Trend Line 1", "Fib Retracement 2"…), 👁 visible, ⚙ settings, 🔒 lock, 🗑 hapus; drag untuk urutan (z-order). Footer: Hide all / Show all / Remove all + filter pencarian. (mcdash sudah punya versi dasar — perlu: nama auto per tipe, z-order, search.)

## 5. Settings dialog (⚙) — tab resmi (support 43000748166)

- **Symbol**: tampilan spesifik per chart type (warna, opacity, lebar); Data modification (session, back-adjust, dividend); precision (format harga); timezone (Exchange/custom).
- **Status line**: apa yang tampil di samping simbol — logo, title, nilai OHLC/last, chg, %, volume, indikator...
- **Scales & lines**: Price scale (mata uang/unit, **mode: Regular/Percent/Indexed to 100/Logarithmic**, lock price-to-bar ratio, posisi kiri/kanan, **invert**); Price labels & lines (overlap, tombol alert, countdown ke close bar, format nilai, warna high/low/last); Time scale (tampilkan weekday, format tanggal/jam, pin kiri saat ganti interval).
- **Canvas**: background (solid/gradient + warna), grid (vertikal/horizontal/keduanya/none + warna/opacity), pane separator, crosshair (warna, opacity, ketebalan, style), watermark (warna, opacity); Scales (ukuran teks, warna teks & garis); Buttons (visibilitas tombol navigasi bawah & tombol pane); Margins (jarak atas/bawah/kanan).
- **Trading / Alerts / Events**: relevan bila ada broker — untuk mcdash: Alerts bisa diabaikan dulu.
- **Template**: simpan/muat template pengaturan chart.
- Akses cepat: dbl-click pada price line/bars = buka settings; gear di price scale → "More settings…".

## 6. Chart types resmi (20+) — target 1:1

- Time-based klasik: **Line, Line with markers, Step line, Area, HLC area, Baseline, Bar (OHLC), High-low, Range bar, Candlestick, Hollow candlestick, Volume candlestick, Heikin Ashi**
- Price-based: **Renko, Line break, Kagi, Point & figure, Range**
- Indicator-based: Volume footprint, Session volume profile (SVP), **TPO** (sudah ada di mcdash sebagai overlay)
- Column
- Catatan hollow candlestick ala TV: candle naik = body KOSONG (outline warna), turun = solid. (Bug "berantakan" diperbaiki: outline body di-clamp agar tidak tumpang tindih saat body tipis/doji.)

## 7. Hotkeys resmi (Shortcuts.md) — target 1:1

Chart: `Ctrl+K` quick search · `/` indikator · `.` load layout · `Ctrl+S` save layout · `Ctrl+Z/Y` undo/redo · ketik nama simbol = ganti simbol · digit atau `,` = ganti interval · `←/→` geser 1 bar · `Shift+wheel` pan · `Ctrl+↑/↓` zoom · `Ctrl+←/→` geser cepat · dbl-click pane = maximize, `Ctrl`+dbl-click = collapse · `Alt+G` go to date · `Alt+S` snapshot (URL ke clipboard) · `Alt+R` reset chart · `Alt+I` invert · `Alt+L` log · **`Alt+P` percent scale** (baru) · `Ctrl+wheel` zoom area fokus.
Drawings: eraser+`Ctrl` partial erase · `Shift`+klik = measure · `Ctrl+C/V` salin/tempel · `Ctrl`+geser titik = magnet sementara · `Ctrl+Alt+H` hide all drawings · `Ctrl+drag` clone · `Ctrl+klik` multi-select · `Shift+drag` constrain (45°/horizontal) · panah = geser objek · `Alt+T` trendline · `Alt+H` hline · `Alt+V` vline · `Alt+C` crossline · `Alt+F` fib retracement · `Alt+Shift+R` rectangle · rectangle+`Shift` = square · ellipse+`Shift` = circle · trendline/channel+`Shift` = 45°/horizontal.

## 8. Perilaku lain

- Klik kanan price scale: Auto, Log, Percent, Indexed to 100, Invert, Lock, "Scale price chart only", Reset price scale, grid lines…
- Klik kanan time scale: Go to date, format, sembunyikan.
- Bottom navigation buttons (bawah chart): zoom in/out, ←/→ scroll, go-to last bar, reset.
- Watermark besar: simbol + interval di tengah chart (warna/opacity bisa di-set).
- Crosshair modes: cross/dot/arrow; label harga di scale mengikuti crosshair; countdown ke bar close di time scale.

## 9. Gap analysis mcdash vs TV (per 2026-12-03)

| Area | Status mcdash | Gap |
|---|---|---|
| Top bar | ada (symbol btn, TF, chart style, ƒx, undo/redo, ☰, ⚙, 📷, ⛶, ?) | interval dropdown custom (ketik `,`), compare, save/load layout (Ctrl+S/.) |
| Drawing tools | 9 tipe (trendline, ray, hline, vline, crossline, fib, rectangle, ellipse, text, measure) | masih kurang ~40 tipe TV (lihat §2); properties per objek belum 1:1 (Inputs per tool: fib levels editable, teks, dst) |
| Properties objek | panel objek + koordinat + teks + preset | perlu jadi dialog ber-tab Inputs/Style/Visibility ala TV + floating toolbar lengkap (invert, extend L/R, label, z-order) |
| Chart types | 7 (candle, hollow, bars, line, area, HA, baseline) | kurang: line w/ markers, step line, HLC area, high-low, range bar, volume candles, renko, line break, kagi, P&F, range, column; **hollow berantakan saat body tipis → fix** |
| Settings dialog | tab ala TV sebagian (Simbol/Tampilan/Skala/Data/Indikator/Objek) | kurang: Status line, Canvas (background/grid/crosshair/watermark/margins), price scale mode Percent + Indexed 100 + side kiri/kanan, Template |
| Hotkeys | sebagian besar sudah | tambah: `/` indikator, `,` interval, Alt+P percent, ketik simbol, Shift+click measure, rectangle+Shift=square, ellipse+Shift=circle, eraser |
| Object tree | sudah (TV-6a) | tambah nama auto per tipe, z-order drag, search |
| Lain | watermark kecil | watermark besar ala TV; bottom nav buttons; crosshair dot/arrow; pane model (TV-8) |

## 10. Roadmap implementasi (urutan prioritas sesuai keluhan user)

- **P1 — Chart types 1:1 + fix hollow**: fix outline hollow (clamp ketebalan, doji → solid); tambah line w/ markers, step line, HLC area, high-low, range bar, volume candles. (Renko/Kagi/P&F/line-break/range/column bisa P2 karena butuh agregasi ulang dari bar mentah — diputuskan saat itu.)
- **P2 — Drawing tools lengkap bertahap**: kelompok Trend (arrow, info line, extended line, trend angle, h-ray), Channels (parallel, regression, flat top/bottom), Pitchfork (classic + varian), Fib (extension, channel, time zone, fan, arcs, circles, wedge), Gann (box, square, fan), Patterns (ABCD, XABCD, triangle, H&S, three drives, Elliott), Cycles (cyclic, time cycles, sine), Forecasting (long/short position, bars pattern, anchored VWAP, volume profiles), Shapes (rotated rect, path, circle, polyline, triangle, arc, curve, brush/highlighter, arrows), Annotations (note, callout, comment, price label, pin, table, signpost, price note). Tiap tipe: renderer + hitTest + pointsNeeded + **inputs spesifik**.
- **P3 — Properties dialog per objek 1:1**: dialog ber-tab Inputs (koordinat per titik + input spesifik per tipe: fib levels editor, text content, fill, extend, invert)/Style/Visibility; floating toolbar objek lengkap; context menu objek lengkap (invert, z-order, partial erase via eraser).
- **P4 — Settings dialog lengkap**: tambah tab Status line, Canvas (background solid/gradient, grid v/h/なき + warna, crosshair, watermark, margins), price scale Percent + Indexed 100 + side L/R, Template (save/load via localStorage), dbl-click chart = settings.
- **P5 — Hotkeys 1:1 resmi** (tabel §7) + quick search sudah ada; tambah `/`, `,`, Alt+P, ketik simbol, Shift+klik measure, square/circle via Shift.
- **P6 — Sentuhan akhir**: watermark besar, bottom nav buttons, crosshair modes dot/arrow, object tree (nama auto, z-order, search), pane model (TV-8).

Setiap fase: semua mutasi lewat `dispatch()` (undo/redo otomatis), tes unit di `web/test/`, `npm test` & `tsc` harus hijau, commit + push, lapor ke user.
