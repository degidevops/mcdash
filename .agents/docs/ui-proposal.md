# MCDash Pro Chart — Spesifikasi UI (acuan: TradingView)

> Dokumen rancangan untuk perombakan UI `/chart` dengan **TradingView sebagai acuan UI dan fitur**.
> Engine chart **tetap milik sendiri** (WebGL2 + Canvas 2D, TypeScript tanpa dependency) — yang
> diadopsi adalah tata letak, perilaku interaksi, hotkey, dan pola fitur TradingView.
>
> Status: **draf disetujui untuk dasar implementasi** (keputusan pengguna, 2026-12-01).
> **TV-0 ✅ SELESAI (2026-12-02)** — kernel signal + registry aksi + undo/redo; semua mutasi state
> lewat `dispatch()`; tes unit 16 pass (`cd web && npm test`). Lihat ringkasan di `CLAUDE.md` (M4).
>
> **TV-1 ✅ SELESAI (2026-12-02)** — reskin shell ala TradingView: token warna TV Dark, top bar baru
> (sumber, grup TF, undo/redo/fullscreen), **legend kiri-atas** (simbol·TF·sumber, OHLC/Chg/Vol, baris TPO
> + POC/VAH/VAL) menggantikan info box, drawing toolbar bergrup flyout, hotkey baru + dialog pemetaan
> lama→baru. 17 tes pass; detail di `CLAUDE.md` (M4).
>
> **TV-2 ✅ SELESAI (2026-12-02)** — navigasi & skala ala TradingView: pan per-bar (`←/→`, Ctrl=10),
> Shift+wheel geser waktu, Ctrl+wheel zoom area fokus, skala log/invert/lock (`Alt+L/I/K`, transform di
> `Viewport`), go-to-date (`Alt+G`, dialog + `view.goToIndex`), dbl-click sumbu Y auto-fit, badge harga
> terakhir sesuai arah candle. 23 tes pass; detail di `CLAUDE.md` (M4).
>
> **TV-3 ✅ SELESAI (2026-12-02)** — context menu klik-kanan 4 target, semua item memanggil aksi registry:
> area chart (Reset chart, hline/vline di kursor, zoom in/out, Snapshot PNG, Pengaturan/Indikator/Shortcuts),
> objek gambar via `hitTest` (Properti…, Clone, Kunci, Hapus), sumbu Y (Auto fit, Log/Invert/Lock scale ✓,
> Reset price scale), sumbu X (Ke tanggal…, Reset time scale). 26 tes pass; detail di `CLAUDE.md` (M4).
> Dokumen ini **menggantikan** draf sebelumnya yang beracuan DeepCharts (2026-11-25) — draf lama
> masih tersedia di riwayat git (commit `5a90e52`). Bagian arsitektur (kernel + registry aksi +
> layer) dari draf lama **dipertahankan** karena tidak terikat acuan UI.
>
> Draf DeepCharts sebagian sudah terimplementasi (commit `7ddb784` "apply patch basic deepchart ui"):
> bottom toolbar TPO, TF pill, panel pengaturan, toolbar gambar. Semua tetap dipakai — hanya
> **kulit dan pola interaksinya** yang dijahit ulang ke gaya TradingView.

---

## 0. Cara membaca dokumen ini

| Tanda | Arti |
|---|---|
| **[D]** | Terdokumentasi di Charting Library docs TradingView (bagian 1). Keunggulan besar vs draf DeepCharts: Charting Library adalah engine yang sama dengan situs tradingview.com, jadi perilaku yang didokumentasikan **identik** dengan situsnya — bukan tebakan dari screenshot. |
| **[S]** | Antarmuka situs tradingview.com yang stabil sejak lama (legend, magnet dropdown, label harga terakhir). Tampilan — verifikasi via screenshot/color picker saat implementasi. |
| **[I]** | Inferensi / keputusan rancangan mcdash. Perlu konfirmasi bila belum disetujui. |

Ketentuan: yang ditiru adalah **tata letak dan perilaku fungsional**. Ikon, logo, nama merek, dan
aset visual TradingView **tidak disalin** — ikon digambar sendiri sebagai SVG minimal (bagian 9).

---

## 1. Sumber

| ID | Sumber | Dipakai untuk |
|---|---|---|
| D1 | Charting Library — *Keyboard shortcuts*: `tradingview.com/charting-library-docs/latest/configuration/Shortcuts.md` | Seluruh peta hotkey (chart + gambar) — dasar bagian 3.8 |
| D2 | Charting Library — *UI elements*: `…/charting-library-docs/latest/ui_elements.md` | Peta UI resmi: top toolbar, pane, price/time scale, legend, marks, context menu, time zones, widget bar |
| D3 | Charting Library — *Toolbars*: `…/ui_elements/Toolbars.md` | Top toolbar (Symbol Search, Indicators, Resolutions), drawing toolbar kiri, **time frame toolbar bar bawah**, widget bar kanan; tombol kustom hanya boleh di top toolbar |
| D4 | Charting Library — *Context menu*: `…/ui_elements/context-menu.md` | Menu klik-kanan ada per target (chart, drawing, indikator, sumbu), bisa di-override |
| D5 | Charting Library — *Featuresets*: `…/customization/Featuresets.md` | Daftar fitur bawaan yang bisa on/off — acuan cakupan fitur yang "wajar" untuk diadopsi |
| D6 | Help Center TradingView, artikel drawing tool (mis. Trend line `support/solutions/43000518095`, Horizontal line `43000518124`) | Perilaku detail per tool gambar |
| S7 | Situs tradingview.com (antarmuka langsung) | Legend di kiri-atas chart, dropdown magnet (off/weak/strong), label harga terakhir berwarna arah candle, countdown di label harga, "go to latest" |
| S8 | Kondisi kode mcdash saat ini: `web/chart.html`, `web/src/chart/app.ts` (bindKeyboard ±m00230), `settings.ts`, `drawing.ts` | Tabel kesenjangan (bagian 6) dan pemetaan hotkey lama→baru (3.8) |

---

## 2. Anatomi layar

Susunan target (skema, bukan skala) — mengikuti [D] D2/D3, diadaptasi untuk mcdash:

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ TOP BAR  [XAUUSD ▾]│[1m][5m][15m][1h][4h][D ▾]│[🜋 candle ▾] [f(x) indikator]  │
│          [sumber: main▾]        [↶][↷]  [⚙] [📷] [⛶] [?]        <- D3        │
├──┬───────────────────────────────────────────────────────────────────────┬───┤
│D │ LEGEND (kiri-atas, di dalam chart):                                   │   │
│R │  XAUUSDT · 1h · main      O 3580.1 H .. L .. C ..  +0.42%  Vol 1.2K   │ P │
│A │  ▤ TPO — Sesi                (👁)(⚙)(✕)   <- baris legenda per overlay│ R │
│W │  ─ POC 3581.20 · nVAH · nVAL                                          │ I │
│  │                                                                       │ C │
│T │                        AREA CHART (pane 0 = harga)                    │ E │
│B │                                                                       │   │
│A │─────────── batas pane (drag) ──────────────────────────────────────── │   │
│R │                        PANE 1..n (indikator, opsional)                │   │
│  ├───────────────────────────────────────────────────────────────────────┴───┤
│  │ SUMBU WAKTU                                                               │
├──┴───────────────────────────────────────────────────────────────────────────┤
│ BAR BAWAH   [TPO: (●)Sesi ( )Harian ( )Mingguan] [nPOC][nVA][Huruf][Volume]  │
│             [Live ●]          <- "time frame toolbar" ala D3, isi mcdash     │
└──────────────────────────────────────────────────────────────────────────────┘
```

Keputusan anatomi:

- **Widget bar kanan** (Object tree, Watchlist, Details, News) hanya ada di Trading Platform
  [D] D2 — **tidak diadopsi**. Object tree tetap dibuat, tapi sebagai **tab dalam dialog
  Indikator** (persis seperti di situs tradingview.com) [S7].
- **Bar bawah tetap ada**: TradingView sendiri punya *time frame toolbar* di bawah [D] D3 —
  bar ini diisi fitur identitas mcdash (profil TPO + toggle level + Live). [I]
- **Legend di dalam area chart** (kiri-atas) menggantikan sebagian peran info box sekarang —
  ini elemen khas TradingView [D] D2 (ada artikel *Legend* sendiri).

---

## 3. Komponen

### 3.1 Top toolbar

| Kontrol | Perilaku (TradingView) | Sumber | Kondisi mcdash |
|---|---|---|---|
| Symbol search | Klik / `Ctrl+K` / mulai mengetik → dialog cari simbol; navigasi keyboard | [D] D1 | Dropdown sumber ada; **dialog cari + quick search** belum — dibuat dengan daftar sumber terbatas (main/binance/tradingview, simbol dari config) [I] |
| Interval | Tombol cepat `1m 5m 15m 1h 4h D` + dropdown "more"; **mengetik angka** mengganti interval (mis. `15` → 15m, `,` dialog) | [D] D1/D3 | TF pill + hotkey `1`–`6` sudah ada; tambah typing `15`/`1h`/`D` [I] |
| Chart style | Dropdown: Candlestick, Hollow candles, Bars, Line, Area, Baseline, Heikin Ashi | [D] D2 (*Chart styles*) | Belum — hanya candle (bagian 3.6) |
| Indicators | Dialog indikator + object tree (3.9); hotkey `/` | [D] D1 | Panel indikator sederhana sudah ada (`I`) — dirombak jadi dialog TV-style |
| Undo/Redo | `Ctrl+Z` / `Ctrl+Y`, riwayat untuk drawing & perubahan tampilan | [D] D1 | **Belum ada** — prasyarat kernel aksi (bagian 5) |
| Pengaturan | Gear → dialog chart settings (3.10) | [D] D2 | Panel settings sudah ada (`S`) — dirombak jadi dialog ber-tab |
| Snapshot | Kamera → PNG (`Alt+S`) | [D] D1 | Sudah ada (export PNG) |
| Fullscreen | `⛶`, keluar dengan `Esc` | [S7] | Belum |
| Sumber data | **Custom button** di top toolbar: main / binance / tradingview | [D] D3 (kustom hanya di top toolbar) | Sudah ada (dropdown) — dipertahankan |
| Go to date | `Alt+G` → lompat ke tanggal | [D] D1 | Belum (butuh indeks bar per tanggal — mudah dari `BTreeMap`) [I] |
| Reset chart | `Alt+R` → reset viewport + skala | [D] D1 | Belum |

[I] Urutan/penempatan mengikuti situs TV: kiri (simbol, interval, chart style, indikator) →
tengah/kanan (undo/redo, gear, kamera, fullscreen). Tombol `?` (daftar shortcut) dipertahankan
sebagai tombol terakhir.

### 3.2 Legend (kiri-atas, di dalam chart)

[D] D2 — TradingView punya elemen *Legend* resmi. Struktur:

- **Baris simbol**: `XAUUSDT · 1h · main` + saat crosshair aktif menampilkan OHLC, perubahan %,
  volume bar di bawah kursor (bar live → bar terakhir). Ini menggantikan info box sekarang.
- **Baris per overlay/indikator aktif** dengan ikon hover: 👁 (tampil/sembunyi), ⚙ (pengaturan),
  ✕ (hapus). Contoh baris mcdash: `TPO — Sesi`, `EMA 21`, `Volume`.
- **Baris level**: POC/VAH/VAL/nPOC/nVAH/nVAL aktif dirangkum di satu baris kecil. [I]

Klik judul baris = toggle tampil/sembunyi. [S7]

### 3.3 Drawing toolbar (kiri)

[D] D3 — drawing toolbar adalah bar kiri; **grup dengan flyout** ala TV:

| Grup | Isi | Status mcdash |
|---|---|---|
| Kursor | Cross (default), Pointer, Hand | Cross/select ada; Pointer & Hand belum |
| Garis | Trend line, Ray, Extended line, **Horizontal**, **Vertical**, Cross line | Trend/H/V ada; Ray, Extended, Cross line baru |
| Fibonacci | Retracement, (nanti: Extension, Fan) | Retracement ada |
| Bentuk | Rectangle, Ellipse, (Parallelogram — opsional) | Rectangle ada |
| Teks | Text, (Callout/Note — nanti) | Belum |
| Ukur | Measure (juga `Shift`+klik) | Belum |
| Aksi | Zoom in, Zoom out, **Magnet** (dropdown: off/weak/strong), **Stay in drawing mode**, **Lock semua gambar**, **Hide semua** (`Ctrl+Alt+H`), **Sampah** (erase all) | Delete selected + clear ada; magnet/lock/hide/stay belum |

[I] Ikon: digambar sendiri (SVG stroke 1.5px, grid 20×20) — meniru **bentuk visual umum**
(klik-silang, garis miring, segitiga fib) tanpa menyalin aset TV.

### 3.4 Skala harga & waktu, navigasi

Semua dari [D] D1/D2 kecuali ditandai lain:

| Perilaku | Detail | mcdash |
|---|---|---|
| Pan | Drag area chart; `←`/`→` geser 1 bar; `Ctrl+←/→` lebih jauh | Pan ada; per-bar & Ctrl belum |
| Zoom | Wheel = zoom waktu; `Shift`+wheel = geser waktu; `Ctrl`+wheel = zoom area fokus | Wheel ada; Shift/Ctrl wheel belum |
| Zoom sumbu harga | Drag **sumbu harga** vertikal = zoom harga (tanpa menyentuh waktu) | Belum (Y-drag sekarang menggeser — dipertahankan sebagai mode, lihat bawah) |
| Auto-fit harga | **Klik dua kali sumbu harga** → fit otomatis | Belum |
| Go to latest | Tombol ⏩ muncul saat menjauh dari bar terakhir | Sudah ada (`btn-follow`) |
| Reset | `Alt+R` reset chart; dbl-click judul? — reset skala via menu sumbu | Belum |
| Sumbu harga — mode | Menu klik-kanan sumbu: *Auto fit*, *Log scale* `Alt+L`, *Percent* `Alt+P` (ditunda, 3.4.1), *Invert* `Alt+I`, *Lock scale* | Log/Invert/Lock belum |
| Sumbu waktu — menu | Klik kanan: *Go to date* `Alt+G` | Belum |
| Countdown & harga terakhir | Label harga terakhir di sumbu, kotak berwarna arah candle terakhir; countdown bar berikutnya di sumbu | Countdown sudah ada (`showCountdown`); label warna-arah disesuaikan [S7] |
| Session break | Garis pemisah sesi (mcdash: batas sesi 6 jam / harian) — padanan *Session breaks* TV | TPO sudah punya batas periode; dipakai juga di mode non-TPO [I] |

**3.4.1 Keputusan skala [I]:** `Log` dan `Invert` dikerjakan (transform di `Viewport` — murah).
`Percent scale` **ditunda** (nilai rendah untuk gold/forex single-symbol; tambah nanti bila
diminta). Auto-fit harga dikerjakan; auto-fit waktu tidak berlaku (waktu selalu fit penuh seperti TV).

### 3.5 Menu klik kanan (context menu)

[D] D4 — TV memakai context menu **per target**. Empat menu untuk mcdash:

1. **Area chart**: Reset chart · Add horizontal line di harga ini · Add vertical line di waktu ini
   · Zoom in/out · Snapshot · Settings… · Indikator… · Shortcut…
2. **Objek gambar**: Settings… · Clone (`Ctrl`+drag juga) · Lock · (bring to front [I]) · Delete
3. **Sumbu harga**: Auto fit · Log scale ✓ · Invert scale ✓ · Lock scale · Reset price scale
4. **Sumbu waktu**: Go to date… · Reset time scale

Semua item menu = **aksi dari registry** (bagian 5) — menu hanya tampilan lain dari tombol/hotkey. [I]

### 3.6 Chart style

[D] D2 (*Chart styles*). Urutan prioritas implementasi:

| Gaya | Usulan fase | Catatan renderer (WebGL `candles.ts`) |
|---|---|---|
| Candlestick | ✅ sudah | — |
| Hollow candles | TV-4 | Body hanya outline bila close≥open (naik); solid bila turun — varian path yang sama [I] |
| Bars (OHLC) | TV-4 | Garis O–C + tick kiri/kanan — instancing sama [I] |
| Line | TV-4 | Polyline close; fill opsional |
| Area | TV-4 | Line + gradient fill ke bawah |
| Baseline | TV-5 | Dua warna relatif harga acuan |
| Heikin Ashi | TV-5 | Perlu rantai HA (O/H/L/C termodifikasi dari bar sebelumnya) — hitung sekali saat buffer masuk [I] |

Overlay TPO tetap digambar apa pun gaya chart (TPO butuh high/low bar — semua gaya memilikinya). [I]

### 3.7 Interaksi objek gambar (standar TV)

[D] D1/D6:

| Interaksi | Hotkey/gesture |
|---|---|
| Buat tool | `Alt+T` trend, `Alt+H` hline, `Alt+V` vline, `Alt+C` cross line, `Alt+F` fib, `Alt+Shift+R` rectangle |
| Magnet sementara | Tahan `Ctrl` saat menggeser titik (snap ke OHLC/harga grid) |
| Magnet permanen | Dropdown toolbar: off / weak / strong |
| Clone | `Ctrl`+drag objek, atau `Ctrl+C`/`Ctrl+V` |
| Multi-select | `Ctrl`+klik |
| Batasi arah | `Shift`+drag (45° / horizontal murni) |
| Geser objek terpilih | Panah `←→↑↓` |
| Ukur | `Shift`+klik (ruler sementara: Δharga, Δbar, Δwaktu) |
| Hapus terpilih | `Delete` (sudah ada) |
| Hide/erase semua | `Ctrl+Alt+H` / tombol sampah |
| Undo semua di atas | `Ctrl+Z` |

Dialog **properties per objek** (klik kanan → Settings, atau klik dua kali [S7]): tab *Gaya*
(warna, tebal, dash, latar, teks) dan *Koordinat* (titik waktu-harga, kunci). [I] Preset default
per tool disimpan di localStorage.

### 3.8 Peta hotkey — lama → baru (TradingView)

Keputusan: **hotkey mengikuti TradingView default [D] D1** untuk fungsi yang ada padanannya;
fungsi khas mcdash (TPO dll.) memakai **tombol tunggal** karena TV tidak memakai plain-letter
untuk aksi chart, dan mcdash **tidak** mengaktifkan "mengetik = cari simbol" (sumber simbol
terbatas; cari simbol cukup via `Ctrl+K`). [I] — Konsekuensi: `1`–`6` untuk TF dipertahankan
(sejalan dengan TV: digit = interval), dan plain letter bebas dipakai.

| Aksi | Lama | Baru (TV) | Sumber |
|---|---|---|---|
| TF 1m/5m/15m/1h/4h/1D | `1`–`6` | `1`–`6` (tetap) + typing `15`, `1h`, `D` | [D] D1 |
| Trend line | `T` | `Alt+T` | [D] D1 |
| Horizontal line | `H` | `Alt+H` | [D] D1 |
| Vertical line | `L` | `Alt+V` | [D] D1 |
| Cross line | — | `Alt+C` | [D] D1 |
| Fib retracement | `F` | `Alt+F` | [D] D1 |
| Rectangle | `R` | `Alt+Shift+R` | [D] D1 |
| Kursor/select | `V` / `Esc` | `Esc` (tetap); pointer via toolbar | [D] D1 |
| Measure | — | `Shift`+klik | [D] D1 |
| Hide semua gambar | — | `Ctrl+Alt+H` | [D] D1 |
| Undo / Redo | — | `Ctrl+Z` / `Ctrl+Y` | [D] D1 |
| Zoom in/out | `+`/`-` | `+`/`-` (tetap); `Ctrl+↑/↓` tambahan | [D] D1 |
| Geser chart | `←`/`→` | `←`/`→` (tetap, 1 bar); `Ctrl+←/→` | [D] D1 |
| Ke bar terbaru | `Home` | `Home` (tetap; TV pakai tombol ⏩) | [I] |
| Reset chart | — | `Alt+R` | [D] D1 |
| Log / Invert skala | — | `Alt+L` / `Alt+I` | [D] D1 |
| Go to date | — | `Alt+G` | [D] D1 |
| Snapshot | tombol | `Alt+S` (tetap ada tombol) | [D] D1 |
| Indikator dialog | `I` | `/` (TV) + `I` dipertahankan sebagai alias [I] | [D] D1 |
| Quick search simbol | — | `Ctrl+K` | [D] D1 |
| Toggle TPO profil | `P` | `P` (tetap — khas mcdash) | [I] |
| Toggle nPOC / nVA | `N` / `A` | `N` / `A` (tetap) | [I] |
| Panel pengaturan | `S` | `S` sementara; pindah ke dialog Settings TV-style (3.10) | [I] |
| Daftar shortcut | `?` | `?` (tetap) | [I] |

Single-letter lama (`T/H/L/F/R/V`) **dilepas dari tool** dan diberi grace period: dialog
shortcut menampilkan pemetaan lama→baru saat pertama kali setelah update. [I] (sama seperti
keputusan draf lama — tetap relevan).

### 3.9 Dialog Indikator + Object tree

[D] D2 (artikel *Indicators*, *Object tree*); di situs TV object tree adalah tab dalam dialog
indikator / dari legend [S7].

- **Dialog Indikator** TV-style: kolom pencarian + daftar. Isi mcdash:
  - *TPO*: overlay TPO per profil (Sesi/Harian/Mingguan/Komposit), nPOC/nVA, Level lines (POC/VAH/VAL)
  - *Trend*: EMA (per.), SMA (per.), Bollinger Bands (per., mult) — dihitung di klien dari bars [I]
  - *Volume*: pane volume (sudah ada), VWAP harian (anchored per sesi/hari) [I]
- **Object tree**: daftar pane → isi (series, indikator, gambar) dengan 👁/⚙/✕ dan drag-urutan.
- **Pane model**: pane 0 = harga; indikator bawah masuk pane sendiri; tinggi pane drag
  (dbl-click pane = maximize/collapse, [D] D1). [I] Renderer: pane = viewport-y sub-range;
  layer masing-masing memakai range itu.

### 3.10 Dialog Chart Settings (Properties)

[D] D2 (Chart settings); [I] form digenerate dari skema settings (pola yang sama dengan draf lama):

- **Symbol / Tampilan**: chart style, warna bull/bear + wick/border, lebar body, garis & label harga
  terakhir (warna arah), countdown, session break.
- **Scales**: auto-fit, lock scale, log, invert, margin atas/bawah.
- **Appearance**: latar, grid (harga/waktu, gaya titik/garis), warna crosshair, gaya label sumbu,
  watermark "MCDASH" (sudah ada).
- **Data**: sumber, jumlah bar history, auto-history (dari `cntBtn` sekarang — dipindah ke sini). [I]
- **Timezone**: mengikuti config server (America/New_York) + opsi tampilan UTC/exchange. [I]

Dialog menggantikan panel `cfg` sekarang; komponen form dibuat generik dari `SettingsSchema`
sehingga dialog properties drawing (3.7) dan indikator memakai komponen yang sama. [I]

### 3.11 Tema

- Default tetap **TV Dark**: latar `#131722` (sudah dipakai), panel/garis `#2a2e39`±, grid
  `#363a45`±, teks `#d1d4dc`, teks redup `#787b86`, aksen biru TV `#2962ff`, crosshair `#9598a1`±.
  Tanda ± = verifikasi color picker saat implementasi. [S7]
- Candle `#26a69a`/`#ef5350` (default `settings.ts` sekarang) **memang sudah warna TV** — dipertahankan.
- **Hilang**: pill abu terang `#C9CDD6` gaya DeepChart di header → diganti tombol ikon gelap
  transparan dengan hover `#2a2e39` ala TV. [S7]
- Seluruh warna lewat CSS variable. Tema Light **ditunda** (TV punya, tapi mcdash single-theme
  dulu — tambah bila diminta). [I]

### 3.12 Persistensi

Carry-over keputusan draf lama (tetap berlaku): semua state UI (layout, template, hotkey,
pengaturan per tool) disimpan di **`localStorage`** dengan kunci ber-versi (`mcdash.chart.v1.*`),
autosave, ekspor/impor JSON sebagai jalan pindah antar perangkat. Abstraksi `WorkspaceStore`
disediakan agar sinkronisasi ke server bisa ditambah belakangan tanpa mengubah UI. [I]

---

## 4. Token visual (ringkas)

| Token | Nilai (TV Dark) | Catatan |
|---|---|---|
| `--bg` | `#131722` | Sudah dipakai |
| `--panel` | `#1e222d` | Toolbar, dialog |
| `--hover` | `#2a2e39` | Hover tombol ikon |
| `--border` | `#2a2e39` | Pemisah, outline |
| `--grid` | `#363a45` | Garis grid (lebih redup dari sekarang) |
| `--tx` / `--mu` | `#d1d4dc` / `#787b86` | Teks utama / redup |
| `--accent` | `#2962ff` | Aksi aktif, tombol utama |
| `--bull` / `--bear` | `#26a69a` / `#ef5350` | Sudah sama |
| `--cross` | `#9598a1` | Crosshair & label sumbu |

[S7] — nilai pasti diverifikasi color picker dari screenshot saat TV-1.

---

## 5. Arsitektur implementasi (carry-over draf lama — tetap valid)

Tidak berubah dari draf DeepCharts karena bagian ini tidak terikat acuan UI; ringkasan:

```
web/src/chart/
  kernel/        signal(), computed(), effect(), batch()      # ±100–200 baris
  state/         ChartState  (symbol, tf, chartStyle, viewport, cursorMode, settings,
                              panes[], indicators[], drawings[], selection, ...)
  actions/       registry.ts + <domain>.ts                    # satu-satunya jalur menulis state
  layers/        registry.ts  (candles, volume, grid, tpo, drawings, crosshair, ...)  # z-order
  ui/            topbar, drawingbar, bottombar, legend, dialogs, context-menu, object-tree
  persist/       settings.ts (ada), template.ts, workspace.ts
```

Aturan inti (dari draf lama):

1. UI **tidak** menulis state langsung — semua lewat `dispatch(actionId, args)`.
2. Setiap aksi yang mengubah tampilan mengembalikan fungsi **undo** → riwayat `Ctrl+Z/Y` otomatis.
3. Hotkey, menu klik kanan, legend, dan dialog dibaca dari **registry yang sama** — tidak ada
   daftar ganda yang bisa melenceng.
4. Layer render didaftarkan dengan z-order; fitur baru = layer baru, bukan tambahan di `app.ts`.

[I] Tambahan khusus TV: item context menu dan baris legend adalah **proyeksi** dari registry
(layer/aksi), jadi menambah indikator otomatis menambah baris legend + entri menu.

---

## 6. Kesenjangan terhadap kondisi mcdash sekarang

| Area | Sudah ada | Kurang (target TV) |
|---|---|---|
| Top bar | Sumber, TF pill+dropdown, indikator panel, gear, PNG, `?` | Skin gelap TV, quick search `Ctrl+K`, undo/redo, fullscreen, go-to-date, reset |
| Legend | Info box crosshair | Legend TV di kiri-atas (baris simbol + OHLC + baris per overlay + ikon 👁⚙✕) |
| Drawing toolbar | Select, trend, hline, vline, fib, rect; delete; clear | Grup+flyout TV, ray/extended/cross line, ellipse, text, measure, magnet, stay-in-drawing, lock, hide-all |
| Interaksi gambar | Pilih, drag handle, delete | Properties dialog per objek, clone, multi-select, constrain, magnet, preset default per tool |
| Undo/Redo | — | `Ctrl+Z/Y` (prasyarat kernel) |
| Context menu | — | 4 menu per target (3.5) |
| Skala | Pan/zoom, Y-drag, auto-follow, zoom ± | Zoom harga via sumbu, dbl-click auto-fit, log, invert, lock, reset, go-to-date, Ctrl/Shift wheel |
| Chart style | Candlestick | Hollow, Bars, Line, Area, Baseline, Heikin Ashi |
| Indikator | Panel TPO/nPOC/nVA/Vol; TPO overlay matang | Dialog TV + search, EMA/SMA/BB/VWAP, pane model + drag tinggi, object tree |
| Settings | Panel `cfg` (warna, grid, countdown, volume, tpoWidth, auto-history) | Dialog ber-tab TV, skema generik, timezone |
| Hotkey | `1-6 ? Home + - ← → P N A I S T H L F R V Esc Del` | Peta TV (3.8) + migrasi |
| Tema | Dark #131722 + pill terang DeepChart | Token TV (bagian 4), pill → ikon gelap |
| Persistensi | localStorage (settings, drawings per simbol, sumber) | Template, workspace, ekspor/impor, hotkey tersimpan |

---

## 7. Fase implementasi

| Fase | Isi | Kriteria selesai |
|---|---|---|
| **TV-0** ✅ SELESAI 2026-12-02 | Kernel signal + `ChartState` + registry aksi + **undo/redo**; pindahkan seluruh mutasi state `app.ts` ke aksi; tes unit undo/validasi | **TERPENUHI**: semua perubahan state lewat `dispatch`; `Ctrl+Z/Y` berfungsi untuk drawing & viewport; 16 tes unit pass |
| **TV-1** ✅ SELESAI 2026-12-02 | Reskin shell: top bar gelap TV (ikon, urutan TV), token visual (bagian 4), **legend** kiri-atas menggantikan info box, drawing toolbar dikelompokkan flyout, bar bawah dipertahankan; migrasi hotkey (3.8) + dialog pemetaan lama→baru | **TERPENUHI**: token TV Dark di `:root`, top bar & legend & flyout jalan (17 tes pass, tsc clean); hotkey baru aktif + dialog pemetaan muncul sekali |
| **TV-2** ✅ SELESAI 2026-12-02 | Interaksi skala & navigasi: zoom harga via sumbu, dbl-click auto-fit, log/invert/lock/reset, Ctrl+Shift wheel, panah per-bar, go-to-date, Alt+R | **TERPENUHI**: `←/→` geser 1 bar (Ctrl=10), Shift+wheel geser waktu, Ctrl+wheel zoom area fokus, Alt+L/I/K mode skala (log/invert/lock di `Viewport`, transformasi di `yToScreen/screenToY`), Alt+G go-to-date (dialog + binary search), dbl-click sumbu Y auto-fit, badge harga terakhir sesuai arah candle; 23 tes pass. Ditunda: percent scale & session break non-TPO; context menu sumbu = TV-3 |
| **TV-3** ✅ SELESAI 2026-12-02 | Context menu 4 target (3.5) — item dari registry | **TERPENUHI**: `ctxmenu.ts` (murni DOM) + `bindContextMenus()` di app.ts; aksi baru `drawing.clone`, `view.resetTimeScale`, `ui.openPanel`, `ui.snapshot`; menu area/objek (via hitTest)/sumbu Y/sumbu X semua lewat `dispatch`; 26 tes pass |
| **TV-4** ✅ SELESAI 2026-12-02 | Sistem drawing lengkap: ray/extended/cross line, ellipse, text, measure; properties dialog per objek; magnet (Ctrl sementara + mode); clone/multi-select/constrain; lock/hide-all; preset default per tool | **TERPENUHI**: tipe baru `ray/crossline/ellipse/text/measure` di `drawing.ts` (renderer + hitTest + preview), hotkey `Alt+Y/C/E/X/M`, multi-select `Ctrl+klik` (`store.selectedIds`, `drawing.select {additive}`, `drawing.removeMany`), `drawing.nudge` (panah geser objek terpilih, Shift=10x), `Ctrl+C/V` (`drawing.copy/paste`, clipboard di state), `Ctrl+drag` = clone lalu drag, magnet `off/weak/strong` (dropdown toolbar + `Ctrl` sementara = strong; weak=snap tick, strong=snap OHLC bar terdekat), `Shift+drag` = constrain 45°/horizontal, panel objek + koordinat yang bisa diedit + teks + "Jadikan Default Tool" (preset per tool di localStorage `mcdash.drawing.presets.v1`), dbl-click objek = buka properti; 36 tes pass |
| **TV-5 ✅** | Chart style: candle, hollow, bars, line, area, Heikin Ashi, baseline — dropdown `chartStyleSel` di top bar + `cfgStyleSel` di panel pengaturan, warna garis `lineColor`; semua gaya tetap 1 draw call TRIANGLES di `CandleRenderer` | 38 tes unit pass (sanitize chartStyle + vertex per gaya) |
| **TV-6a ✅ SEBAGIAN (2026-12-03, porting TV)**: object tree panel kanan (`#btnObjTree`, daftar Overlays: Volume/TPO S/D/W + Objects: nama auto "Trend Line 1", 👁/🔒/✕ per baris, footer Hide/Show/Remove all), floating toolbar saat objek terpilih (#floatBar: warna/lebar/dash/extend/lock/hide/properti/hapus), mode kursor cross/pointer/hand, stay-in-drawing-mode, menu ⋯ (lock all, hide/show all, erase all); aksi baru `drawing.setVisible/setLocked/setAllVisible/lockAll/setCursorMode/setStayInMode` (semua terekam kecuali 2 UI-only); 42 tes pass |
| **TV-6** | Dialog Indikator + object tree + EMA/SMA/BB/VWAP + pane model (drag tinggi, maximize) | Indikator bisa ditambah/diurut/dipindah pane; object tree akurat |
| **TV-6b ✅ (porting)** | Settings jadi **dialog ber-tab** (Simbol/Tampilan/Skala/Data/Indikator/Objek) menggantikan popover; **Ctrl+K quick search** simbol/sumber + tombol simbol di top bar; tab Skala: auto-fit/log/invert/lock | 42 tes pass; panel lama dipindahkan ke dalam tab via JS |
| **TV-7** | Dialog Chart Settings ber-tab dari skema; template & workspace (localStorage + ekspor/impor); quick search `Ctrl+K` + fullscreen | Settings menggantikan panel lama; workspace pulih persis setelah reload |
| **TV-8** | (Opsional, dari draf lama) Agent chat → aksi registry via server Rust | Perintah bahasa natural → aksi yang bisa di-undo |

Urutan TV-0 → TV-1 wajib. TV-2..TV-7 dapat diurut ulang menurut prioritas; tiap fase rilis
dalam keadaan tidak rusak (bar bawah & fitur TPO tak pernah hilang).

---

## 8. Di luar cakupan

- Seluruh fitur **trading** TV (order, posisi, Account Manager, DOM) — mcdash tidak punya eksekusi.
- **Widget bar kanan** (Watchlist, Details, News) — Trading Platform only [D] D2; mcdash
  single-user, sumber simbol terbatas.
- Multiple-chart layout & sync antar chart — ditunda (bisa menyusul lewat tab, bukan grid 8 chart).
- Bar replay — menarik dan memungkinkan (history bars ada), tapi **ditunda** sampai TV-7. [I]
- Alerts, cloud template, berbagi layout, akun pengguna.
- Percent scale (3.4.1) dan tema Light — ditunda, bukan dibatalkan.

---

## 9. Risiko dan batasan

| Risiko | Mitigasi |
|---|---|
| Meniru UI terlalu jauh sampai menyentuh aset/merek TV | Hanya tata letak & perilaku fungsional; ikon SVG digambar sendiri; tanpa font/logo/aset TV |
| Refactor `app.ts` (±2.6k baris, monolitik) memecah fitur lama | TV-0 memindahkan mutasi ke registry **sebelum** mengubah tampilan; checklist regresi per fase (TPO, nPOC/nVA, multi-source, drawing, export) |
| Scope terlalu besar (9 fase) | Fase kecil-kecil yang masing-masing rilis; bar bawah + TPO tak pernah hilang |
| Hotkey membingungkan pengguna lama | Dialog pemetaan lama→baru sekali tampil; single-letter khas mcdash dipertahankan |
| Perilaku situs TV berubah | Acuan utama adalah Charting Library docs [D] yang stabil dan berversi |

---

## 10. Keputusan dan hal terbuka

**Keputusan yang sudah ditetapkan:**

| # | Keputusan | Tanggal |
|---|---|---|
| 1 | Acuan UI & fitur **TradingView** (menggantikan DeepCharts); engine tetap custom, zero-dependency | 2026-12-01 |
| 2 | Hotkey default **mengikuti TradingView**; plain-letter khas mcdash (`P/N/A/I/S/1-6`) dipertahankan | 2026-12-01 |
| 3 | Tema default **TV Dark** (`#131722` — sudah dipakai); Light ditunda | 2026-12-01 |
| 4 | Bar bawah dipertahankan untuk TPO preset (padanan *time frame toolbar* TV) | 2026-12-01 |
| 5 | Persistensi localStorage + ekspor/impor JSON (carry-over draf lama) | 2026-12-01 |
| 6 | Percent scale & bar replay **ditunda**; log/invert dikerjakan | 2026-12-01 |

**Terbuka (perlu keputusan saat fase terkait):**

- Ikon: SVG buatan sendiri saja, atau tambah icon set terbuka (mis. tabler/lucide) sebagai dev-dependency build-time? [I]
- Heikin Ashi & Baseline: kerjakan di TV-5 atau tunda? (3.6)
- Pane indikator: berapa maksimum pane (usul: 3)? [I]
- Agent (TV-8): tetap masuk roadmap atau dikeluarkan dari dokumen ini?

---

## Lampiran A — Daftar awal aksi (registry)

| ID | Keterangan | Hotkey default |
|---|---|---|
| `chart.setSymbol` | Ganti simbol/sumber (dialog `Ctrl+K`) | `Ctrl+K` |
| `chart.setInterval` | Ganti TF | `1`–`6`, typing `15`/`1h`/`D` |
| `chart.setStyle` | Candle/Hollow/Bars/Line/Area/… | — |
| `view.scrollOneBar` | Geser 1 bar | `←` / `→` |
| `view.scrollFar` | Geser jauh | `Ctrl+←/→` |
| `view.zoomIn` / `view.zoomOut` | Zoom | `+`/`-`, `Ctrl+↑/↓` |
| `view.scrollToLatest` | Ke bar terbaru | `Home` |
| `view.goToDate` | Lompat ke tanggal | `Alt+G` |
| `view.resetChart` | Reset viewport+skala | `Alt+R` |
| `price.fit` | Auto-fit harga | dbl-click sumbu |
| `price.setScale` | Log/Invert/Lock | `Alt+L` / `Alt+I` / — |
| `drawing.create` | Buat objek (jenis+titik+gaya) | `Alt+T/H/V/C/F`, `Alt+Shift+R` |
| `drawing.update` / `drawing.delete` | Ubah/hapus | `Delete` |
| `drawing.clone` / `drawing.copy` / `drawing.paste` | Duplikasi | `Ctrl`+drag, `Ctrl+C/V` |
| `drawing.move` | Geser objek terpilih | `←→↑↓` |
| `drawing.selectAll` / `drawing.lockAll` / `drawing.hideAll` / `drawing.eraseAll` | Aksi massal | `Ctrl+Klik` / — / `Ctrl+Alt+H` / — |
| `drawing.setMagnet` | Off/weak/strong (atau sementara `Ctrl`) | — |
| `measure.toggle` | Ruler | `Shift`+klik |
| `indicator.openDialog` / `indicator.add` / `indicator.remove` / `indicator.setVisible` / `indicator.setPane` | Indikator & object tree | `/` (+`I` alias) |
| `settings.open` / `settings.update` | Dialog chart settings | `S` |
| `theme.set` | Tema | — |
| `template.save` / `template.load` / `workspace.save` / `workspace.load` | Persistensi | — |
| `snapshot.take` | PNG | `Alt+S` |
| `fullscreen.toggle` | Layar penuh | — |
| `tpo.toggleProfile` / `tpo.toggleNPOC` / `tpo.toggleNVA` / `volume.toggle` | Khas mcdash | `P` / `N` / `A` |
| `history.undo` / `history.redo` | Undo/redo global | `Ctrl+Z` / `Ctrl+Y` |
| `shortcuts.show` | Daftar shortcut + migrasi | `?` |

---

*Akhir dokumen. Lokasi: `.agents/docs/ui-proposal.md` (berdampingan dengan `chart-proposal.md`).
Draf DeepCharts lama tersedia di riwayat git (commit `5a90e52`).*
