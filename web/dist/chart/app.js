// ChartApp — orchestrator: init canvases, renderers, data, interaction
import { BarBuffer } from './data.js';
import { Viewport } from './viewport.js';
import { initGL } from './gl.js';
import { CandleRenderer } from './candles.js';
import { VolumeRenderer } from './volume.js';
import { GridRenderer } from './grid.js';
import { AxisRenderer } from './axis.js';
import { CrosshairRenderer } from './crosshair.js';
import { TpoRenderer } from './tpo.js';
import { DrawingStore, DrawingRenderer, createDrawing, pointsNeeded, screenXToTime, timeToScreenX, } from './drawing.js';
import { ContextMenu } from './ctxmenu.js';
import { PanZoom } from './panzoom.js';
import { ChartClient } from './client.js';
import { fmtPrice, fmtChg, fmtPct, decimalsOf, formatVol } from './util.js';
import { settings } from './settings.js';
import { state } from './state/chart-state.js';
import { effect } from './kernel/signal.js';
import { registerAllActions, dispatch, beginGroup, endGroup, history } from './actions/index.js';
export class ChartApp {
    glCanvas;
    ovCanvas;
    yCanvas;
    xCanvas;
    ovCtx;
    yCtx;
    xCtx;
    // TV-1: legend kiri-atas (menggantikan info box lama)
    lgSymEl = null;
    lgOhlcEl = null;
    lgTpoRowEl = null;
    lgTpoNameEl = null;
    lgLevelsEl = null;
    statusEl;
    dotEl;
    btnFollowEl;
    tfGroupEl = null;
    btnUndoEl = null;
    btnRedoEl = null;
    btnFullEl = null;
    hkMapEl = null;
    // Panel Indikator (gaya DeepChart: daftar indikator + panel PARAMETER per indikator via gear)
    btnIndEl = null;
    indPanelEl = null;
    indTpoEl = null;
    indNpocEl = null;
    indNvaEl = null;
    indNvaWrapEl = null;
    btNvaEl = null;
    tpoBusy = false;
    tpoAgain = false;
    reloading = false;
    indLettersEl = null;
    indVolEl = null;
    indNoteEl = null;
    indTpoWrapEl = null;
    indNpocWrapEl = null;
    indLettersWrapEl = null;
    indTpoGearEl = null;
    indTpoParamsEl = null;
    indVolGearEl = null;
    indVolParamsEl = null;
    segTpoProfileEl = null;
    rgTpoWEl = null;
    rgTpoWvEl = null;
    rgVolHEl = null;
    rgVolHvEl = null;
    rgVolAEl = null;
    rgVolAvEl = null;
    swVolUpEl = null;
    swVolDownEl = null;
    tpoLastProfile = 'S'; // profil TPO terakhir dipilih (utk re-enable cepat)
    // Panel jumlah bar (pill klik → panel pengaturan Data & History, bukan dropdown polos)
    cntBtnEl = null;
    cntBtnLabelEl = null;
    cntPanelEl = null;
    segCntEl = null;
    cfgAutoHistEl = null;
    // Panel Pengaturan Chart & Candle (gear di toolbar)
    btnChartSetEl = null;
    chartPanelEl = null;
    swCandleUpEl = null;
    swCandleDownEl = null;
    swLineColorEl = null;
    chartStyleSelEl = null;
    cfgStyleSelEl = null;
    segBodyEl = null;
    cfgGridEl = null;
    cfgCountdownEl = null;
    cfgResetEl = null;
    // Panel pengaturan OBJEK drawing (muncul saat sebuah gambar dipilih)
    objPanelEl = null;
    ctxMenu;
    objTitleEl = null;
    objColorsEl = null;
    objWidthEl = null;
    objDashEl = null;
    objExtendBlockEl = null;
    objExtendEl = null;
    objLockEl = null;
    objDeleteEl = null;
    // TV-4: koordinat & teks di panel objek
    objTextBlockEl = null;
    objTextEl = null;
    objCoordsEl = null;
    objAsDefaultEl = null;
    SWATCH_COLORS = ['#26A69A', '#EF5350', '#2962FF', '#FFD700', '#00BCD4', '#AB47BC', '#FFFFFF'];
    btnExportEl;
    btnShortcutsEl;
    shortcutsModalEl;
    settingsModalEl = null;
    setBodyEl = null;
    setSrcSelEl = null;
    scAutoFitEl = null;
    scLogEl = null;
    scInvertEl = null;
    scLockEl = null;
    symInfoEl = null;
    searchModalEl = null;
    searchInputEl = null;
    searchListEl = null;
    srcSelEl = null;
    symBtnEl = null;
    btnCloseShortcutsEl;
    // TV-2: dialog go-to-date
    gotoModalEl;
    gotoInputEl;
    chartMainEl;
    btnClearDrawingsEl;
    btnDeleteSelectedEl = null;
    btnDrawColorEl = null;
    // Porting TV: object tree + floating toolbar + mode kursor/stay
    btnObjTreeEl = null;
    objTreePanelEl = null;
    objTreeListEl = null;
    floatBarEl = null;
    fbColorDotEl = null;
    btnStayEl = null;
    btnDrawMoreEl = null;
    dtMoreMenuEl = null;
    dtColorDotEl = null;
    // Bottom toolbar (gaya DeepChart): toggle TPO/nPOC/Huruf/Volume + switch Live
    btHintEl = null;
    btNpocEl = null;
    btLettersEl = null;
    btVolEl = null;
    btLiveEl = null;
    glCtx = null;
    hasWebGL = true;
    DRAW_COLORS = ['#2962FF', '#EF5350', '#FFD700', '#00BCD4', '#26A69A', '#AB47BC', '#FFFFFF'];
    vp = new Viewport();
    bars = new BarBuffer();
    candles = new CandleRenderer();
    volume = new VolumeRenderer();
    grid = new GridRenderer();
    axis = new AxisRenderer();
    crosshair = new CrosshairRenderer();
    tpo = new TpoRenderer();
    drawingStore = new DrawingStore();
    drawingRenderer = new DrawingRenderer();
    panzoom;
    client;
    hoverHit = null;
    draggingDrawing = null;
    isInteractingWithDrawing() {
        return this.drawingStore.activeTool !== null ||
            this.draggingDrawing !== null ||
            this.hoverHit !== null;
    }
    // Track initial press when drawing shapes to support both click-drag and click-click
    toolPressStart = null;
    srcInfo = null;
    refetchSeq = 0; // pembatal refetch yang sedang berjalan bila ada permintaan lebih baru
    bufReady = false; // buffer berisi data (source, tf) aktif — false selama penggantian berjalan
    loadingOlder = false; // lazy-load history lebih lama sedang berjalan
    noMoreHistory = false; // server tidak punya history lebih lama lagi utk (source, tf) aktif
    tickSize = 0.01;
    openPrice = 0;
    dirty = true;
    rafId = 0;
    wheelGroupTimer = 0;
    dragBefore = null;
    // --- TV-0: state chart dibaca dari signal (getter); SEMUA mutasi setelah init
    // lewat dispatch() (lihat actions/) agar tercatat & bisa di-undo (Ctrl+Z/Y). ---
    get symbol() { return state.symbol(); }
    get tf() { return state.tf(); }
    get source() { return state.source(); }
    get barCount() { return state.barCount(); }
    get indVolume() { return state.indVolume(); }
    async init() {
        // DOM elements
        this.glCanvas = document.getElementById('glCanvas');
        this.ovCanvas = document.getElementById('ovCanvas');
        this.yCanvas = document.getElementById('yCanvas');
        this.xCanvas = document.getElementById('xCanvas');
        this.ovCtx = this.ovCanvas.getContext('2d');
        this.yCtx = this.yCanvas.getContext('2d');
        this.xCtx = this.xCanvas.getContext('2d');
        // TV-1: legend kiri-atas
        this.lgSymEl = document.getElementById('lgSym');
        this.lgOhlcEl = document.getElementById('lgOhlc');
        this.lgTpoRowEl = document.getElementById('lgTpoRow');
        this.lgTpoNameEl = document.getElementById('lgTpoName');
        this.lgLevelsEl = document.getElementById('lgLevels');
        this.tfGroupEl = document.getElementById('tfGroup');
        this.btnUndoEl = document.getElementById('btnUndo');
        this.btnRedoEl = document.getElementById('btnRedo');
        this.btnFullEl = document.getElementById('btnFull');
        this.hkMapEl = document.getElementById('hkMap');
        this.statusEl = document.getElementById('status');
        this.dotEl = document.getElementById('dot');
        this.btnFollowEl = document.getElementById('btnFollow');
        this.btnIndEl = document.getElementById('btnInd');
        this.indPanelEl = document.getElementById('indPanel');
        this.indTpoEl = document.getElementById('indTpo');
        this.indNpocEl = document.getElementById('indNpoc');
        this.indLettersEl = document.getElementById('indLetters');
        this.indNvaEl = document.getElementById('indNva');
        this.indNvaWrapEl = document.getElementById('indNvaWrap');
        this.btNvaEl = document.getElementById('btNva');
        try {
            this.tpo.setNPOC(localStorage.getItem('mcdash.chart.npoc') !== '0');
            this.tpo.setNVA(localStorage.getItem('mcdash.chart.nva') !== '0');
        }
        catch { /* ignore */ }
        this.indVolEl = document.getElementById('indVol');
        this.indNoteEl = document.getElementById('indNote');
        this.indTpoWrapEl = document.getElementById('indTpoWrap');
        this.indNpocWrapEl = document.getElementById('indNpocWrap');
        this.indLettersWrapEl = document.getElementById('indLettersWrap');
        this.indTpoGearEl = document.getElementById('indTpoGear');
        this.indTpoParamsEl = document.getElementById('indTpoParams');
        this.indVolGearEl = document.getElementById('indVolGear');
        this.indVolParamsEl = document.getElementById('indVolParams');
        this.segTpoProfileEl = document.getElementById('segTpoProfile');
        this.rgTpoWEl = document.getElementById('rgTpoW');
        this.rgTpoWvEl = document.getElementById('rgTpoWv');
        this.rgVolHEl = document.getElementById('rgVolH');
        this.rgVolHvEl = document.getElementById('rgVolHv');
        this.rgVolAEl = document.getElementById('rgVolA');
        this.rgVolAvEl = document.getElementById('rgVolAv');
        this.swVolUpEl = document.getElementById('swVolUp');
        this.swVolDownEl = document.getElementById('swVolDown');
        this.cntBtnEl = document.getElementById('cntBtn');
        this.cntBtnLabelEl = document.getElementById('cntBtnLabel');
        this.cntPanelEl = document.getElementById('cntPanel');
        this.segCntEl = document.getElementById('segCnt');
        this.cfgAutoHistEl = document.getElementById('cfgAutoHist');
        this.btnChartSetEl = document.getElementById('btnChartSet');
        this.chartPanelEl = document.getElementById('chartPanel');
        this.swCandleUpEl = document.getElementById('swCandleUp');
        this.swCandleDownEl = document.getElementById('swCandleDown');
        this.swLineColorEl = document.getElementById('swLineColor');
        this.chartStyleSelEl = document.getElementById('chartStyleSel');
        this.cfgStyleSelEl = document.getElementById('cfgStyleSel');
        this.segBodyEl = document.getElementById('segBody');
        this.cfgGridEl = document.getElementById('cfgGrid');
        this.cfgCountdownEl = document.getElementById('cfgCountdown');
        this.cfgResetEl = document.getElementById('cfgReset');
        this.objPanelEl = document.getElementById('objPanel');
        this.objTitleEl = document.getElementById('objTitle');
        this.objColorsEl = document.getElementById('objColors');
        this.objWidthEl = document.getElementById('objWidth');
        this.objDashEl = document.getElementById('objDash');
        this.objExtendBlockEl = document.getElementById('objExtendBlock');
        this.objExtendEl = document.getElementById('objExtend');
        this.objLockEl = document.getElementById('objLock');
        this.objDeleteEl = document.getElementById('objDelete');
        this.objTextBlockEl = document.getElementById('objTextBlock');
        this.objTextEl = document.getElementById('objText');
        this.objCoordsEl = document.getElementById('objCoords');
        this.objAsDefaultEl = document.getElementById('objAsDefault');
        this.btnExportEl = document.getElementById('btnExport');
        this.btnShortcutsEl = document.getElementById('btnShortcuts');
        this.shortcutsModalEl = document.getElementById('shortcutsModal');
        history.setOnChange(() => this.updateUndoRedoBtns());
        this.updateUndoRedoBtns();
        this.btnCloseShortcutsEl = document.getElementById('btnCloseShortcuts');
        this.gotoModalEl = document.getElementById('gotoModal');
        this.gotoInputEl = document.getElementById('gotoInput');
        this.srcSelEl = document.getElementById('srcSel');
        this.symBtnEl = document.getElementById('symBtn');
        this.symBtnEl?.addEventListener('click', () => this.openSearchModal());
        this.chartMainEl = document.getElementById('chartMain');
        this.btnClearDrawingsEl = document.getElementById('btnClearDrawings');
        this.btnDeleteSelectedEl = document.getElementById('btnDeleteSelected');
        this.btnObjTreeEl = document.getElementById('btnObjTree');
        this.objTreePanelEl = document.getElementById('objTreePanel');
        this.objTreeListEl = document.getElementById('objTreeList');
        this.floatBarEl = document.getElementById('floatBar');
        this.fbColorDotEl = document.getElementById('fbColorDot');
        this.btnStayEl = document.getElementById('btnStay');
        this.btnDrawMoreEl = document.getElementById('btnDrawMore');
        this.dtMoreMenuEl = document.getElementById('dtMoreMenu');
        this.btnDrawColorEl = document.getElementById('btnDrawColor');
        this.dtColorDotEl = document.getElementById('dtColorDot');
        // Bottom toolbar (gaya DeepChart: radio TPO + nPOC/Huruf/Volume + switch Live)
        this.btHintEl = document.getElementById('btHint');
        this.btNpocEl = document.getElementById('btNpoc');
        this.btLettersEl = document.getElementById('btLetters');
        this.btVolEl = document.getElementById('btVol');
        this.btLiveEl = document.getElementById('btLive');
        // Drawing storage & interaction
        this.drawingStore.loadFromStorage(this.symbol);
        // TV-4: preset gaya per tool + mode magnet tersimpan
        this.drawingStore.loadPresets();
        try {
            const m = localStorage.getItem('mcdash.drawing.magnet');
            if (m === 'weak' || m === 'strong' || m === 'off')
                state.magnetMode.set(m);
        }
        catch { /* abaikan */ }
        this.bindDrawingUI();
        this.bindObjectTree();
        this.bindFloatBar();
        this.bindDrawingMouse();
        this.bindDrawingTouch();
        this.ctxMenu = new ContextMenu();
        this.bindContextMenus();
        // WebGL context first (with Canvas 2D fallback support)
        try {
            this.glCtx = initGL(this.glCanvas);
            this.hasWebGL = true;
        }
        catch (err) {
            console.warn('WebGL2 not available, falling back to Canvas 2D renderer:', err);
            this.glCtx = null;
            this.hasWebGL = false;
        }
        // Size canvases (after glCtx is ready)
        this.resize();
        window.addEventListener('resize', () => { this.resize(); this.markDirty(); });
        // Dropdown sumber data (main / binance / tradingview)
        if (this.srcSelEl) {
            this.srcSelEl.addEventListener('change', () => {
                this.switchSource(this.srcSelEl.value);
            });
        }
        // Panel pengaturan jumlah bar (gaya DeepChart: klik pill → panel settingan,
        // bukan dropdown polos). History lebih lama diambil otomatis saat pan kiri (lazy-load)
        // bila opsi "History otomatis" aktif di panel ini.
        try {
            const saved = parseInt(localStorage.getItem('mcdash.chart.count') || '', 10);
            if ([500, 2000, 20000].includes(saved))
                state.barCount.set(saved); // init: set langsung (sebelum registerAllActions)
        }
        catch { /* ignore */ }
        this.updateCntUI();
        if (this.cntBtnEl) {
            this.cntBtnEl.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleSettingsTab('data');
            });
        }
        this.bindSegmented(this.segCntEl, () => String(this.barCount), (v) => {
            const n = parseInt(v, 10);
            if ([500, 2000, 20000].includes(n)) {
                dispatch('chart.setBarCount', { n }, { record: false });
            }
        });
        if (this.cfgAutoHistEl) {
            this.cfgAutoHistEl.checked = settings.data.autoHistory;
            this.cfgAutoHistEl.addEventListener('change', () => {
                dispatch('chart.setSetting', { key: 'autoHistory', value: this.cfgAutoHistEl.checked }, { record: false });
            });
        }
        // Volume ON/OFF dipertahankan antar sesi; OFF → panel volume hilang total
        // (volFrac 0: candle memakai tinggi chart penuh, tanpa garis separator).
        try {
            state.indVolume.set(localStorage.getItem('mcdash.chart.vol') !== '0');
        }
        catch { /* ignore */ }
        this.applyVolumeFrac();
        // Klik di luar panel → tutup semua popover pengaturan (kecuali objPanel yang
        // mengikuti seleksi objek drawing).
        document.addEventListener('mousedown', (e) => {
            const t = e.target;
            const pairs = [
                [this.cntPanelEl, this.cntBtnEl],
                [this.chartPanelEl, this.btnChartSetEl],
                [this.indPanelEl, this.btnIndEl],
            ];
            for (const [p, b] of pairs) {
                if (p?.classList.contains('open') && !p.contains(t) && !(b?.contains(t))) {
                    p.classList.remove('open');
                }
            }
        });
        // Client
        this.client = new ChartClient((bars) => { this.bars.load(bars); this.fitAndRender(); }, (price, wall) => {
            if (this.source !== 'main' || !this.bufReady)
                return; // harga tick WS hanya berlaku utk sumber utama
            // Bila periode bar berikutnya sudah mulai, jangan rusak high/low bar lama; bar barunya menyusul.
            if (wall <= 0 || wall < this.bars.lastTime() + this.tf * 60)
                this.bars.updateLast(price);
            this.updatePrice(price);
            this.markDirty();
        }, (connected) => { this.dotEl.className = connected ? 'ok' : ''; }, () => { this.refreshTpo(); }, (src, tf, full, frameBars) => {
            // Frame live dari feed sumber alternatif
            if (src !== this.source || tf !== this.tf)
                return;
            if (src === 'main') {
                if (full) {
                    this.reloadKeepView();
                    return;
                } // riwayat sumber utama dimuat ulang di server
                this.applyLiveBars(frameBars);
                return;
            }
            if (full) {
                const wasEmpty = this.bars.len === 0;
                if (!wasEmpty && frameBars.length < this.bars.len) {
                    // Frame "full" hanya tail 150 bar. Buffer lokal berisi history lebih banyak (hasil
                    // fetch REST / lazy-load, termasuk bar lama yang server pertahankan) — jangan ditimpa;
                    // muat ulang penuh agar bar terbaru fresh tanpa memangkas history yang sudah dimuat.
                    this.reloadKeepView();
                    return;
                }
                this.bars.load(frameBars);
                this.bufReady = true;
                this.noMoreHistory = false;
                if (this.openPrice === 0 && frameBars.length > 0)
                    this.openPrice = frameBars[0].o;
                if (wasEmpty)
                    this.fitAndRender();
            }
            else {
                this.applyLiveBars(frameBars);
            }
            this.markDirty();
        }, () => { this.reloadKeepView(); this.refreshTpo(); });
        // TV-0: daftarkan registry aksi + efek (signal state -> objek live/renderer)
        state.tpoProfile.set(this.tpo.activeTag);
        state.showNPOC.set(this.tpo.showNPOC);
        state.showNVA.set(this.tpo.showNVA);
        state.showLetters.set(this.tpo.showLetters);
        state.settings.set({ ...settings.data });
        registerAllActions(this.buildApi());
        this.installEffects();
        // PanZoom kini hanya menerjemahkan gesture menjadi ViewIntent; semua mutasi
        // viewport lewat dispatch('view.*') agar tercatat di riwayat undo.
        this.panzoom = new PanZoom(document.getElementById('chartMain'), document.getElementById('yAxis'), document.getElementById('xAxis'), this.vp, {
            onIntent: (intent) => this.onViewIntent(intent),
            onGestureBegin: () => beginGroup('gesture', 'Gesture chart'),
            onGestureEnd: () => endGroup('gesture'),
            onCrosshair: (x, y) => { this.crosshair.update(x, y); this.updateLegend(); this.markDirty(); },
            onCrosshairLeave: () => { this.crosshair.hide(); this.updateLegend(); this.markDirty(); },
            isInteracting: () => this.isInteractingWithDrawing(),
            onResetView: () => this.resetToLive(),
        });
        // Live bar timer tick every second for Y-axis countdown
        setInterval(() => {
            if (this.bars.len > 0)
                this.markDirty();
        }, 1000);
        // Reset view / auto-follow button
        if (this.btnFollowEl) {
            this.btnFollowEl.addEventListener('click', () => this.resetToLive());
        }
        // Panel Indikator (TPO + parameter, Volume + parameter), Panel Pengaturan Chart,
        // dan panel pengaturan objek drawing — gaya DeepChart: tiap fitur punya panel settingan.
        this.bindIndicatorPanel();
        this.bindChartSettingsPanel();
        this.bindObjectPanel();
        this.syncIndicatorPanel();
        // Export screenshot
        if (this.btnExportEl) {
            this.btnExportEl.addEventListener('click', () => this.exportPNG());
        }
        // Shortcuts modal
        if (this.btnShortcutsEl && this.shortcutsModalEl) {
            this.btnShortcutsEl.addEventListener('click', () => {
                this.shortcutsModalEl.classList.add('open');
                // TV-1: tampilkan pemetaan hotkey lama→baru pada pembukaan pertama setelah update
                try {
                    if (this.hkMapEl && !localStorage.getItem('mcdash.tv1.hkmap.v1')) {
                        this.hkMapEl.classList.add('show');
                        localStorage.setItem('mcdash.tv1.hkmap.v1', '1');
                    }
                }
                catch { /* ignore */ }
            });
            if (this.btnCloseShortcutsEl) {
                this.btnCloseShortcutsEl.addEventListener('click', () => {
                    this.shortcutsModalEl.classList.remove('open');
                });
            }
            this.shortcutsModalEl.addEventListener('click', (e) => {
                if (e.target === this.shortcutsModalEl) {
                    this.shortcutsModalEl.classList.remove('open');
                }
            });
        }
        // Porting TV: dialog pengaturan ber-tab (panel lama dipindahkan ke dalam tab) + quick search Ctrl+K
        this.settingsModalEl = document.getElementById('settingsModal');
        this.setBodyEl = document.getElementById('setBody');
        this.setSrcSelEl = document.getElementById('setSrcSel');
        this.scAutoFitEl = document.getElementById('scAutoFit');
        this.scLogEl = document.getElementById('scLog');
        this.scInvertEl = document.getElementById('scInvert');
        this.scLockEl = document.getElementById('scLock');
        this.symInfoEl = document.getElementById('symInfo');
        this.searchModalEl = document.getElementById('searchModal');
        this.searchInputEl = document.getElementById('searchInput');
        this.searchListEl = document.getElementById('searchList');
        if (this.setBodyEl) {
            for (const p of [document.getElementById('tabSymbol'), document.getElementById('tabScales'),
                this.cntPanelEl, this.chartPanelEl, this.indPanelEl, this.objPanelEl]) {
                if (p) {
                    p.classList.add('cfg-tab');
                    this.setBodyEl.appendChild(p);
                }
            }
        }
        this.bindSettingsDialog();
        this.bindSearchModal();
        // TV-1: grup tombol timeframe ala TV + aksi top bar (undo/redo/fullscreen) + legend + bottom toolbar
        this.bindTfGroup();
        this.bindTopActions();
        this.bindLegend();
        this.bindBottomToolbar();
        // TV-2: dialog go-to-date
        this.bindGoToDialog();
        // Keyboard shortcuts
        this.bindKeyboard();
        // Start render loop immediately
        this.renderLoop();
        // Connect WebSocket for live ticks
        this.client.connect();
        // Muat pilihan sumber data (restorasi pilihan terakhir via localStorage)
        this.loadSourceOptions();
        // Feed sumber alternatif tetap hidup: refresh permintaan tiap 4 menit
        setInterval(() => {
            if (this.source !== 'main')
                this.client.fetchBars(this.tf, 10).catch(() => { });
        }, 4 * 60 * 1000);
        // Fetch initial data with auto-retry
        const loadData = async () => {
            this.refreshTpo();
            await this.refetchBars();
        };
        await loadData();
    }
    // ------------------------------------------------------------ data live
    /** Bar live (baru / berubah) dari server: gabungkan ke buffer, chart ikut bergeser bila Live aktif. */
    applyLiveBars(frameBars) {
        if (!this.bufReady || this.bars.len === 0)
            return;
        for (const b of frameBars) {
            if (b.t >= this.bars.t[0])
                this.bars.upsert(b);
        }
        this.updatePrice(this.bars.lastPrice());
        this.markDirty();
    }
    /** Muat ulang bar tanpa mengubah posisi pandangan (riwayat server berubah / sambungan pulih). */
    async reloadKeepView() {
        if (!this.bufReady || this.reloading || this.bars.len === 0)
            return;
        this.reloading = true;
        const tf = this.tf, src = this.source, seq = this.refetchSeq;
        try {
            const fresh = await this.client.fetchBars(tf, Math.max(this.barCount, Math.min(this.bars.len, 50000)));
            if (fresh.length === 0 || tf !== this.tf || src !== this.source || seq !== this.refetchSeq)
                return;
            const span = this.vp.xMax - this.vp.xMin;
            const anchor = Math.max(0, Math.min(this.bars.len - 1, Math.round(this.vp.xMax)));
            const anchorT = this.bars.t[anchor], offset = this.vp.xMax - anchor;
            this.bars.load(fresh);
            this.noMoreHistory = false;
            const newXMax = this.bars.lowerBound(anchorT) + offset;
            dispatch('view.setRange', { xMin: newXMax - span, xMax: newXMax }, { record: false });
            this.updatePrice(this.bars.lastPrice());
        }
        catch { /* dicoba lagi pada frame/sambungan berikutnya */ }
        finally {
            this.reloading = false;
        }
    }
    /** Ambil TPO profil aktif. Satu permintaan pada satu waktu; hanya periode terbaru yang diunduh ulang. */
    async refreshTpo() {
        if (this.tpoBusy) {
            this.tpoAgain = true;
            return;
        }
        this.tpoBusy = true;
        try {
            do {
                this.tpoAgain = false;
                const tag = this.tpo.activeTag;
                if (!tag || this.source !== 'main')
                    break;
                const data = await this.client.fetchTpo(tag, this.tpo.since(tag));
                if (!this.tpo.merge(tag, data))
                    this.tpo.merge(tag, await this.client.fetchTpo(tag));
                this.markDirty();
                await new Promise(r => setTimeout(r, 500)); // batasi frekuensi
            } while (this.tpoAgain);
        }
        catch { /* dicoba lagi pada pembaruan berikutnya */ }
        finally {
            this.tpoBusy = false;
        }
    }
    // ------------------------------------------------------------ sumber data alternatif
    /** Muat daftar sumber dari server; kembalikan pilihan tersimpan bila masih tersedia. */
    async loadSourceOptions() {
        const sel = this.srcSelEl;
        if (!sel)
            return;
        try {
            const info = await this.client.fetchInfo();
            this.srcInfo = info;
            sel.innerHTML = '';
            if (this.setSrcSelEl)
                this.setSrcSelEl.innerHTML = '';
            for (const opt of info.options) {
                const o = document.createElement('option');
                o.value = opt.id;
                o.textContent = opt.label;
                sel.appendChild(o);
                if (this.setSrcSelEl) {
                    const o2 = document.createElement('option');
                    o2.value = opt.id;
                    o2.textContent = opt.label;
                    this.setSrcSelEl.appendChild(o2);
                }
            }
            let saved = null;
            try {
                saved = localStorage.getItem('mcdash.chart.src');
            }
            catch { /* ignore */ }
            this.updateSymbolForSource('main');
            if (saved && saved !== 'main' && info.options.some(o => o.id === saved)) {
                sel.value = saved;
                this.switchSource(saved);
            }
        }
        catch { /* server belum siap; dropdown tetap default */ }
    }
    srcLabel(src) {
        const opt = this.srcInfo?.options.find(o => o.id === src);
        return opt?.label ?? (src === 'binance' ? 'Binance' : src === 'tv' ? 'TradingView' : 'Sumber utama');
    }
    /** Simbol aktual sumber aktif (mis. OANDA:XAUUSD / XAUUSDT) — dipakai judul kiri atas,
     *  watermark, export PNG, dan kunci penyimpanan drawing. */
    updateSymbolForSource(src) {
        const opt = this.srcInfo?.options.find(o => o.id === src);
        if (opt?.symbol)
            this.setSymbol(opt.symbol);
    }
    /** Ganti simbol tampilan; migrasi drawing lama (era simbol statis XAUUSDT) sekali saja.
     *  Simbol tampil di legend kiri-atas (TV-1, lihat updateLegend). */
    setSymbol(sym) {
        if (!sym)
            return;
        try {
            const key = `mcdash_chart_drawings_${sym.toUpperCase()}`;
            if (!localStorage.getItem(key)) {
                const legacy = localStorage.getItem('mcdash_chart_drawings_XAUUSDT');
                if (legacy)
                    localStorage.setItem(key, legacy);
            }
        }
        catch { /* ignore */ }
        dispatch('chart.setSymbol', { sym }, { record: false });
    }
    /** Buka/tutup popover panel pengaturan — diposisikan di bawah tombol pemantiknya,
     *  dan menutup popover lain agar hanya satu yang terbuka (kecuali objPanel yang
     *  mengikuti seleksi objek drawing). */
    togglePanel(panel, anchorBtn, open) {
        if (!panel)
            return;
        const willOpen = open ?? !panel.classList.contains('open');
        if (willOpen) {
            for (const p of [this.cntPanelEl, this.chartPanelEl, this.indPanelEl]) {
                if (p && p !== panel)
                    p.classList.remove('open');
            }
            if (anchorBtn) {
                const r = anchorBtn.getBoundingClientRect();
                panel.style.top = `${r.bottom + 6}px`;
                const width = 268;
                const rightSpace = Math.max(8, window.innerWidth - r.right);
                panel.style.right = `${Math.min(rightSpace, Math.max(8, window.innerWidth - width - 8))}px`;
                panel.style.left = 'auto';
            }
        }
        panel.classList.toggle('open', willOpen);
    }
    toggleIndicatorPanel(open) {
        this.toggleSettingsTab('indicators', open);
    }
    toggleChartPanel(open) {
        this.toggleSettingsTab('appearance', open);
    }
    /** Porting TV: dialog pengaturan ber-tab — satu modal untuk semua panel (Simbol/Tampilan/Skala/Data/Indikator/Objek). */
    toggleSettingsTab(tab, open) {
        if (!this.settingsModalEl)
            return;
        const willOpen = open ?? !(this.settingsModalEl.classList.contains('open') && this.currentSetTab === tab);
        if (willOpen)
            this.showSettingsTab(tab);
        else
            this.settingsModalEl.classList.remove('open');
    }
    currentSetTab = 'appearance';
    showSettingsTab(tab) {
        if (!this.settingsModalEl)
            return;
        this.currentSetTab = tab;
        this.settingsModalEl.classList.add('open');
        const map = {
            symbol: document.getElementById('tabSymbol'),
            scales: document.getElementById('tabScales'),
            data: this.cntPanelEl,
            appearance: this.chartPanelEl,
            indicators: this.indPanelEl,
            object: this.objPanelEl,
        };
        for (const [k, el] of Object.entries(map))
            el?.classList.toggle('hidden', k !== tab);
        this.settingsModalEl.querySelectorAll('.set-tabs button[data-tab]').forEach((b) => {
            b.classList.toggle('on', b.dataset['tab'] === tab);
        });
        if (tab === 'appearance' || tab === 'data') {
            this.syncSettingsUI();
            this.updateCntUI();
        }
        if (tab === 'indicators')
            this.syncIndicatorPanel();
        if (tab === 'object')
            this.syncObjectPanel();
        if (tab === 'scales')
            this.syncScalesTab();
        if (tab === 'symbol')
            this.syncSymbolTab();
    }
    syncScalesTab() {
        if (this.scAutoFitEl)
            this.scAutoFitEl.checked = this.vp.autoFitY;
        if (this.scLogEl)
            this.scLogEl.checked = state.priceLog();
        if (this.scInvertEl)
            this.scInvertEl.checked = state.priceInvert();
        if (this.scLockEl)
            this.scLockEl.checked = state.priceLocked();
    }
    syncSymbolTab() {
        if (this.symInfoEl) {
            this.symInfoEl.textContent = `${state.symbol()} · ${this.srcLabel(state.source())} · tick ${this.tickSize} · bar ${this.bars.len}`;
        }
        if (this.setSrcSelEl)
            this.setSrcSelEl.value = state.source();
    }
    bindSettingsDialog() {
        const modal = this.settingsModalEl;
        if (!modal)
            return;
        modal.querySelectorAll('.set-tabs button[data-tab]').forEach((b) => {
            b.addEventListener('click', () => this.showSettingsTab(b.dataset['tab'] || 'appearance'));
        });
        document.getElementById('settingsClose')?.addEventListener('click', () => modal.classList.remove('open'));
        modal.addEventListener('click', (e) => { if (e.target === modal)
            modal.classList.remove('open'); });
        if (this.setSrcSelEl) {
            this.setSrcSelEl.addEventListener('change', () => {
                const v = this.setSrcSelEl.value;
                if (this.srcSelEl)
                    this.srcSelEl.value = v;
                this.switchSource(v);
            });
        }
        this.scAutoFitEl?.addEventListener('change', () => dispatch('view.setAutoFitY', { on: this.scAutoFitEl.checked }, { record: false }));
        this.scLogEl?.addEventListener('change', () => dispatch('view.setPriceMode', { log: this.scLogEl.checked }, { record: false }));
        this.scInvertEl?.addEventListener('change', () => dispatch('view.setPriceMode', { invert: this.scInvertEl.checked }, { record: false }));
        this.scLockEl?.addEventListener('change', () => dispatch('view.setPriceMode', { locked: this.scLockEl.checked }, { record: false }));
    }
    /** Porting TV: quick search simbol/sumber — Ctrl+K (atau klik dua kali dropdown sumber). */
    openSearchModal() {
        const modal = this.searchModalEl;
        if (!modal || !this.searchInputEl || !this.searchListEl)
            return;
        modal.classList.add('open');
        this.searchInputEl.value = '';
        this.renderSearchList('');
        setTimeout(() => this.searchInputEl.focus(), 0);
    }
    renderSearchList(q) {
        const list = this.searchListEl;
        if (!list)
            return;
        list.innerHTML = '';
        const opts = this.srcInfo?.options ?? [];
        const ql = q.trim().toLowerCase();
        const hits = opts.filter((o) => !ql || o.label.toLowerCase().includes(ql) || (o.symbol ?? '').toLowerCase().includes(ql));
        for (const o of hits.slice(0, 30)) {
            const row = document.createElement('div');
            row.className = 'sr-row';
            const b = document.createElement('b');
            b.textContent = o.label;
            const sp = document.createElement('span');
            sp.textContent = o.symbol ?? '';
            row.appendChild(b);
            row.appendChild(sp);
            row.addEventListener('click', () => {
                this.searchModalEl?.classList.remove('open');
                if (o.id !== state.source()) {
                    if (this.srcSelEl)
                        this.srcSelEl.value = o.id;
                    if (this.setSrcSelEl)
                        this.setSrcSelEl.value = o.id;
                    this.switchSource(o.id);
                }
                else if (o.symbol) {
                    this.setSymbol(o.symbol);
                }
            });
            list.appendChild(row);
        }
        if (!hits.length) {
            const em = document.createElement('div');
            em.className = 'ot-empty';
            em.textContent = 'Tidak ada hasil';
            list.appendChild(em);
        }
    }
    bindSearchModal() {
        const modal = this.searchModalEl;
        if (!modal || !this.searchInputEl || !this.searchListEl)
            return;
        this.searchInputEl.addEventListener('input', () => this.renderSearchList(this.searchInputEl.value));
        this.searchInputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const first = this.searchListEl.querySelector('.sr-row');
                first?.click();
            }
            else if (e.key === 'Escape') {
                e.stopPropagation();
                modal.classList.remove('open');
            }
        });
        modal.addEventListener('click', (e) => { if (e.target === modal)
            modal.classList.remove('open'); });
        // klik dua kali pada dropdown sumber = buka quick search (ala TV klik nama simbol)
        this.srcSelEl?.addEventListener('dblclick', () => this.openSearchModal());
    }
    closeAllPopovers() {
        for (const p of [this.cntPanelEl, this.chartPanelEl, this.indPanelEl])
            p?.classList.remove('open');
    }
    anyPopoverOpen() {
        return !!(this.cntPanelEl?.classList.contains('open')
            || this.chartPanelEl?.classList.contains('open')
            || this.indPanelEl?.classList.contains('open'));
    }
    /** Bind kontrol segmented (.cfg-seg): klik tombol → setVal + tanda aktif 'on'. */
    bindSegmented(seg, getVal, setVal) {
        if (!seg)
            return;
        seg.addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (!btn || !seg.contains(btn))
                return;
            setVal(btn.dataset['val'] ?? '');
            this.syncSegmented(seg, getVal());
        });
        this.syncSegmented(seg, getVal());
    }
    syncSegmented(seg, val) {
        if (!seg)
            return;
        seg.querySelectorAll('button').forEach(btn => {
            btn.classList.toggle('on', btn.dataset['val'] === val);
        });
    }
    /** Bangun deretan swatch warna (.cfg-sw) dari daftar warna standar. */
    buildSwatches(container, getVal, setVal) {
        if (!container)
            return;
        container.innerHTML = '';
        for (const c of this.SWATCH_COLORS) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'sw';
            b.style.background = c;
            b.title = c;
            b.addEventListener('click', () => {
                setVal(c);
                this.syncSwatches(container, getVal());
            });
            container.appendChild(b);
        }
        this.syncSwatches(container, getVal());
    }
    syncSwatches(container, val) {
        if (!container)
            return;
        container.querySelectorAll('.sw').forEach(btn => {
            btn.classList.toggle('on', btn.title.toLowerCase() === val.toLowerCase());
        });
    }
    /** Label pill jumlah bar di header + segmented di panel Data & History. */
    updateCntUI() {
        if (this.cntBtnLabelEl) {
            this.cntBtnLabelEl.textContent = `${this.barCount.toLocaleString('id-ID')} bar`;
        }
        this.syncSegmented(this.segCntEl, String(this.barCount));
    }
    /** Volume ON/OFF — OFF berarti panel volume hilang TOTAL dari chart. */
    setVolume(on) {
        dispatch('chart.setVolume', { on }, { record: false });
        this.syncIndicatorPanel();
    }
    /** volFrac viewport: 0 saat volume OFF (chart penuh), sebaliknya tinggi dari settings. */
    applyVolumeFrac() {
        this.vp.volFrac = this.indVolume ? settings.data.volumeHeight : 0;
    }
    bindIndicatorPanel() {
        if (this.btnIndEl) {
            this.btnIndEl.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleSettingsTab('indicators');
            });
        }
        // Gear: buka/tutup bagian parameter per indikator (gaya panel settings DeepChart)
        if (this.indTpoGearEl) {
            this.indTpoGearEl.addEventListener('click', (e) => {
                e.stopPropagation();
                this.indTpoParamsEl?.classList.toggle('open');
                this.indTpoGearEl.classList.toggle('on');
            });
        }
        if (this.indVolGearEl) {
            this.indVolGearEl.addEventListener('click', (e) => {
                e.stopPropagation();
                this.indVolParamsEl?.classList.toggle('open');
                this.indVolGearEl.classList.toggle('on');
            });
        }
        if (this.indTpoEl) {
            this.indTpoEl.addEventListener('change', () => {
                if (this.source !== 'main') {
                    this.syncIndicatorPanel();
                    return;
                }
                dispatch('chart.setTpoProfile', { tag: this.indTpoEl.checked ? this.tpoLastProfile : null }, { record: false });
            });
        }
        // Profil TPO via segmented S/D/W/M
        this.bindSegmented(this.segTpoProfileEl, () => (this.tpo.activeTag ?? this.tpoLastProfile ?? 'S'), (v) => {
            if (this.source !== 'main')
                return;
            this.tpoLastProfile = v;
            dispatch('chart.setTpoProfile', { tag: v }, { record: false });
        });
        if (this.indNpocEl) {
            this.indNpocEl.addEventListener('change', () => {
                if (this.source !== 'main') {
                    this.syncIndicatorPanel();
                    return;
                }
                dispatch('chart.setTpoFlag', { key: 'npoc', on: this.indNpocEl.checked }, { record: false });
            });
        }
        if (this.indNvaEl) {
            this.indNvaEl.addEventListener('change', () => {
                if (this.source !== 'main') {
                    this.syncIndicatorPanel();
                    return;
                }
                dispatch('chart.setTpoFlag', { key: 'nva', on: this.indNvaEl.checked }, { record: false });
            });
        }
        if (this.indLettersEl) {
            this.indLettersEl.addEventListener('change', () => {
                if (this.source !== 'main') {
                    this.syncIndicatorPanel();
                    return;
                }
                dispatch('chart.setTpoFlag', { key: 'letters', on: this.indLettersEl.checked }, { record: false });
            });
        }
        if (this.indVolEl) {
            this.indVolEl.addEventListener('change', () => {
                this.setVolume(this.indVolEl.checked);
            });
        }
        // Parameter TPO: lebar histogram
        if (this.rgTpoWEl) {
            this.rgTpoWEl.addEventListener('input', () => {
                if (this.rgTpoWvEl)
                    this.rgTpoWvEl.textContent = `${this.rgTpoWEl.value}%`;
                dispatch('chart.setSetting', { key: 'tpoWidth', value: parseInt(this.rgTpoWEl.value, 10) / 100 }, { record: false });
            });
        }
        // Parameter Volume: tinggi panel, opasitas, warna
        if (this.rgVolHEl) {
            this.rgVolHEl.addEventListener('input', () => {
                if (this.rgVolHvEl)
                    this.rgVolHvEl.textContent = `${this.rgVolHEl.value}%`;
                dispatch('chart.setSetting', { key: 'volumeHeight', value: parseInt(this.rgVolHEl.value, 10) / 100 }, { record: false });
            });
        }
        if (this.rgVolAEl) {
            this.rgVolAEl.addEventListener('input', () => {
                if (this.rgVolAvEl)
                    this.rgVolAvEl.textContent = `${this.rgVolAEl.value}%`;
                dispatch('chart.setSetting', { key: 'volumeAlpha', value: parseInt(this.rgVolAEl.value, 10) / 100 }, { record: false });
            });
        }
        this.buildSwatches(this.swVolUpEl, () => settings.data.volumeUp, (c) => {
            dispatch('chart.setSetting', { key: 'volumeUp', value: c }, { record: false });
        });
        this.buildSwatches(this.swVolDownEl, () => settings.data.volumeDown, (c) => {
            dispatch('chart.setSetting', { key: 'volumeDown', value: c }, { record: false });
        });
    }
    /** Panel Pengaturan Chart & Candle (gear di toolbar — Shortcut S). */
    bindChartSettingsPanel() {
        if (this.btnChartSetEl) {
            this.btnChartSetEl.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleSettingsTab('appearance');
            });
        }
        this.buildSwatches(this.swCandleUpEl, () => settings.data.candleUp, (c) => {
            dispatch('chart.setSetting', { key: 'candleUp', value: c }, { record: false });
        });
        this.buildSwatches(this.swCandleDownEl, () => settings.data.candleDown, (c) => {
            dispatch('chart.setSetting', { key: 'candleDown', value: c }, { record: false });
        });
        this.buildSwatches(this.swLineColorEl, () => settings.data.lineColor, (c) => {
            dispatch('chart.setSetting', { key: 'lineColor', value: c }, { record: false });
        });
        const onStyle = (v) => {
            dispatch('chart.setSetting', { key: 'chartStyle', value: v }, { record: false });
        };
        this.chartStyleSelEl?.addEventListener('change', () => { if (this.chartStyleSelEl)
            onStyle(this.chartStyleSelEl.value); });
        this.cfgStyleSelEl?.addEventListener('change', () => { if (this.cfgStyleSelEl)
            onStyle(this.cfgStyleSelEl.value); });
        this.bindSegmented(this.segBodyEl, () => String(settings.data.bodyWidth), (v) => {
            const n = parseFloat(v);
            if (!isNaN(n)) {
                dispatch('chart.setSetting', { key: 'bodyWidth', value: n }, { record: false });
            }
        });
        if (this.cfgGridEl) {
            this.cfgGridEl.checked = settings.data.showGrid;
            this.cfgGridEl.addEventListener('change', () => {
                dispatch('chart.setSetting', { key: 'showGrid', value: this.cfgGridEl.checked }, { record: false });
            });
        }
        if (this.cfgCountdownEl) {
            this.cfgCountdownEl.checked = settings.data.showCountdown;
            this.cfgCountdownEl.addEventListener('change', () => {
                dispatch('chart.setSetting', { key: 'showCountdown', value: this.cfgCountdownEl.checked }, { record: false });
            });
        }
        if (this.cfgResetEl) {
            this.cfgResetEl.addEventListener('click', () => {
                dispatch('chart.resetSettings', {}, { record: false });
            });
        }
    }
    /** Sinkronkan semua kontrol yang dibawa settings (chart, volume, TPO, auto-history). */
    syncSettingsUI() {
        this.syncSwatches(this.swCandleUpEl, settings.data.candleUp);
        this.syncSwatches(this.swCandleDownEl, settings.data.candleDown);
        this.syncSwatches(this.swLineColorEl, settings.data.lineColor);
        if (this.chartStyleSelEl)
            this.chartStyleSelEl.value = settings.data.chartStyle;
        if (this.cfgStyleSelEl)
            this.cfgStyleSelEl.value = settings.data.chartStyle;
        this.syncSegmented(this.segBodyEl, String(settings.data.bodyWidth));
        if (this.cfgGridEl)
            this.cfgGridEl.checked = settings.data.showGrid;
        if (this.cfgCountdownEl)
            this.cfgCountdownEl.checked = settings.data.showCountdown;
        if (this.cfgAutoHistEl)
            this.cfgAutoHistEl.checked = settings.data.autoHistory;
        if (this.rgTpoWEl) {
            this.rgTpoWEl.value = String(Math.round(settings.data.tpoWidth * 100));
            if (this.rgTpoWvEl)
                this.rgTpoWvEl.textContent = `${Math.round(settings.data.tpoWidth * 100)}%`;
        }
        if (this.rgVolHEl) {
            this.rgVolHEl.value = String(Math.round(settings.data.volumeHeight * 100));
            if (this.rgVolHvEl)
                this.rgVolHvEl.textContent = `${Math.round(settings.data.volumeHeight * 100)}%`;
        }
        if (this.rgVolAEl) {
            this.rgVolAEl.value = String(Math.round(settings.data.volumeAlpha * 100));
            if (this.rgVolAvEl)
                this.rgVolAvEl.textContent = `${Math.round(settings.data.volumeAlpha * 100)}%`;
        }
        this.syncSwatches(this.swVolUpEl, settings.data.volumeUp);
        this.syncSwatches(this.swVolDownEl, settings.data.volumeDown);
    }
    /** Sinkronkan isi panel Indikator dengan state renderer (TPO/nPOC/huruf/volume). */
    syncIndicatorPanel() {
        try {
            localStorage.setItem('mcdash.chart.npoc', this.tpo.showNPOC ? '1' : '0');
            localStorage.setItem('mcdash.chart.nva', this.tpo.showNVA ? '1' : '0');
        }
        catch { /* ignore */ }
        this.refreshTpo(); // profil aktif bisa baru berganti
        const tpoOn = this.tpo.activeTag !== null;
        if (tpoOn)
            this.tpoLastProfile = this.tpo.activeTag;
        if (this.indTpoEl)
            this.indTpoEl.checked = tpoOn;
        this.syncSegmented(this.segTpoProfileEl, this.tpo.activeTag ?? this.tpoLastProfile);
        if (this.indNpocEl)
            this.indNpocEl.checked = this.tpo.showNPOC;
        if (this.indNvaEl)
            this.indNvaEl.checked = this.tpo.showNVA;
        if (this.indLettersEl)
            this.indLettersEl.checked = this.tpo.showLetters;
        if (this.indVolEl)
            this.indVolEl.checked = this.indVolume;
        const ext = this.source !== 'main';
        for (const el of [this.indTpoWrapEl, this.indNpocWrapEl, this.indNvaWrapEl, this.indLettersWrapEl]) {
            el?.classList.toggle('off', ext);
        }
        if (this.indTpoEl)
            this.indTpoEl.disabled = ext;
        if (this.indTpoGearEl)
            this.indTpoGearEl.disabled = ext;
        if (this.indNpocEl)
            this.indNpocEl.disabled = ext;
        if (this.indNvaEl)
            this.indNvaEl.disabled = ext;
        if (this.indLettersEl)
            this.indLettersEl.disabled = ext;
        this.segTpoProfileEl?.querySelectorAll('button').forEach(b => {
            b.disabled = ext;
        });
        if (this.rgTpoWEl)
            this.rgTpoWEl.disabled = ext;
        if (this.indNoteEl) {
            this.indNoteEl.textContent = ext
                ? 'TPO hanya dihitung untuk sumber utama.'
                : 'TPO, nPOC & nVA dihitung dari sumber utama.';
        }
        this.syncSettingsUI();
        this.syncBottomToolbar();
    }
    /** Binding bottom toolbar (gaya DeepChart): radio profil TPO + nPOC/Huruf/Volume + switch Live. */
    bindBottomToolbar() {
        document.querySelectorAll('.btg[data-btpo]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (this.source !== 'main')
                    return; // TPO hanya utk sumber utama
                const tag = btn.dataset['btpo'];
                // klik aktif = OFF
                dispatch('chart.setTpoProfile', { tag: this.tpo.activeTag === tag ? null : tag }, { record: false });
            });
        });
        if (this.btNpocEl) {
            this.btNpocEl.addEventListener('click', () => {
                if (this.source !== 'main')
                    return;
                dispatch('chart.setTpoFlag', { key: 'npoc', on: !state.showNPOC() }, { record: false });
            });
        }
        if (this.btNvaEl) {
            this.btNvaEl.addEventListener('click', () => {
                if (this.source !== 'main')
                    return;
                dispatch('chart.setTpoFlag', { key: 'nva', on: !state.showNVA() }, { record: false });
            });
        }
        if (this.btLettersEl) {
            this.btLettersEl.addEventListener('click', () => {
                if (this.source !== 'main')
                    return;
                dispatch('chart.setTpoFlag', { key: 'letters', on: !state.showLetters() }, { record: false });
            });
        }
        if (this.btVolEl) {
            this.btVolEl.addEventListener('click', () => {
                this.setVolume(!this.indVolume);
            });
        }
        if (this.btLiveEl) {
            this.btLiveEl.addEventListener('change', () => {
                if (this.btLiveEl.checked) {
                    this.resetToLive();
                }
                else {
                    dispatch('view.setFollow', { on: false }, { record: false });
                }
            });
        }
    }
    /** Sinkronkan tombol bottom toolbar dengan state renderer (dipanggil bersama panel Indikator). */
    syncBottomToolbar() {
        const ext = this.source !== 'main';
        document.querySelectorAll('.btg[data-btpo]').forEach(btn => {
            btn.classList.toggle('on', this.tpo.activeTag === (btn.dataset['btpo'] ?? ''));
            btn.disabled = ext;
        });
        if (this.btNpocEl) {
            this.btNpocEl.classList.toggle('on', this.tpo.showNPOC);
            this.btNpocEl.disabled = ext;
        }
        if (this.btNvaEl) {
            this.btNvaEl.classList.toggle('on', this.tpo.showNVA);
            this.btNvaEl.disabled = ext;
        }
        if (this.btLettersEl) {
            this.btLettersEl.classList.toggle('on', this.tpo.showLetters);
            this.btLettersEl.disabled = ext;
        }
        if (this.btVolEl)
            this.btVolEl.classList.toggle('on', this.indVolume);
        if (this.btLiveEl)
            this.btLiveEl.checked = state.autoFollow();
    }
    updateSourceUI() {
        // TPO dihitung dari sumber utama — panel indikator & bottom toolbar menonaktifkan setelannya
        this.syncIndicatorPanel();
    }
    switchSource(src) {
        if (src === this.source)
            return;
        dispatch('chart.setSource', { src }, { record: false });
        this.updateSourceUI();
    }
    /** Muat ulang bar utk (source, tf) aktif dengan retry — feed alternatif butuh waktu spawn. */
    async refetchBars() {
        const seq = ++this.refetchSeq;
        this.bufReady = false; // tahan lazy-load selama pengambilan berjalan
        this.noMoreHistory = false;
        const lbl = this.source === 'main' ? '' : this.srcLabel(this.source);
        this.statusEl.textContent = lbl ? `Memuat data ${lbl}…` : 'Memuat data…';
        for (let retry = 0; retry <= 30; retry++) {
            try {
                const bars = await this.client.fetchBars(this.tf, this.barCount);
                if (seq !== this.refetchSeq)
                    return;
                if (bars.length > 0) {
                    this.bars.load(bars);
                    this.openPrice = bars[0].o;
                    this.tickSize = this.detectTickSize(bars);
                    this.bufReady = true;
                    this.noMoreHistory = bars.length < this.barCount; // kolam lebih kecil dari permintaan = habis
                    this.fitAndRender();
                    this.statusEl.textContent = '';
                    return;
                }
                if (retry === 30) {
                    this.statusEl.textContent = 'Data belum siap, silakan ganti timeframe / sumber atau refresh.';
                    return;
                }
            }
            catch (e) {
                if (seq !== this.refetchSeq)
                    return;
                if (retry >= 15) {
                    this.statusEl.textContent = `Gagal memuat: ${e}`;
                    return;
                }
            }
            await new Promise(r => setTimeout(r, 1000));
            if (seq !== this.refetchSeq)
                return;
        }
    }
    /** Dipanggil tiap pan/zoom: muat history lebih lama saat tepi kiri panduan mendekati tepi data. */
    onViewportChanged() {
        this.markDirty();
        // History otomatis bisa dimatikan dari panel "Data & History".
        if (settings.data.autoHistory && this.vp.xMin < 10)
            this.loadOlder();
    }
    /** Lazy-load: ambil `barCount` bar lebih lama dari bar terlama yang sudah ada di buffer,
     *  lalu sisipkan di depan tanpa menggeser tampilan (viewport ikut digeser). */
    async loadOlder() {
        if (this.loadingOlder || this.noMoreHistory || !this.bufReady || this.bars.len === 0)
            return;
        this.loadingOlder = true;
        const tf = this.tf, src = this.source, oldest = this.bars.t[0];
        try {
            const older = await this.client.fetchBars(tf, this.barCount, undefined, oldest);
            if (tf !== this.tf || src !== this.source)
                return; // pengguna ganti tf/sumber saat menunggu
            if (older.length === 0) {
                this.noMoreHistory = true; // kolam sumber sudah habis di sisi server
                return;
            }
            this.bars.prepend(older);
            // Semua indeks bar bergeser sebanyak jumlah bar baru — geser viewport agar tampilan tetap.
            dispatch('view.setRange', { xMin: this.vp.xMin + older.length, xMax: this.vp.xMax + older.length }, { record: false });
            if (older.length < this.barCount)
                this.noMoreHistory = true;
        }
        catch { /* jaringan gagal — dicoba lagi pada pan berikutnya */ }
        finally {
            this.loadingOlder = false;
        }
    }
    bindKeyboard() {
        window.addEventListener('keydown', (e) => {
            if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName))
                return;
            // TV-0: undo/redo riwayat aksi (Ctrl/Cmd+Z, Ctrl+Shift+Z / Ctrl+Y)
            if (e.ctrlKey || e.metaKey) {
                const k = e.key.toLowerCase();
                if (k === 'z') {
                    e.preventDefault();
                    if (e.shiftKey)
                        history.redo();
                    else
                        history.undo();
                    return;
                }
                if (k === 'y') {
                    e.preventDefault();
                    history.redo();
                    return;
                }
                // Porting TV: Ctrl+K = quick search simbol/sumber
                if (k === 'k') {
                    e.preventDefault();
                    this.openSearchModal();
                    return;
                }
                // TV-4: Ctrl+C / Ctrl+V — salin & tempel objek gambar terpilih
                if (k === 'c') {
                    e.preventDefault();
                    dispatch('drawing.copy', {}, { record: false });
                    return;
                }
                if (k === 'v') {
                    e.preventDefault();
                    dispatch('drawing.paste', {});
                    return;
                }
                // TV-1: Ctrl+Alt+H = sembunyi/tampilkan semua gambar; Ctrl+Arrow = zoom / geser cepat
                if (e.ctrlKey && e.altKey && k === 'h') {
                    e.preventDefault();
                    dispatch('drawing.toggleHiddenAll', {});
                    return;
                }
                if (e.ctrlKey && !e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
                    e.preventDefault();
                    if (e.key === 'ArrowUp')
                        dispatch('view.zoom', { factor: 1 / 1.15, anchorPx: this.vp.w / 2, followOff: true });
                    else if (e.key === 'ArrowDown')
                        dispatch('view.zoom', { factor: 1.15, anchorPx: this.vp.w / 2, followOff: true });
                    // TV-2: Ctrl+←/→ = geser cepat 10 bar
                    else
                        dispatch('view.panBars', { bars: e.key === 'ArrowLeft' ? -10 : 10, followOff: true });
                    return;
                }
            }
            // TV-1: hotkey ala TradingView — Alt+T/H/V/F, Alt+Shift+R, Alt+S (snapshot), Alt+R (reset chart)
            if (e.altKey && !e.ctrlKey && !e.metaKey) {
                const k = e.key.toLowerCase();
                if (e.shiftKey) {
                    if (k === 'r') {
                        e.preventDefault();
                        this.setTool('rectangle');
                    }
                    return;
                }
                if (k === 't') {
                    e.preventDefault();
                    this.setTool('trendline');
                    return;
                }
                if (k === 'h') {
                    e.preventDefault();
                    this.setTool('hline');
                    return;
                }
                if (k === 'v') {
                    e.preventDefault();
                    this.setTool('vline');
                    return;
                }
                if (k === 'c') {
                    e.preventDefault();
                    this.setTool('crossline');
                    return;
                } // TV-4
                if (k === 'y') {
                    e.preventDefault();
                    this.setTool('ray');
                    return;
                } // TV-4
                if (k === 'f') {
                    e.preventDefault();
                    this.setTool('fibonacci');
                    return;
                }
                if (k === 'e') {
                    e.preventDefault();
                    this.setTool('ellipse');
                    return;
                } // TV-4
                if (k === 'x') {
                    e.preventDefault();
                    this.setTool('text');
                    return;
                } // TV-4
                if (k === 'm') {
                    e.preventDefault();
                    this.setTool('measure');
                    return;
                } // TV-4
                if (k === 's') {
                    e.preventDefault();
                    void this.exportPNG();
                    return;
                }
                if (k === 'r') {
                    e.preventDefault();
                    dispatch('view.resetToLive', {});
                    return;
                }
                // TV-2: mode skala harga & go-to-date
                if (k === 'l') {
                    e.preventDefault();
                    dispatch('view.setPriceMode', { log: !state.priceLog() }, { record: false });
                    return;
                }
                if (k === 'i') {
                    e.preventDefault();
                    dispatch('view.setPriceMode', { invert: !state.priceInvert() }, { record: false });
                    return;
                }
                if (k === 'k') {
                    e.preventDefault();
                    dispatch('view.setPriceMode', { locked: !state.priceLocked() }, { record: false });
                    return;
                }
                if (k === 'g') {
                    e.preventDefault();
                    this.openGoToDialog();
                    return;
                }
            }
            switch (e.key) {
                case '1':
                    this.switchTf(1);
                    break;
                case '2':
                    this.switchTf(5);
                    break;
                case '3':
                    this.switchTf(15);
                    break;
                case '4':
                    this.switchTf(60);
                    break;
                case '5':
                    this.switchTf(240);
                    break;
                case '6':
                    this.switchTf(1440);
                    break;
                case '?':
                    if (this.shortcutsModalEl) {
                        this.shortcutsModalEl.classList.toggle('open');
                    }
                    break;
                case 'Home':
                    this.resetToLive();
                    break;
                case '+':
                case '=':
                    dispatch('view.zoom', { factor: 1 / 1.15, anchorPx: this.vp.w / 2, followOff: true });
                    break;
                case '-':
                case '_':
                    dispatch('view.zoom', { factor: 1.15, anchorPx: this.vp.w / 2, followOff: true });
                    break;
                case 'ArrowLeft':
                case 'ArrowRight':
                case 'ArrowUp':
                case 'ArrowDown': {
                    // TV-4: jika ada objek terpilih, panah = geser objek (Shift = 10x); jika tidak, pan viewport
                    const sel = this.drawingStore.selectedIds;
                    if (sel.length > 0) {
                        const mult = e.shiftKey ? 10 : 1;
                        const barSec = this.bars.len > 1 ? Math.max(1, Math.round(this.bars.t[1] - this.bars.t[0])) : 60;
                        const dPrice = this.tickSize * mult;
                        if (e.key === 'ArrowLeft')
                            dispatch('drawing.nudge', { dTime: -barSec * mult, dPrice: 0 });
                        else if (e.key === 'ArrowRight')
                            dispatch('drawing.nudge', { dTime: barSec * mult, dPrice: 0 });
                        else if (e.key === 'ArrowUp')
                            dispatch('drawing.nudge', { dTime: 0, dPrice: dPrice });
                        else
                            dispatch('drawing.nudge', { dTime: 0, dPrice: -dPrice });
                        e.preventDefault();
                        break;
                    }
                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
                        break; // tanpa seleksi: jatuh ke default browser? tidak — biarkan zoomYCenter
                    // TV-2: pan per-bar (1 bar ke masa lalu)
                    dispatch('view.panBars', { bars: e.key === 'ArrowLeft' ? -1 : 1, followOff: true });
                    break;
                }
                case 'p':
                case 'P':
                    dispatch('chart.toggleTpoProfile', {}, { record: false });
                    break;
                case 'n':
                case 'N':
                    dispatch('chart.setTpoFlag', { key: 'npoc', on: !state.showNPOC() }, { record: false });
                    break;
                case 'a':
                case 'A':
                    dispatch('chart.setTpoFlag', { key: 'nva', on: !state.showNVA() }, { record: false });
                    break;
                case 'i':
                case 'I':
                    this.toggleSettingsTab('indicators');
                    break;
                case 's':
                case 'S':
                    this.toggleSettingsTab('appearance');
                    break;
                // TV-1: plain T/H/L/F/R dilepas dari tool (sekarang Alt+T/H/V/F & Alt+Shift+R — lihat blok Alt di atas)
                case 'v':
                case 'V':
                    this.setTool(null);
                    break;
                case 'Escape':
                    if (this.settingsModalEl?.classList.contains('open')) {
                        this.settingsModalEl.classList.remove('open');
                    }
                    else if (this.searchModalEl?.classList.contains('open')) {
                        this.searchModalEl.classList.remove('open');
                    }
                    else if (this.shortcutsModalEl?.classList.contains('open')) {
                        this.shortcutsModalEl.classList.remove('open');
                    }
                    else if (this.anyPopoverOpen()) {
                        this.closeAllPopovers();
                    }
                    else if (this.drawingStore.activeTool || this.drawingStore.pendingPoints.length > 0) {
                        this.setTool(null);
                    }
                    else if (this.drawingStore.selectedIds.length > 0) {
                        dispatch('drawing.select', { id: null }, { record: false });
                    }
                    break;
                case 'Delete':
                case 'Backspace':
                    if (this.drawingStore.selectedIds.length > 0) {
                        dispatch('drawing.removeMany', { ids: [...this.drawingStore.selectedIds] });
                    }
                    break;
            }
        });
    }
    bindDrawingUI() {
        const toolbar = document.getElementById('drawToolbar');
        if (toolbar) {
            toolbar.addEventListener('click', (e) => {
                const btn = e.target.closest('.dt-btn');
                if (!btn)
                    return;
                // Porting TV: mode kursor pointer/hand
                const cursor = btn.dataset['cursor'];
                if (cursor) {
                    dispatch('drawing.setCursorMode', { mode: cursor }, { record: false });
                    return;
                }
                if (btn.id === 'btnStay') {
                    dispatch('drawing.setStayInMode', { on: !state.stayInMode() }, { record: false });
                    return;
                }
                const tool = btn.dataset['tool'];
                if (tool === 'select') {
                    this.setTool(null);
                }
                else if (tool) {
                    this.setTool(tool);
                }
                // (setTool = wrapper dispatch('drawing.setTool'))
            });
            // TV-1: flyout grup drawing toolbar — caret membuka/menutup, klik di luar menutup
            toolbar.querySelectorAll('.dt-caret').forEach(caret => {
                caret.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const grp = caret.closest('.dt-grp');
                    const wasOpen = grp?.classList.contains('open') ?? false;
                    toolbar.querySelectorAll('.dt-grp.open').forEach(g => g.classList.remove('open'));
                    if (grp && !wasOpen)
                        grp.classList.add('open');
                });
            });
            toolbar.querySelectorAll('.dt-fly .dt-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    toolbar.querySelectorAll('.dt-grp.open').forEach(g => g.classList.remove('open'));
                });
            });
            document.addEventListener('mousedown', (e) => {
                if (!e.target.closest('.dt-grp')) {
                    toolbar.querySelectorAll('.dt-grp.open').forEach(g => g.classList.remove('open'));
                }
            });
        }
        if (this.btnDeleteSelectedEl) {
            this.btnDeleteSelectedEl.addEventListener('click', () => {
                if (this.drawingStore.selectedIds.length > 0) {
                    dispatch('drawing.removeMany', { ids: [...this.drawingStore.selectedIds] });
                }
            });
        }
        // Porting TV: menu ⋯ di drawing toolbar
        if (this.btnDrawMoreEl && this.dtMoreMenuEl) {
            this.btnDrawMoreEl.addEventListener('click', (e) => {
                e.stopPropagation();
                this.dtMoreMenuEl.classList.toggle('hidden');
            });
            this.dtMoreMenuEl.querySelectorAll('button[data-act]').forEach(b => {
                b.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.dtMoreMenuEl.classList.add('hidden');
                    const act = b.dataset['act'];
                    if (act === 'stay')
                        dispatch('drawing.setStayInMode', { on: !state.stayInMode() }, { record: false });
                    else if (act === 'lockAll')
                        dispatch('drawing.lockAll', { locked: true });
                    else if (act === 'hideAll') {
                        dispatch('drawing.setAllVisible', { visible: false });
                        dispatch('drawing.toggleHiddenAll', { on: true }, { record: false });
                    }
                    else if (act === 'showAll') {
                        dispatch('drawing.setAllVisible', { visible: true });
                        dispatch('drawing.toggleHiddenAll', { on: false }, { record: false });
                    }
                    else if (act === 'eraseAll') {
                        const ids = this.drawingStore.drawings.map(d => d.id);
                        if (ids.length)
                            dispatch('drawing.removeMany', { ids });
                    }
                });
            });
            document.addEventListener('mousedown', (e) => {
                if (this.dtMoreMenuEl && !e.target.closest('.dt-more-wrap')) {
                    this.dtMoreMenuEl.classList.add('hidden');
                }
            });
        }
        if (this.btnDrawColorEl) {
            this.btnDrawColorEl.addEventListener('click', () => {
                this.cycleDrawingColor();
            });
        }
        if (this.btnClearDrawingsEl) {
            this.btnClearDrawingsEl.addEventListener('click', () => {
                dispatch('drawing.clearAll', {});
                this.setTool(null);
            });
        }
        // TV-4: dropdown mode magnet (off/weak/strong)
        const magnetSel = document.getElementById('magnetSel');
        if (magnetSel) {
            magnetSel.value = state.magnetMode();
            magnetSel.addEventListener('change', () => {
                dispatch('drawing.setMagnet', { mode: magnetSel.value }, { record: false });
            });
        }
        // TV-4: klik dua kali objek = buka dialog properti
        this.chartMainEl.addEventListener('dblclick', (e) => {
            if (this.drawingStore.activeTool)
                return;
            const rect = this.chartMainEl.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            const hit = this.drawingStore.hitTest((e.clientX - rect.left) * dpr, (e.clientY - rect.top) * dpr, this.vp, this.bars);
            if (hit) {
                e.stopPropagation();
                dispatch('ui.openPanel', { panel: 'object', id: hit.drawing.id }, { record: false });
            }
        });
        this.updateDrawingSelectionUI();
    }
    setTool(tool) {
        this.drawingStore.cancelPending(); // batalkan pending point (state transient gesture)
        dispatch('drawing.setTool', { tool }, { record: false });
        // TV-4: style aktif mengikuti preset tool yang dipilih
        if (tool)
            this.drawingStore.defaultStyle = { ...this.drawingStore.defaultFor(tool) };
    }
    updateToolbarUI() {
        const active = this.drawingStore.activeTool;
        const buttons = document.querySelectorAll('#drawToolbar .dt-btn[data-tool]');
        buttons.forEach(btn => {
            const tool = btn.dataset['tool'];
            if (!active && tool === 'select') {
                btn.classList.add('on');
            }
            else if (active && tool === active) {
                btn.classList.add('on');
            }
            else {
                btn.classList.remove('on');
            }
        });
        // Porting TV: mode kursor & stay-in-mode
        document.querySelectorAll('#drawToolbar .dt-btn[data-cursor]').forEach(btn => {
            btn.classList.toggle('on', btn.dataset['cursor'] === state.cursorMode() && !active);
        });
        if (this.btnStayEl)
            this.btnStayEl.classList.toggle('on', state.stayInMode());
        const mmStay = document.getElementById('mmStay');
        if (mmStay)
            mmStay.textContent = `${state.stayInMode() ? '☑' : '☐'} Tetap di mode drawing`;
        const mmHide = document.getElementById('mmHideAll');
        if (mmHide)
            mmHide.textContent = state.drawingsHiddenAll() ? 'Tampilkan semua' : 'Sembunyikan semua';
    }
    // ===== Porting TV: object tree (panel kanan) =====
    otLabel(type) {
        return {
            trendline: 'Trend Line', ray: 'Ray', hline: 'Horizontal Line', vline: 'Vertical Line',
            crossline: 'Cross Line', fibonacci: 'Fib Retracement', rectangle: 'Rectangle',
            ellipse: 'Ellipse', text: 'Text', measure: 'Measure',
        }[type] ?? type;
    }
    bindObjectTree() {
        this.btnObjTreeEl?.addEventListener('click', () => {
            this.objTreePanelEl?.classList.toggle('hidden');
            this.renderObjTree();
        });
        document.getElementById('objTreeClose')?.addEventListener('click', () => this.objTreePanelEl?.classList.add('hidden'));
        document.getElementById('otHideAll')?.addEventListener('click', () => {
            dispatch('drawing.setAllVisible', { visible: false });
            dispatch('drawing.toggleHiddenAll', { on: true }, { record: false });
        });
        document.getElementById('otShowAll')?.addEventListener('click', () => {
            dispatch('drawing.setAllVisible', { visible: true });
            dispatch('drawing.toggleHiddenAll', { on: false }, { record: false });
        });
        document.getElementById('otRemoveAll')?.addEventListener('click', () => {
            const ids = this.drawingStore.drawings.map(d => d.id);
            if (ids.length)
                dispatch('drawing.removeMany', { ids });
        });
    }
    renderObjTree() {
        if (!this.objTreeListEl)
            return;
        const el = this.objTreeListEl;
        el.innerHTML = '';
        const mkRow = (name, visible, opts) => {
            const row = document.createElement('div');
            row.className = 'ot-row' + (opts.selected ? ' sel' : '');
            const eye = document.createElement('button');
            eye.textContent = visible ? '👁' : '🚫';
            eye.title = visible ? 'Sembunyikan' : 'Tampilkan';
            eye.addEventListener('click', (e) => { e.stopPropagation(); opts.onEye(); });
            row.appendChild(eye);
            const nm = document.createElement('span');
            nm.className = 'ot-name';
            nm.textContent = name;
            nm.title = name;
            nm.addEventListener('click', (e) => { e.stopPropagation(); opts.onName(); });
            row.appendChild(nm);
            if (opts.onLock) {
                const lk = document.createElement('button');
                lk.textContent = opts.locked ? '🔒' : '🔓';
                lk.title = opts.locked ? 'Buka kunci' : 'Kunci';
                lk.addEventListener('click', (e) => { e.stopPropagation(); opts.onLock(); });
                row.appendChild(lk);
            }
            if (opts.onDel) {
                const del = document.createElement('button');
                del.textContent = '✕';
                del.title = 'Hapus';
                del.addEventListener('click', (e) => { e.stopPropagation(); opts.onDel(); });
                row.appendChild(del);
            }
            el.appendChild(row);
        };
        const cap = (t) => {
            const c = document.createElement('div');
            c.className = 'ot-cap';
            c.textContent = t;
            el.appendChild(c);
        };
        // --- Overlays ---
        cap('Overlays');
        mkRow('Volume', state.indVolume(), {
            onEye: () => dispatch('chart.setVolume', { on: !state.indVolume() }, { record: false }),
            onName: () => dispatch('chart.setVolume', { on: !state.indVolume() }, { record: false }),
        });
        const profName = { S: 'TPO Sesi', D: 'TPO Harian', W: 'TPO Mingguan' };
        for (const p of ['S', 'D', 'W']) {
            const on = state.source() === 'main' && state.tpoProfile() === p;
            mkRow(profName[p], on, {
                onEye: () => { if (state.source() === 'main')
                    dispatch('chart.setTpoProfile', { tag: on ? null : p }, { record: false }); },
                onName: () => { if (state.source() === 'main')
                    dispatch('chart.setTpoProfile', { tag: on ? null : p }, { record: false }); },
            });
        }
        // --- Objects (drawings) ---
        cap('Objects');
        const counts = {};
        let any = false;
        for (const d of this.drawingStore.drawings) {
            any = true;
            counts[d.type] = (counts[d.type] ?? 0) + 1;
            const name = `${this.otLabel(d.type)} ${counts[d.type]}`;
            mkRow(name, d.visible && !state.drawingsHiddenAll(), {
                selected: this.drawingStore.selectedIds.includes(d.id),
                locked: d.locked,
                onEye: () => dispatch('drawing.setVisible', { id: d.id, visible: !d.visible }),
                onName: () => dispatch('drawing.select', { id: d.id }, { record: false }),
                onLock: () => dispatch('drawing.setLocked', { id: d.id, locked: !d.locked }),
                onDel: () => dispatch('drawing.remove', { id: d.id }),
            });
        }
        if (!any) {
            const em = document.createElement('div');
            em.className = 'ot-empty';
            em.textContent = 'Belum ada objek gambar';
            el.appendChild(em);
        }
    }
    // ===== Porting TV: floating toolbar saat objek terpilih =====
    bindFloatBar() {
        const id = (i) => document.getElementById(i);
        id('fbColor')?.addEventListener('click', () => {
            const sel = [...this.drawingStore.selectedIds];
            if (!sel.length)
                return;
            const cur = this.drawingStore.getDrawing(sel[0])?.style.color ?? '#2962FF';
            const idx = this.DRAW_COLORS.findIndex(c => c.toUpperCase() === cur.toUpperCase());
            const next = this.DRAW_COLORS[(idx + 1) % this.DRAW_COLORS.length];
            beginGroup('fb', 'Warna objek');
            for (const sid of sel)
                dispatch('drawing.mutate', { id: sid, apply: (d) => { d.style.color = next; } }, { group: 'fb' });
            endGroup('fb');
        });
        const width = (delta) => {
            const sel = [...this.drawingStore.selectedIds];
            if (!sel.length)
                return;
            beginGroup('fb', 'Lebar garis');
            for (const sid of sel)
                dispatch('drawing.mutate', { id: sid, apply: (d) => { d.style.width = Math.min(5, Math.max(1, (d.style.width || 2) + delta)); } }, { group: 'fb' });
            endGroup('fb');
        };
        id('fbWMinus')?.addEventListener('click', () => width(-1));
        id('fbWPlus')?.addEventListener('click', () => width(1));
        id('fbDash')?.addEventListener('click', () => {
            const sel = [...this.drawingStore.selectedIds];
            if (!sel.length)
                return;
            beginGroup('fb', 'Dash');
            for (const sid of sel)
                dispatch('drawing.mutate', { id: sid, apply: (d) => { d.style.dash = d.style.dash && d.style.dash.length ? undefined : [6, 4]; } }, { group: 'fb' });
            endGroup('fb');
        });
        id('fbExtend')?.addEventListener('click', () => {
            const sel = [...this.drawingStore.selectedIds];
            if (!sel.length)
                return;
            beginGroup('fb', 'Extend');
            for (const sid of sel)
                dispatch('drawing.mutate', { id: sid, apply: (d) => {
                        if (d.type !== 'trendline' && d.type !== 'ray')
                            return;
                        d.style.extend = d.style.extend === 'right' || d.style.extend === 'both' ? (d.style.extend === 'both' ? 'left' : 'none') : 'right';
                    } }, { group: 'fb' });
            endGroup('fb');
        });
        id('fbLock')?.addEventListener('click', () => {
            const sel = this.drawingStore.selectedIds;
            if (!sel.length)
                return;
            const anyUnlocked = sel.some(sid => this.drawingStore.getDrawing(sid)?.locked === false);
            dispatch('drawing.lockSelected', { locked: anyUnlocked });
        });
        id('fbHide')?.addEventListener('click', () => {
            beginGroup('fb', 'Sembunyikan terpilih');
            for (const sid of [...this.drawingStore.selectedIds])
                dispatch('drawing.setVisible', { id: sid, visible: false }, { group: 'fb' });
            endGroup('fb');
        });
        id('fbDel')?.addEventListener('click', () => {
            if (this.drawingStore.selectedIds.length)
                dispatch('drawing.removeMany', { ids: [...this.drawingStore.selectedIds] });
        });
        id('fbProps')?.addEventListener('click', () => {
            const sid = this.drawingStore.selectedIds[0];
            if (sid)
                dispatch('ui.openPanel', { panel: 'object', id: sid }, { record: false });
        });
    }
    updateFloatBar() {
        if (!this.floatBarEl)
            return;
        const sel = this.drawingStore.selectedIds;
        const d = sel.length ? this.drawingStore.getDrawing(sel[0]) : undefined;
        if (!d || !d.visible || state.drawingsHiddenAll() || state.cursorMode() === 'hand') {
            this.floatBarEl.classList.add('hidden');
            return;
        }
        const dpr = window.devicePixelRatio || 1;
        let sx = 0, sy = 0, n = 0;
        for (const p of d.points) {
            const x = timeToScreenX(p.time, this.vp, this.bars);
            const y = this.vp.yToScreen(p.price);
            if (x >= -50 && x <= this.vp.w + 50 && y >= -50 && y <= this.vp.chartH + 50) {
                sx += x;
                sy += y;
                n++;
            }
        }
        if (n === 0 && d.points.length) {
            sx = timeToScreenX(d.points[0].time, this.vp, this.bars);
            sy = this.vp.yToScreen(d.points[0].price);
            n = 1;
        }
        if (!n) {
            this.floatBarEl.classList.add('hidden');
            return;
        }
        sx /= n;
        sy /= n;
        this.floatBarEl.style.left = `${Math.min(Math.max(sx / dpr, 80), this.chartMainEl.clientWidth - 80)}px`;
        this.floatBarEl.style.top = `${Math.max(sy / dpr, 34)}px`;
        this.floatBarEl.classList.remove('hidden');
        if (this.fbColorDotEl)
            this.fbColorDotEl.style.background = d.style.color;
        const lockBtn = document.getElementById('fbLock');
        if (lockBtn)
            lockBtn.textContent = d.locked ? '🔓' : '🔒';
        const hideBtn = document.getElementById('fbHide');
        if (hideBtn)
            hideBtn.textContent = d.visible ? '👁' : '🚫';
        const extBtn = document.getElementById('fbExtend');
        if (extBtn)
            extBtn.style.opacity = (d.type === 'trendline' || d.type === 'ray') ? '1' : '0.3';
    }
    /** TV-1: legend kiri-atas ala TradingView — baris simbol+OHLC, baris overlay TPO, baris level. */
    updateLegend() {
        if (!this.lgSymEl)
            return;
        const sym = `${state.symbol()} · ${this.tfLabel(state.tf())} · ${state.source()}`;
        if (this.lgSymEl.textContent !== sym)
            this.lgSymEl.textContent = sym;
        // Porting TV: tombol simbol di top bar menampilkan simbol aktif, klik = quick search
        if (this.symBtnEl && this.symBtnEl.textContent !== state.symbol())
            this.symBtnEl.textContent = state.symbol();
        // OHLC: saat crosshair aktif pakai bar di kursor, jika tidak pakai bar terakhir
        const bars = this.bars;
        if (this.lgOhlcEl) {
            if (bars.len === 0) {
                this.lgOhlcEl.innerHTML = '';
            }
            else {
                let idx = this.crosshair.visible ? Math.max(0, Math.round(this.vp.screenToX(this.crosshair.mx))) : bars.len - 1;
                if (idx >= bars.len)
                    idx = bars.len - 1;
                const dec = decimalsOf(this.tickSize);
                const o = bars.o[idx], h = bars.h[idx], l = bars.l[idx], c = bars.c[idx], v = bars.v[idx];
                const diff = c - o;
                const pct = o !== 0 ? (diff / o) * 100 : 0;
                const cls = diff >= 0 ? 'up' : 'dn';
                this.lgOhlcEl.innerHTML =
                    `<span class="iv">O:</span> <span class="${cls}">${fmtPrice(o, dec)}</span> ` +
                        `<span class="iv">H:</span> <span class="${cls}">${fmtPrice(h, dec)}</span> ` +
                        `<span class="iv">L:</span> <span class="${cls}">${fmtPrice(l, dec)}</span> ` +
                        `<span class="iv">C:</span> <span class="${cls}">${fmtPrice(c, dec)}</span> ` +
                        `<span class="iv">Chg:</span> <span class="${cls}">${fmtChg(diff, dec)} (${fmtPct(pct)})</span> ` +
                        `<span class="iv">Vol:</span> <span class="iv">${formatVol(v)}</span>`;
            }
        }
        // Baris overlay TPO — hanya untuk sumber utama
        const main = state.source() === 'main';
        if (this.lgTpoRowEl)
            this.lgTpoRowEl.style.display = main ? '' : 'none';
        if (main && this.lgTpoNameEl) {
            const tag = this.tpo.activeTag;
            const name = tag === 'S' ? 'Sesi' : tag === 'D' ? 'Harian' : tag === 'M' ? 'Bulanan' : tag === 'W' ? 'Mingguan' : 'OFF';
            this.lgTpoNameEl.textContent = `▤ TPO — ${name}`;
        }
        // Baris level POC/VAH/VAL dari periode yang sedang berkembang
        if (this.lgLevelsEl) {
            const lv = main ? this.tpo.levels() : null;
            if (!lv) {
                this.lgLevelsEl.innerHTML = '';
            }
            else {
                const dec = decimalsOf(this.tickSize);
                this.lgLevelsEl.innerHTML =
                    `<span class="iv">POC</span> <b style="color:#FF5252">${fmtPrice(lv.poc, dec)}</b> · ` +
                        `<span class="iv">VAH</span> <b style="color:#FFD700">${fmtPrice(lv.vah, dec)}</b> · ` +
                        `<span class="iv">VAL</span> <b style="color:#FFD700">${fmtPrice(lv.val, dec)}</b>`;
            }
        }
    }
    /** TV-1: tandai tombol timeframe yang aktif pada grup tombol ala TV. */
    updateTfGroupUI() {
        if (!this.tfGroupEl)
            return;
        const tf = state.tf();
        this.tfGroupEl.querySelectorAll('button[data-tf]').forEach(b => {
            b.classList.toggle('on', parseInt(b.dataset['tf'], 10) === tf);
        });
    }
    /** TV-2: dialog "Ke tanggal…" (Alt+G) — lompat ke bar yang mendekati waktu yang dipilih. */
    openGoToDialog() {
        if (!this.gotoModalEl || !this.gotoInputEl)
            return;
        const last = this.bars.len > 0 ? this.bars.t[this.bars.len - 1] : Date.now() / 1000;
        const d = new Date(last * 1000);
        const pad = (n) => String(n).padStart(2, '0');
        this.gotoInputEl.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        this.gotoModalEl.classList.add('open');
        this.gotoInputEl.focus();
    }
    bindGoToDialog() {
        if (!this.gotoModalEl || !this.gotoInputEl)
            return;
        const close = () => this.gotoModalEl.classList.remove('open');
        const jump = () => {
            const v = this.gotoInputEl.value;
            if (!v)
                return;
            const ts = Math.floor(new Date(v).getTime() / 1000);
            if (!Number.isFinite(ts) || this.bars.len === 0)
                return;
            // binary search: index pertama dengan t >= ts (bila semua lebih kecil → bar terakhir)
            let lo = 0, hi = this.bars.len - 1, ans = this.bars.len - 1;
            while (lo <= hi) {
                const mid = (lo + hi) >> 1;
                if (this.bars.t[mid] >= ts) {
                    ans = mid;
                    hi = mid - 1;
                }
                else
                    lo = mid + 1;
            }
            dispatch('view.goToIndex', { index: ans });
            close();
        };
        document.getElementById('gotoOk')?.addEventListener('click', jump);
        document.getElementById('gotoCancel')?.addEventListener('click', close);
        document.getElementById('btnCloseGoto')?.addEventListener('click', close);
        this.gotoInputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                jump();
            }
            if (e.key === 'Escape')
                close();
        });
        this.gotoModalEl.addEventListener('click', (e) => { if (e.target === this.gotoModalEl)
            close(); });
    }
    bindTfGroup() {
        if (!this.tfGroupEl)
            return;
        this.tfGroupEl.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-tf]');
            if (!b)
                return;
            const v = parseInt(b.dataset['tf'], 10);
            if ([1, 5, 15, 60, 240, 1440].includes(v))
                this.switchTf(v);
        });
        this.updateTfGroupUI();
    }
    /** TV-1: tombol undo/redo + fullscreen pada top bar kanan. */
    bindTopActions() {
        if (this.btnUndoEl)
            this.btnUndoEl.addEventListener('click', () => history.undo());
        if (this.btnRedoEl)
            this.btnRedoEl.addEventListener('click', () => history.redo());
        if (this.btnFullEl) {
            this.btnFullEl.addEventListener('click', () => {
                if (document.fullscreenElement)
                    void document.exitFullscreen();
                else
                    void document.documentElement.requestFullscreen();
            });
            document.addEventListener('fullscreenchange', () => {
                this.btnFullEl?.classList.toggle('on', !!document.fullscreenElement);
            });
        }
    }
    updateUndoRedoBtns() {
        if (this.btnUndoEl)
            this.btnUndoEl.disabled = !history.canUndo();
        if (this.btnRedoEl)
            this.btnRedoEl.disabled = !history.canRedo();
    }
    /** TV-1: ikon hover pada baris legend TPO (👁 tampil/sembunyi, ⚙ pengaturan, ✕ matikan). */
    bindLegend() {
        if (!this.lgTpoRowEl)
            return;
        this.lgTpoRowEl.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-lg]');
            if (!b)
                return;
            const act = b.dataset['lg'];
            if (act === 'tpo-set') {
                this.showSettingsTab('indicators');
            }
            else if (act === 'tpo-off') {
                dispatch('chart.setTpoProfile', { tag: null }, { record: false });
            }
            else if (act === 'tpo-vis') {
                const cur = this.tpo.activeTag;
                dispatch('chart.setTpoProfile', { tag: cur ? null : this.tpoLastProfile }, { record: false });
            }
        });
    }
    /** TV-4: mulai gesture drag objek (dipakai klik biasa & hasil clone Ctrl+drag). */
    startDrag(d, screenX, screenY, hitType, pointIndex) {
        const startPointsScreen = d.points.map(pt => ({
            x: timeToScreenX(pt.time, this.vp, this.bars),
            y: d.type === 'vline' ? this.vp.chartH / 2 : this.vp.yToScreen(pt.price),
        }));
        this.draggingDrawing = {
            drawingId: d.id,
            hitType,
            pointIndex,
            startScreenX: screenX,
            startScreenY: screenY,
            startPointsScreen,
            moved: false,
        };
        this.chartMainEl.style.cursor = 'grabbing';
        this.markDirty();
    }
    /** TV-4: magnet — snap harga ke tick (weak) atau ke OHLC bar terdekat (strong). */
    snapPrice(price, time, mode) {
        if (mode === 'weak') {
            const t = this.tickSize || 0.01;
            return Math.round(price / t) * t;
        }
        // strong: cari bar terdekat, lalu harga OHLC terdekat
        const bars = this.bars;
        if (bars.len === 0)
            return price;
        let best = 0;
        let bestDt = Infinity;
        for (let i = 0; i < bars.len; i++) {
            const dt = Math.abs(bars.t[i] - time);
            if (dt < bestDt) {
                bestDt = dt;
                best = i;
            }
        }
        const cands = [bars.o[best], bars.h[best], bars.l[best], bars.c[best]];
        let bestP = cands[0];
        for (const c of cands) {
            if (Math.abs(c - price) < Math.abs(bestP - price))
                bestP = c;
        }
        return bestP;
    }
    /** TV-4: constrain Shift+drag — paksa horizontal atau 45° untuk garis (trendline/ray). */
    constrainPoint(d, pIdx, time, price, shiftKey, screenX, screenY) {
        if (!shiftKey || pIdx !== 1 || (d.type !== 'trendline' && d.type !== 'ray') || d.points.length < 2)
            return;
        const p0 = d.points[0];
        const x0 = timeToScreenX(p0.time, this.vp, this.bars);
        const y0 = this.vp.yToScreen(p0.price);
        const dx = screenX - x0;
        const dy = screenY - y0;
        const dpr = window.devicePixelRatio || 1;
        let targetY;
        if (Math.abs(dy) < 8 * dpr) {
            targetY = y0; // horizontal murni
        }
        else {
            targetY = y0 + Math.sign(dy) * Math.abs(dx); // 45°
        }
        d.points[1].price = this.vp.screenToY(targetY);
        d.points[1].time = time;
    }
    bindDrawingMouse() {
        this.chartMainEl.addEventListener('mousedown', (e) => {
            if (e.button !== 0)
                return;
            const rect = this.chartMainEl.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            const screenX = (e.clientX - rect.left) * dpr;
            const screenY = (e.clientY - rect.top) * dpr;
            if (screenY > this.vp.chartH)
                return;
            // Porting TV: mode 'hand' = drag menggeser chart (biarkan PanZoom yang menangani)
            if (state.cursorMode() === 'hand')
                return;
            const price = this.vp.screenToY(screenY);
            const time = screenXToTime(screenX, this.vp, this.bars);
            // Porting TV: mode 'pointer' = klik hanya memilih objek, tidak membuat
            if (state.cursorMode() === 'pointer' && !this.drawingStore.activeTool) {
                const hit = this.drawingStore.hitTest(screenX, screenY, this.vp, this.bars);
                if (hit) {
                    e.stopPropagation();
                    if (e.ctrlKey || e.metaKey)
                        dispatch('drawing.select', { id: hit.drawing.id, additive: true }, { record: false });
                    else
                        dispatch('drawing.select', { id: hit.drawing.id }, { record: false });
                }
                else if (this.drawingStore.selectedIds.length > 0) {
                    dispatch('drawing.select', { id: null }, { record: false });
                }
                return;
            }
            if (this.drawingStore.activeTool) {
                e.stopPropagation();
                this.toolPressStart = { screenX, screenY, time, price };
                this.handleToolMouseDown(screenX, screenY, time, price);
                return;
            }
            const hit = this.drawingStore.hitTest(screenX, screenY, this.vp, this.bars);
            if (hit) {
                e.stopPropagation();
                // TV-4: Ctrl+klik = multi-select (tambah ke seleksi); Ctrl+drag body = clone lalu drag hasil clone
                if (e.ctrlKey || e.metaKey) {
                    if (hit.hitType === 'body' && !e.shiftKey) {
                        dispatch('drawing.clone', { id: hit.drawing.id });
                        const cloneId = state.selectedDrawingId();
                        if (cloneId) {
                            const cd = this.drawingStore.getDrawing(cloneId);
                            beginGroup('drag', 'Pindah clone');
                            this.dragBefore = structuredClone(cd);
                            this.startDrag(cd, screenX, screenY, hit.hitType, hit.pointIndex);
                            return;
                        }
                    }
                    dispatch('drawing.select', { id: hit.drawing.id, additive: true }, { record: false });
                    return;
                }
                dispatch('drawing.select', { id: hit.drawing.id }, { record: false });
                beginGroup('drag', 'Pindah objek');
                this.dragBefore = structuredClone(hit.drawing);
                this.startDrag(hit.drawing, screenX, screenY, hit.hitType, hit.pointIndex);
                return;
            }
            if (this.drawingStore.selectedIds.length > 0) {
                dispatch('drawing.select', { id: null }, { record: false });
            }
        }, true);
        window.addEventListener('mousemove', (e) => {
            const rect = this.chartMainEl.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            const screenX = (e.clientX - rect.left) * dpr;
            const screenY = (e.clientY - rect.top) * dpr;
            const isInside = screenX >= 0 && screenX <= rect.width * dpr && screenY >= 0 && screenY <= rect.height * dpr;
            const price = this.vp.screenToY(screenY);
            const time = screenXToTime(screenX, this.vp, this.bars);
            if (this.draggingDrawing) {
                const d = this.drawingStore.getDrawing(this.draggingDrawing.drawingId);
                if (d && !d.locked) {
                    const dx = screenX - this.draggingDrawing.startScreenX;
                    const dy = screenY - this.draggingDrawing.startScreenY;
                    if (this.draggingDrawing.hitType === 'body') {
                        for (let i = 0; i < d.points.length; i++) {
                            const orig = this.draggingDrawing.startPointsScreen[i];
                            if (!orig)
                                continue;
                            const newX = orig.x + dx;
                            const newY = orig.y + dy;
                            d.points[i].time = screenXToTime(newX, this.vp, this.bars);
                            if (d.type !== 'vline') {
                                d.points[i].price = this.vp.screenToY(newY);
                            }
                        }
                        // TV-4: magnet saat geser seluruh objek (Ctrl = strong sementara)
                        const magnetBody = (e.ctrlKey || e.metaKey) ? 'strong' : state.magnetMode();
                        if (magnetBody !== 'off' && d.type !== 'vline' && d.points.length > 0) {
                            const p0 = d.points[0];
                            const delta = this.snapPrice(p0.price, p0.time, magnetBody) - p0.price;
                            for (const p of d.points)
                                p.price += delta;
                        }
                        this.draggingDrawing.moved = true;
                        this.chartMainEl.style.cursor = 'grabbing';
                        this.markDirty();
                    }
                    else if (this.draggingDrawing.hitType === 'point' && this.draggingDrawing.pointIndex !== undefined) {
                        const pIdx = this.draggingDrawing.pointIndex;
                        if (d.type === 'rectangle' && d.points.length >= 2) {
                            const p0 = this.draggingDrawing.startPointsScreen[0];
                            const p1 = this.draggingDrawing.startPointsScreen[1];
                            if (pIdx === 0) {
                                d.points[0].time = screenXToTime(p0.x + dx, this.vp, this.bars);
                                d.points[0].price = this.vp.screenToY(p0.y + dy);
                            }
                            else if (pIdx === 1) {
                                d.points[1].time = screenXToTime(p1.x + dx, this.vp, this.bars);
                                d.points[1].price = this.vp.screenToY(p1.y + dy);
                            }
                            else if (pIdx === 2) {
                                d.points[0].time = screenXToTime(p0.x + dx, this.vp, this.bars);
                                d.points[1].price = this.vp.screenToY(p1.y + dy);
                            }
                            else if (pIdx === 3) {
                                d.points[1].time = screenXToTime(p1.x + dx, this.vp, this.bars);
                                d.points[0].price = this.vp.screenToY(p0.y + dy);
                            }
                        }
                        else if (d.points[pIdx]) {
                            const orig = this.draggingDrawing.startPointsScreen[pIdx];
                            if (orig) {
                                const newX = orig.x + dx;
                                const newY = orig.y + dy;
                                d.points[pIdx].time = screenXToTime(newX, this.vp, this.bars);
                                if (d.type !== 'vline') {
                                    d.points[pIdx].price = this.vp.screenToY(newY);
                                }
                            }
                        }
                        // TV-4: magnet titik (Ctrl = strong) + Shift = constrain 45°/horizontal untuk garis
                        const magnet = (e.ctrlKey || e.metaKey) ? 'strong' : state.magnetMode();
                        if (magnet !== 'off' && d.type !== 'vline') {
                            const idxSet = d.type === 'rectangle' && pIdx >= 2 ? [0, 1] : [pIdx];
                            for (const i of idxSet) {
                                if (d.points[i])
                                    d.points[i].price = this.snapPrice(d.points[i].price, d.points[i].time, magnet);
                            }
                        }
                        if (d.type !== 'rectangle') {
                            this.constrainPoint(d, pIdx, screenXToTime(screenX, this.vp, this.bars), this.vp.screenToY(screenY), e.shiftKey, screenX, screenY);
                        }
                        this.draggingDrawing.moved = true;
                        this.chartMainEl.style.cursor = 'crosshair';
                        this.markDirty();
                    }
                }
                return;
            }
            if (this.drawingStore.activeTool) {
                if (isInside && screenY <= this.vp.chartH) {
                    this.drawingStore.previewPoint = { time, price };
                    this.markDirty();
                }
                return;
            }
            if (isInside && screenY <= this.vp.chartH) {
                const hit = this.drawingStore.hitTest(screenX, screenY, this.vp, this.bars);
                this.hoverHit = hit ? { drawingId: hit.drawing.id, hitType: hit.hitType } : null;
                if (hit) {
                    this.chartMainEl.style.cursor = hit.hitType === 'point' ? 'pointer' : 'move';
                }
                else {
                    this.chartMainEl.style.cursor = 'crosshair';
                }
            }
            else {
                this.hoverHit = null;
            }
        });
        window.addEventListener('mouseup', (e) => {
            if (this.draggingDrawing) {
                if (this.draggingDrawing.moved && this.dragBefore) {
                    dispatch('drawing.mutate', { id: this.draggingDrawing.drawingId, before: this.dragBefore }, { group: 'drag' });
                }
                endGroup('drag');
                this.dragBefore = null;
                this.draggingDrawing = null;
                this.chartMainEl.style.cursor = this.drawingStore.activeTool ? 'crosshair' : 'default';
                this.markDirty();
            }
            // Check if user finished a click-and-drag gesture for multi-point drawing
            if (this.drawingStore.activeTool && this.toolPressStart && this.drawingStore.pendingPoints.length === 1) {
                const rect = this.chartMainEl.getBoundingClientRect();
                const dpr = window.devicePixelRatio || 1;
                const screenX = (e.clientX - rect.left) * dpr;
                const screenY = (e.clientY - rect.top) * dpr;
                const dist = Math.hypot(screenX - this.toolPressStart.screenX, screenY - this.toolPressStart.screenY);
                if (dist > 15 * dpr) {
                    // Finished drag gesture
                    const price = this.vp.screenToY(screenY);
                    const time = screenXToTime(screenX, this.vp, this.bars);
                    this.finalizeMultiPointDrawing(time, price);
                }
                this.toolPressStart = null;
            }
        });
    }
    /** Touch screen support for drawing tools and selection */
    bindDrawingTouch() {
        this.chartMainEl.addEventListener('touchstart', (e) => {
            if (e.touches.length !== 1)
                return;
            const touch = e.touches[0];
            const rect = this.chartMainEl.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            const screenX = (touch.clientX - rect.left) * dpr;
            const screenY = (touch.clientY - rect.top) * dpr;
            if (screenY > this.vp.chartH)
                return;
            // Porting TV: mode 'hand' pada touch = pan chart
            if (state.cursorMode() === 'hand')
                return;
            const price = this.vp.screenToY(screenY);
            const time = screenXToTime(screenX, this.vp, this.bars);
            if (this.drawingStore.activeTool) {
                e.preventDefault();
                e.stopPropagation();
                this.toolPressStart = { screenX, screenY, time, price };
                this.handleToolMouseDown(screenX, screenY, time, price);
                return;
            }
            const hit = this.drawingStore.hitTest(screenX, screenY, this.vp, this.bars);
            if (hit) {
                e.preventDefault();
                e.stopPropagation();
                dispatch('drawing.select', { id: hit.drawing.id }, { record: false });
                beginGroup('drag', 'Pindah objek');
                this.dragBefore = structuredClone(hit.drawing);
                const d = hit.drawing;
                const startPointsScreen = d.points.map(pt => ({
                    x: timeToScreenX(pt.time, this.vp, this.bars),
                    y: d.type === 'vline' ? this.vp.chartH / 2 : this.vp.yToScreen(pt.price),
                }));
                this.draggingDrawing = {
                    drawingId: d.id,
                    hitType: hit.hitType,
                    pointIndex: hit.pointIndex,
                    startScreenX: screenX,
                    startScreenY: screenY,
                    startPointsScreen,
                    moved: false,
                };
                this.markDirty();
            }
        }, { passive: false });
        this.chartMainEl.addEventListener('touchmove', (e) => {
            if (e.touches.length !== 1)
                return;
            const touch = e.touches[0];
            const rect = this.chartMainEl.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            const screenX = (touch.clientX - rect.left) * dpr;
            const screenY = (touch.clientY - rect.top) * dpr;
            const price = this.vp.screenToY(screenY);
            const time = screenXToTime(screenX, this.vp, this.bars);
            if (this.draggingDrawing) {
                e.preventDefault();
                const d = this.drawingStore.getDrawing(this.draggingDrawing.drawingId);
                if (d && !d.locked) {
                    const dx = screenX - this.draggingDrawing.startScreenX;
                    const dy = screenY - this.draggingDrawing.startScreenY;
                    if (this.draggingDrawing.hitType === 'body') {
                        for (let i = 0; i < d.points.length; i++) {
                            const orig = this.draggingDrawing.startPointsScreen[i];
                            if (!orig)
                                continue;
                            const newX = orig.x + dx;
                            const newY = orig.y + dy;
                            d.points[i].time = screenXToTime(newX, this.vp, this.bars);
                            if (d.type !== 'vline') {
                                d.points[i].price = this.vp.screenToY(newY);
                            }
                        }
                        this.draggingDrawing.moved = true;
                        this.markDirty();
                    }
                    else if (this.draggingDrawing.hitType === 'point' && this.draggingDrawing.pointIndex !== undefined) {
                        const pIdx = this.draggingDrawing.pointIndex;
                        if (d.type === 'rectangle' && d.points.length >= 2) {
                            const p0 = this.draggingDrawing.startPointsScreen[0];
                            const p1 = this.draggingDrawing.startPointsScreen[1];
                            if (pIdx === 0) {
                                d.points[0].time = screenXToTime(p0.x + dx, this.vp, this.bars);
                                d.points[0].price = this.vp.screenToY(p0.y + dy);
                            }
                            else if (pIdx === 1) {
                                d.points[1].time = screenXToTime(p1.x + dx, this.vp, this.bars);
                                d.points[1].price = this.vp.screenToY(p1.y + dy);
                            }
                            else if (pIdx === 2) {
                                d.points[0].time = screenXToTime(p0.x + dx, this.vp, this.bars);
                                d.points[1].price = this.vp.screenToY(p1.y + dy);
                            }
                            else if (pIdx === 3) {
                                d.points[1].time = screenXToTime(p1.x + dx, this.vp, this.bars);
                                d.points[0].price = this.vp.screenToY(p0.y + dy);
                            }
                        }
                        else if (d.points[pIdx]) {
                            const orig = this.draggingDrawing.startPointsScreen[pIdx];
                            if (orig) {
                                const newX = orig.x + dx;
                                const newY = orig.y + dy;
                                d.points[pIdx].time = screenXToTime(newX, this.vp, this.bars);
                                if (d.type !== 'vline') {
                                    d.points[pIdx].price = this.vp.screenToY(newY);
                                }
                            }
                        }
                        // TV-4: magnet titik saat touch (mode permanen; Ctrl tidak tersedia di touch)
                        const magnetT = state.magnetMode();
                        if (magnetT !== 'off' && d.type !== 'vline') {
                            const idxSet = d.type === 'rectangle' && pIdx >= 2 ? [0, 1] : [pIdx];
                            for (const i of idxSet) {
                                if (d.points[i])
                                    d.points[i].price = this.snapPrice(d.points[i].price, d.points[i].time, magnetT);
                            }
                        }
                        this.draggingDrawing.moved = true;
                        this.markDirty();
                    }
                }
                return;
            }
            if (this.drawingStore.activeTool) {
                if (screenX >= 0 && screenX <= rect.width * dpr && screenY >= 0 && screenY <= rect.height * dpr && screenY <= this.vp.chartH) {
                    e.preventDefault();
                    this.drawingStore.previewPoint = { time, price };
                    this.markDirty();
                }
                return;
            }
        }, { passive: false });
        this.chartMainEl.addEventListener('touchend', (e) => {
            if (this.draggingDrawing) {
                if (this.draggingDrawing.moved && this.dragBefore) {
                    dispatch('drawing.mutate', { id: this.draggingDrawing.drawingId, before: this.dragBefore }, { group: 'drag' });
                }
                endGroup('drag');
                this.dragBefore = null;
                this.draggingDrawing = null;
                this.markDirty();
            }
            if (this.drawingStore.activeTool && this.toolPressStart && this.drawingStore.pendingPoints.length === 1) {
                const touch = e.changedTouches[0];
                if (touch) {
                    const rect = this.chartMainEl.getBoundingClientRect();
                    const dpr = window.devicePixelRatio || 1;
                    const screenX = (touch.clientX - rect.left) * dpr;
                    const screenY = (touch.clientY - rect.top) * dpr;
                    const dist = Math.hypot(screenX - this.toolPressStart.screenX, screenY - this.toolPressStart.screenY);
                    if (dist > 20 * dpr) {
                        const price = this.vp.screenToY(screenY);
                        const time = screenXToTime(screenX, this.vp, this.bars);
                        this.finalizeMultiPointDrawing(time, price);
                    }
                }
                this.toolPressStart = null;
            }
        });
    }
    handleToolMouseDown(_screenX, _screenY, time, price) {
        const tool = this.drawingStore.activeTool;
        if (!tool)
            return;
        // TV-4: tool 1 titik (hline/vline/crossline/text) langsung selesai saat klik pertama
        if (pointsNeeded(tool) === 1) {
            const drawing = createDrawing(tool, [{ time, price }], { ...this.drawingStore.defaultFor(tool) });
            this.drawingStore.cancelPending();
            dispatch('drawing.add', { drawing });
            if (!state.stayInMode())
                this.setTool(null); // Porting TV: stay-in-mode mempertahankan tool
            else
                this.drawingStore.cancelPending();
            return;
        }
        if (this.drawingStore.pendingPoints.length === 0) {
            this.drawingStore.pendingPoints = [{ time, price }];
            this.drawingStore.previewPoint = { time, price };
            this.markDirty();
        }
        else if (this.drawingStore.pendingPoints.length === 1) {
            this.finalizeMultiPointDrawing(time, price);
        }
    }
    finalizeMultiPointDrawing(time, price) {
        const tool = this.drawingStore.activeTool;
        if (!tool || this.drawingStore.pendingPoints.length === 0)
            return;
        const p1 = this.drawingStore.pendingPoints[0];
        const p2 = { time, price };
        // TV-4: gaya default per tool (preset tersimpan) — fib lebih tipis
        const base = this.drawingStore.defaultFor(tool);
        const style = { ...base, width: tool === 'fibonacci' ? Math.min(base.width, 1) : base.width };
        const drawing = createDrawing(tool, [p1, p2], style);
        this.drawingStore.cancelPending();
        dispatch('drawing.add', { drawing });
        if (!state.stayInMode())
            this.setTool(null); // Porting TV: stay-in-mode mempertahankan tool
    }
    /** Export chart as high-resolution PNG image */
    exportPNG() {
        const totalW = this.ovCanvas.width + this.yCanvas.width;
        const totalH = this.ovCanvas.height + this.xCanvas.height;
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = totalW;
        exportCanvas.height = totalH;
        const ctx = exportCanvas.getContext('2d');
        if (!ctx)
            return;
        // Background #131722
        ctx.fillStyle = '#131722';
        ctx.fillRect(0, 0, totalW, totalH);
        // 1. WebGL Candles and Volume if available
        if (this.hasWebGL && this.glCanvas) {
            ctx.drawImage(this.glCanvas, 0, 0);
        }
        // 2. 2D Overlay (Watermark, Candles Fallback, TPO, Extrema, Drawings, Crosshair)
        ctx.drawImage(this.ovCanvas, 0, 0);
        // 3. Y Axis
        ctx.drawImage(this.yCanvas, this.ovCanvas.width, 0);
        // 4. X Axis
        ctx.drawImage(this.xCanvas, 0, this.ovCanvas.height);
        // 5. Watermark ATAS / MCDash
        ctx.font = 'bold 12px "Inter","Segoe UI",Roboto,Arial,sans-serif';
        ctx.fillStyle = 'rgba(207, 216, 220, 0.75)';
        ctx.textAlign = 'right';
        const nowIso = new Date().toISOString().replace('T', ' ').substring(0, 19);
        ctx.fillText(`MCDash • ${this.symbol} • ${this.tfLabel(this.tf)} • ${nowIso} UTC`, totalW - 14, totalH - 10);
        // Trigger download
        const link = document.createElement('a');
        link.download = `mcdash-${this.symbol.toLowerCase()}-${this.tfLabel(this.tf)}-${Date.now()}.png`;
        link.href = exportCanvas.toDataURL('image/png');
        link.click();
    }
    resetToLive() {
        if (this.bars.len === 0)
            return;
        dispatch('view.resetToLive', {});
    }
    updateAutoFollowBtn(follow) {
        if (this.btnFollowEl) {
            this.btnFollowEl.classList.toggle('hidden', follow);
        }
        if (this.btLiveEl)
            this.btLiveEl.checked = follow;
    }
    resize() {
        const main = document.getElementById('chartMain');
        const dpr = window.devicePixelRatio || 1;
        const w = main.clientWidth || 800;
        const h = main.clientHeight || 500;
        this.glCanvas.width = w * dpr;
        this.glCanvas.height = h * dpr;
        this.ovCanvas.width = w * dpr;
        this.ovCanvas.height = h * dpr;
        const yAxis = document.getElementById('yAxis');
        this.yCanvas.width = (yAxis.clientWidth || 76) * dpr;
        this.yCanvas.height = (yAxis.clientHeight || h) * dpr;
        const xAxis = document.getElementById('xAxis') || this.xCanvas.parentElement;
        this.xCanvas.width = (xAxis.clientWidth || w) * dpr;
        this.xCanvas.height = (xAxis.clientHeight || 30) * dpr;
        this.vp.setSize(w * dpr, h * dpr, dpr);
        if (this.glCtx && this.glCtx.gl) {
            this.glCtx.gl.viewport(0, 0, w * dpr, h * dpr);
        }
    }
    // ------------------------------------------------------------ TV-0: actions API
    /** Jembatan efek samping untuk ActionRegistry (render, localStorage, fetch, TPO). */
    buildApi() {
        return {
            viewport: () => this.vp,
            barsLen: () => this.bars.len,
            priceRange: (a, b) => this.bars.priceRange(a, b),
            fitYToVisible: () => {
                const [lo, hi] = this.bars.priceRange(Math.max(0, Math.floor(this.vp.xMin)), Math.ceil(this.vp.xMax));
                if (lo < Infinity)
                    this.vp.fitY(lo, hi);
            },
            markDirty: () => this.markDirty(),
            afterViewportChange: () => this.onViewportChanged(),
            syncUI: () => {
                this.updateTfGroupUI();
                if (this.srcSelEl)
                    this.srcSelEl.value = state.source();
                if (this.setSrcSelEl)
                    this.setSrcSelEl.value = state.source();
                this.updateCntUI();
                this.syncSettingsUI();
                this.syncBottomToolbar();
                this.updateToolbarUI();
                this.updateDrawingSelectionUI();
                this.updateLegend();
                this.updateHint();
                this.markDirty();
            },
            syncIndicatorPanel: () => this.syncIndicatorPanel(),
            persistDrawings: () => this.drawingStore.saveToStorage(state.symbol()),
            persistKey: (k, v) => { try {
                localStorage.setItem(k, v);
            }
            catch { /* ignore */ } },
            clientSetTf: (tf) => this.client?.setTf(tf),
            clientSetSource: (src) => this.client?.setSource(src),
            refetch: () => { void this.refetchBars(); },
            loadDrawingsForSymbol: (sym) => this.drawingStore.loadFromStorage(sym),
            setFollowUI: (f) => this.updateAutoFollowBtn(f),
            updateSymbolForSource: (src) => this.updateSymbolForSource(src),
            tpoSetProfile: (tag) => { if (tag)
                this.tpoLastProfile = tag; this.tpo.setProfile(tag); },
            tpoToggleProfile: () => { const tag = this.tpo.toggleProfile(); if (tag)
                this.tpoLastProfile = tag; return tag; },
            tpoSetNPOC: (on) => this.tpo.setNPOC(on),
            tpoSetNVA: (on) => this.tpo.setNVA(on),
            tpoSetLetters: (on) => this.tpo.setLetters(on),
            getDrawing: (id) => this.drawingStore.getDrawing(id),
            drawingStore: () => this.drawingStore,
            openPanel: (panel, id) => this.openPanel(panel, id),
            snapshot: () => { void this.exportPNG(); },
        };
    }
    /** TV-3: buka panel/modal sesuai permintaan aksi ui.openPanel. */
    openPanel(panel, id) {
        if (panel === 'settings') {
            this.showSettingsTab('appearance');
        }
        else if (panel === 'indicators') {
            this.showSettingsTab('indicators');
        }
        else if (panel === 'data') {
            this.showSettingsTab('data');
        }
        else if (panel === 'scales') {
            this.showSettingsTab('scales');
        }
        else if (panel === 'shortcuts') {
            document.getElementById('shortcutsModal')?.classList.add('open');
        }
        else if (panel === 'goto') {
            this.openGoToDialog();
        }
        else if (panel === 'object' && id) {
            dispatch('drawing.select', { id }, { record: false });
            this.showSettingsTab('object');
        }
    }
    /** TV-3: context menu klik-kanan — 4 target: area chart, objek gambar, sumbu Y, sumbu X. */
    bindContextMenus() {
        const chartMain = document.getElementById('chartMain');
        const yAxis = document.getElementById('yAxis');
        const xAxis = document.getElementById('xAxis');
        if (chartMain) {
            chartMain.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                const rect = this.glCanvas.getBoundingClientRect();
                const dpr = window.devicePixelRatio || 1;
                const px = (e.clientX - rect.left) * dpr;
                const py = (e.clientY - rect.top) * dpr;
                const hit = this.drawingStore.hitTest(px, py, this.vp, this.bars);
                if (hit)
                    this.showObjectMenu(hit.drawing, e.clientX, e.clientY);
                else
                    this.showAreaMenu(px, py, e.clientX, e.clientY);
            });
        }
        yAxis?.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.showYAxisMenu(e.clientX, e.clientY);
        });
        xAxis?.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.showXAxisMenu(e.clientX, e.clientY);
        });
    }
    showAreaMenu(px, py, cx, cy) {
        const price = this.vp.screenToY(py);
        const time = this.vp.screenToX(px);
        const style = { ...this.drawingStore.defaultStyle };
        this.ctxMenu.show(cx, cy, [
            { label: 'Reset chart', action: () => dispatch('view.resetToLive', {}) },
            { label: 'Garis horizontal di harga ini', action: () => dispatch('drawing.add', { drawing: createDrawing('hline', [{ time, price }], style) }) },
            { label: 'Garis vertikal di waktu ini', action: () => dispatch('drawing.add', { drawing: createDrawing('vline', [{ time, price }], style) }) },
            { label: 'Zoom in', action: () => dispatch('view.zoom', { factor: 1 / 1.25, anchorPx: this.vp.w / 2, followOff: true }) },
            { label: 'Zoom out', action: () => dispatch('view.zoom', { factor: 1.25, anchorPx: this.vp.w / 2, followOff: true }) },
            { label: 'Snapshot PNG', action: () => dispatch('ui.snapshot', {}, { record: false }) },
            { label: 'Pengaturan chart…', action: () => dispatch('ui.openPanel', { panel: 'settings' }, { record: false }) },
            { label: 'Indikator…', action: () => dispatch('ui.openPanel', { panel: 'indicators' }, { record: false }) },
            { label: 'Shortcuts…', action: () => dispatch('ui.openPanel', { panel: 'shortcuts' }, { record: false }) },
        ]);
    }
    showObjectMenu(d, cx, cy) {
        this.ctxMenu.show(cx, cy, [
            { label: 'Properti…', action: () => dispatch('ui.openPanel', { panel: 'object', id: d.id }, { record: false }) },
            { label: 'Clone', action: () => dispatch('drawing.clone', { id: d.id }) },
            { label: d.locked ? 'Buka kunci' : 'Kunci', checked: d.locked, action: () => dispatch('drawing.mutate', { id: d.id, apply: (dd) => { dd.locked = !dd.locked; } }) },
            { label: 'Hapus', action: () => dispatch('drawing.remove', { id: d.id }) },
        ]);
    }
    showYAxisMenu(cx, cy) {
        this.ctxMenu.show(cx, cy, [
            { label: 'Auto fit', action: () => dispatch('view.setAutoFitY', { on: true }, { record: false }) },
            { label: 'Log scale', checked: state.priceLog(), action: () => dispatch('view.setPriceMode', { log: !state.priceLog() }, { record: false }) },
            { label: 'Invert scale', checked: state.priceInvert(), action: () => dispatch('view.setPriceMode', { invert: !state.priceInvert() }, { record: false }) },
            { label: 'Lock scale', checked: state.priceLocked(), action: () => dispatch('view.setPriceMode', { locked: !state.priceLocked() }, { record: false }) },
            { label: 'Reset price scale', action: () => dispatch('view.resetPriceScale', {}, { record: false }) },
        ]);
    }
    showXAxisMenu(cx, cy) {
        this.ctxMenu.show(cx, cy, [
            { label: 'Ke tanggal…', action: () => dispatch('ui.openPanel', { panel: 'goto' }, { record: false }) },
            { label: 'Reset time scale', action: () => dispatch('view.resetTimeScale', {}) },
        ]);
    }
    /** Effect: signal state -> objek live yang dipakai renderer + UI. */
    installEffects() {
        // settings & volume -> singleton settings + volFrac viewport
        effect(() => {
            const s = state.settings();
            Object.assign(settings.data, s);
            settings.save();
            this.applyVolumeFrac();
            this.markDirty();
        });
        // tool & seleksi drawing -> toolbar, panel objek, object tree, floating bar, cursor, hint
        effect(() => {
            state.activeTool();
            state.selectedDrawingId();
            state.drawingsVersion();
            state.cursorMode();
            state.stayInMode();
            this.updateToolbarUI();
            this.updateDrawingSelectionUI();
            this.renderObjTree();
            this.updateFloatBar();
            this.updateHint();
            if (this.chartMainEl) {
                const cm = state.cursorMode();
                this.chartMainEl.style.cursor =
                    state.activeTool() ? 'crosshair' : cm === 'hand' ? 'grab' : cm === 'pointer' ? 'pointer' : 'default';
            }
            this.markDirty();
        });
        // auto-follow -> tombol Live
        effect(() => {
            this.updateAutoFollowBtn(state.autoFollow());
        });
        // TV-1: Ctrl+Alt+H (sembunyikan semua gambar) -> render ulang
        effect(() => {
            state.drawingsHiddenAll();
            this.updateToolbarUI();
            this.markDirty();
        });
    }
    /** Terjemahkan ViewIntent dari PanZoom menjadi dispatch aksi view.*.
     *  Gesture (drag) memakai grup 'gesture'; roda mouse digabung per 250ms
     *  menjadi satu entri undo. */
    onViewIntent(intent) {
        const wheel = 'wheel' in intent && intent.wheel === true;
        const group = wheel ? 'wheel' : 'gesture';
        if (wheel) {
            beginGroup('wheel', 'Zoom roda');
            clearTimeout(this.wheelGroupTimer);
            this.wheelGroupTimer = window.setTimeout(() => endGroup('wheel'), 250);
        }
        switch (intent.kind) {
            case 'pan':
                dispatch('view.pan', { dxPx: intent.dxPx, dyPx: intent.dyPx, autoFitYOff: intent.autoFitYOff, followOff: intent.followOff }, { group });
                break;
            case 'zoom':
                dispatch('view.zoom', { factor: intent.factor, anchorPx: intent.anchorPx, followOff: intent.followOff }, { group });
                break;
            case 'zoomX':
                dispatch('view.zoomX', { factor: intent.factor, followOff: intent.followOff }, { group });
                break;
            case 'zoomYCenter':
                dispatch('view.zoomYCenter', { factor: intent.factor }, { group });
                break;
            case 'zoomXAt':
                // TV-2: drag pada sumbu bawah = zoom waktu di titik anchor (view.zoom sudah mendukung anchorPx)
                dispatch('view.zoom', { factor: intent.factor, anchorPx: intent.anchorPx, followOff: intent.followOff }, { group });
                break;
            case 'zoomBoth':
                // TV-2: Ctrl+wheel — zoom waktu + harga sekaligus di titik kursor (satu entri riwayat)
                dispatch('view.zoom', { factor: intent.factor, anchorPx: intent.anchorPx, followOff: intent.followOff }, { group });
                dispatch('view.zoomYAt', { factor: intent.factor, anchorPy: intent.anchorPy }, { group });
                break;
            case 'autoFitY':
                dispatch('view.setAutoFitY', { on: intent.on }, { record: false });
                break;
            case 'follow':
                dispatch('view.setFollow', { on: intent.on }, { record: false });
                break;
        }
    }
    markDirty() { this.dirty = true; }
    fitAndRender() {
        if (this.bars.len === 0)
            return;
        // Show last 120 bars (via aksi agar konsisten & terekam di signal)
        const show = Math.min(this.bars.len, 120);
        dispatch('view.setRange', {
            xMin: this.bars.len - show,
            xMax: this.bars.len + 5,
            autoFitY: true,
        }, { record: false });
        dispatch('view.setFollow', { on: true }, { record: false });
        // Fit Y to visible data
        const [lo, hi] = this.bars.priceRange(this.vp.xMin, this.vp.xMax);
        if (lo < Infinity)
            this.vp.fitY(lo, hi);
        dispatch('view.sync', {}, { record: false });
    }
    switchTf(tf) {
        dispatch('chart.setTf', { tf }, { record: false });
    }
    updatePrice(price) {
        // Harga live tampil di badge teal sumbu Y & data window kiri atas (gaya DeepChart)
        // auto-follow (streaming tick: mutasi langsung + sinkron signal, tanpa riwayat)
        if (state.autoFollow()) {
            this.vp.scrollToEnd(this.bars.len);
            if (this.vp.autoFitY) {
                const [lo, hi] = this.bars.priceRange(Math.max(0, this.vp.xMin), this.vp.xMax);
                if (lo < Infinity)
                    this.vp.fitY(lo, hi);
            }
            dispatch('view.sync', {}, { record: false });
        }
    }
    renderLoop = () => {
        if (this.dirty) {
            this.dirty = false;
            this.render();
        }
        this.rafId = requestAnimationFrame(this.renderLoop);
    };
    render() {
        const { glCtx, vp, bars, candles, volume, grid, axis, crosshair } = this;
        const gl = glCtx?.gl;
        if (gl) {
            // Clear WebGL canvas
            gl.clearColor(0.075, 0.09, 0.133, 1.0); // #131722
            gl.clear(gl.COLOR_BUFFER_BIT);
        }
        // Clear overlay canvas
        this.ovCtx.clearRect(0, 0, vp.w, vp.h);
        if (bars.len === 0)
            return;
        // Fit Y when scrolling/zooming X (only if autoFitY is active)
        if (vp.autoFitY) {
            const [lo, hi] = bars.priceRange(Math.max(0, vp.xMin), vp.xMax);
            if (lo < Infinity)
                vp.fitY(lo, hi);
        }
        // 1. (tanpa watermark besar — gaya DeepChart: hanya brand kecil kiri-bawah via .brand)
        // 2. Candles & Volume (WebGL if supported, otherwise Canvas 2D fallback)
        if (this.hasWebGL && glCtx) {
            const view = vp.clipView();
            candles.rebuild(bars, vp);
            candles.draw(glCtx, view);
            if (this.indVolume) {
                volume.rebuild(bars, vp);
                volume.draw(glCtx, view);
            }
        }
        else {
            this.drawCandles2D(vp, bars);
            if (this.indVolume)
                this.drawVolume2D(vp, bars);
        }
        // 3. Grid lines
        grid.draw(this.ovCtx, vp, this.tf);
        // (marker High/Low & garis ZigZag dihapus — nilai High/Low sudah tampil di
        //  legend OHLC kiri-atas, gaya DeepChart yang bersih tanpa ornamen berlebih)
        // 4. Draw TPO overlay (blocks, level lines, separators, nPOC) — hanya utk sumber utama
        if (this.source === 'main') {
            this.tpo.draw(this.ovCtx, vp, bars);
        }
        // 5. Draw user drawings (TV-1: Ctrl+Alt+H bisa menyembunyikan semuanya)
        if (!state.drawingsHiddenAll()) {
            this.drawingRenderer.draw(this.ovCtx, vp, bars, this.drawingStore);
        }
        // 6. Draw axes (clears axis canvases)
        const lastBarTs = bars.len > 0 ? bars.t[bars.len - 1] : 0;
        axis.drawY(this.yCtx, vp, this.tickSize, bars.lastPrice(), this.openPrice, lastBarTs, this.tf);
        axis.drawX(this.xCtx, vp, bars, this.tf);
        // 7. Draw crosshair on overlay and price/time badges on axes (on top of axis labels)
        crosshair.draw(this.ovCtx, this.yCtx, this.xCtx, vp, bars, this.tf, this.tickSize);
        this.updateLegend();
        this.updateHint();
        // 8. Current price horizontal line on overlay
        const lastP = bars.lastPrice();
        if (lastP > 0 && lastP >= vp.yMin && lastP <= vp.yMax) {
            const y = Math.round(vp.yToScreen(lastP)) + 0.5;
            const bull = lastP >= this.openPrice;
            const dpr = vp.dpr || 1;
            this.ovCtx.save();
            this.ovCtx.strokeStyle = bull ? '#26A69A' : '#EF5350';
            this.ovCtx.lineWidth = 1 * dpr;
            this.ovCtx.setLineDash([6 * dpr, 3 * dpr]);
            this.ovCtx.beginPath();
            this.ovCtx.moveTo(0, y);
            this.ovCtx.lineTo(vp.w, y);
            this.ovCtx.stroke();
            this.ovCtx.restore();
        }
    }
    /** Canvas 2D fallback for candlesticks (used if WebGL2 is not available) */
    drawCandles2D(vp, bars) {
        const ctx = this.ovCtx;
        const dpr = vp.dpr || 1;
        const iStart = Math.max(0, Math.floor(vp.xMin) - 1);
        const iEnd = Math.min(bars.len - 1, Math.ceil(vp.xMax) + 1);
        const candleWidth = Math.max(1, vp.barW * settings.data.bodyWidth * 2);
        const halfW = candleWidth / 2;
        ctx.save();
        for (let i = iStart; i <= iEnd; i++) {
            const o = bars.o[i], h = bars.h[i], l = bars.l[i], c = bars.c[i];
            const x = vp.xToScreen(i);
            const bull = c >= o;
            const color = bull ? settings.data.candleUp : settings.data.candleDown;
            const yO = vp.yToScreen(o);
            const yC = vp.yToScreen(c);
            const yH = vp.yToScreen(h);
            const yL = vp.yToScreen(l);
            // Wick
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(1, 1 * dpr);
            ctx.beginPath();
            ctx.moveTo(Math.round(x) + 0.5, Math.round(yH));
            ctx.lineTo(Math.round(x) + 0.5, Math.round(yL));
            ctx.stroke();
            // Body
            const topY = Math.min(yO, yC);
            const bodyH = Math.max(1, Math.abs(yO - yC));
            ctx.fillStyle = color;
            ctx.fillRect(x - halfW, topY, candleWidth, bodyH);
        }
        ctx.restore();
    }
    /** Canvas 2D fallback for volume bars (used if WebGL2 is not available) */
    drawVolume2D(vp, bars) {
        const ctx = this.ovCtx;
        const iStart = Math.max(0, Math.floor(vp.xMin) - 1);
        const iEnd = Math.min(bars.len - 1, Math.ceil(vp.xMax) + 1);
        let maxVol = 0;
        for (let i = iStart; i <= iEnd; i++) {
            if (bars.v[i] > maxVol)
                maxVol = bars.v[i];
        }
        if (maxVol <= 0)
            return;
        const volH = vp.chartH * vp.volFrac;
        const candleWidth = Math.max(1, vp.barW * settings.data.bodyWidth * 2);
        const halfW = candleWidth / 2;
        ctx.save();
        for (let i = iStart; i <= iEnd; i++) {
            const x = vp.xToScreen(i);
            const hBar = (bars.v[i] / maxVol) * volH * 0.95;
            const y = vp.h - hBar;
            const bull = bars.c[i] >= bars.o[i];
            ctx.globalAlpha = settings.data.volumeAlpha;
            ctx.fillStyle = bull ? settings.data.volumeUp : settings.data.volumeDown;
            ctx.fillRect(x - halfW, y, candleWidth, hBar);
        }
        ctx.restore();
    }
    /** Petunjuk interaktif di bottom toolbar (saat tool gambar aktif / ada seleksi). */
    updateHint() {
        const el = this.btHintEl;
        if (!el)
            return;
        if (this.drawingStore.activeTool) {
            const toolTitle = this.toolName(this.drawingStore.activeTool);
            el.textContent = this.drawingStore.pendingPoints.length === 0
                ? `✏️ ${toolTitle}: Sentuh / Klik titik 1 • Esc batal`
                : `✏️ Tarik ke titik 2 untuk menyelesaikan ${toolTitle}`;
        }
        else if (this.drawingStore.selectedIds.length > 0) {
            const n = this.drawingStore.selectedIds.length;
            el.textContent = `📌 ${n} gambar dipilih • Del untuk hapus`;
        }
        else {
            el.textContent = '';
        }
    }
    updateDrawingSelectionUI() {
        const selected = this.selDrawing() ?? null;
        if (this.btnDeleteSelectedEl) {
            this.btnDeleteSelectedEl.disabled = !selected;
            this.btnDeleteSelectedEl.style.opacity = selected ? '1' : '0.3';
        }
        if (selected && this.dtColorDotEl) {
            this.dtColorDotEl.style.backgroundColor = selected.style.color;
        }
        else if (this.dtColorDotEl) {
            this.dtColorDotEl.style.backgroundColor = this.drawingStore.defaultStyle.color;
        }
        this.syncObjectPanel();
    }
    // ------------------------------------------------------------ panel pengaturan objek drawing
    /** Objek drawing yang sedang dipilih (bila ada). */
    selDrawing() {
        return this.drawingStore.selectedId ? this.drawingStore.getDrawing(this.drawingStore.selectedId) : undefined;
    }
    /** TV-4: semua objek terpilih. */
    selDrawings() {
        return this.drawingStore.selectedIds.map(id => this.drawingStore.getDrawing(id)).filter((d) => !!d);
    }
    /** Terapkan mutasi style ke objek terpilih: simpan + render ulang + sinkron panel. */
    applyObjStyle(mut) {
        const d = this.selDrawing();
        if (!d)
            return;
        dispatch('drawing.mutate', { id: d.id, apply: mut });
    }
    /** Panel pengaturan OBJEK drawing — tiap objek punya settingan sendiri
     *  (warna, ketebalan, gaya garis, perpanjang, kunci, hapus). */
    bindObjectPanel() {
        this.buildSwatches(this.objColorsEl, () => this.selDrawing()?.style.color ?? '#2962FF', (c) => {
            this.applyObjStyle((d) => { d.style.color = c; });
        });
        this.bindSegmented(this.objWidthEl, () => {
            const d = this.selDrawing();
            return d ? String(d.style.width) : '2';
        }, (v) => {
            this.applyObjStyle((d) => { d.style.width = parseFloat(v) || 2; });
        });
        this.bindSegmented(this.objDashEl, () => {
            const d = this.selDrawing();
            return d ? dashKeyOf(d.style.dash) : 'solid';
        }, (v) => {
            this.applyObjStyle((d) => { d.style.dash = dashArrayOf(v); });
        });
        this.bindSegmented(this.objExtendEl, () => {
            const d = this.selDrawing();
            return d?.style.extend ?? 'none';
        }, (v) => {
            this.applyObjStyle((d) => { d.style.extend = v; });
        });
        if (this.objLockEl) {
            this.objLockEl.addEventListener('change', () => {
                const d = this.selDrawing();
                if (!d)
                    return;
                const on = this.objLockEl.checked;
                dispatch('drawing.mutate', { id: d.id, apply: (dd) => { dd.locked = on; } });
            });
        }
        if (this.objDeleteEl) {
            this.objDeleteEl.addEventListener('click', () => this.deleteSelectedDrawing());
        }
        // TV-4: edit teks objek
        if (this.objTextEl) {
            this.objTextEl.addEventListener('change', () => {
                const d = this.selDrawing();
                if (!d || d.type !== 'text')
                    return;
                const val = this.objTextEl.value;
                dispatch('drawing.mutate', { id: d.id, apply: (dd) => { dd.text = val; } });
            });
        }
        // TV-4: simpan gaya objek sebagai preset default tool-nya
        if (this.objAsDefaultEl) {
            this.objAsDefaultEl.addEventListener('click', () => {
                const d = this.selDrawing();
                if (!d)
                    return;
                dispatch('drawing.setToolStyle', {
                    type: d.type,
                    patch: { color: d.style.color, width: d.style.width, dash: d.style.dash, extend: d.style.extend },
                }, { record: false });
            });
        }
    }
    /** TV-4: bangun daftar input koordinat (time & price per titik) objek terpilih. */
    syncObjCoords(d) {
        const el = this.objCoordsEl;
        if (!el)
            return;
        el.innerHTML = '';
        d.points.forEach((p, i) => {
            const row = document.createElement('div');
            row.className = 'obj-coord';
            const lb = document.createElement('label');
            lb.textContent = `P${i + 1}`;
            const inT = document.createElement('input');
            inT.type = 'number';
            inT.step = 'any';
            inT.value = String(Math.round(p.time));
            inT.title = 'Waktu (unix detik)';
            inT.addEventListener('change', () => {
                const v = parseFloat(inT.value);
                if (Number.isFinite(v)) {
                    dispatch('drawing.mutate', { id: d.id, apply: (dd) => { dd.points[i].time = Math.round(v); } });
                }
                else
                    inT.value = String(Math.round(p.time));
            });
            const inP = document.createElement('input');
            inP.type = 'number';
            inP.step = 'any';
            inP.value = String(p.price);
            inP.title = 'Harga';
            inP.addEventListener('change', () => {
                const v = parseFloat(inP.value);
                if (Number.isFinite(v)) {
                    dispatch('drawing.mutate', { id: d.id, apply: (dd) => { dd.points[i].price = v; } });
                }
                else
                    inP.value = String(p.price);
            });
            row.append(lb, inT, inP);
            el.appendChild(row);
        });
    }
    /** Tampilkan/sembunyikan & isi panel objek sesuai seleksi saat ini. */
    syncObjectPanel() {
        const d = this.selDrawing();
        if (!this.objPanelEl)
            return;
        this.objPanelEl.classList.toggle('open', !!d);
        if (!d)
            return;
        if (this.objTitleEl)
            this.objTitleEl.textContent = this.toolName(d.type).toUpperCase();
        this.syncSwatches(this.objColorsEl, d.style.color);
        this.syncSegmented(this.objWidthEl, String(d.style.width));
        this.syncSegmented(this.objDashEl, dashKeyOf(d.style.dash));
        if (this.objExtendBlockEl)
            this.objExtendBlockEl.style.display = (d.type === 'trendline' || d.type === 'ray') ? '' : 'none';
        this.syncSegmented(this.objExtendEl, d.style.extend ?? 'none');
        if (this.objLockEl)
            this.objLockEl.checked = d.locked;
        // TV-4: blok teks hanya untuk tool text; koordinat selalu ditampilkan
        if (this.objTextBlockEl)
            this.objTextBlockEl.style.display = d.type === 'text' ? '' : 'none';
        if (this.objTextEl && d.type === 'text')
            this.objTextEl.value = d.text ?? '';
        this.syncObjCoords(d);
    }
    /** Hapus objek terpilih (dipakai tombol panel objek & toolbar & keyboard). */
    deleteSelectedDrawing() {
        if (this.drawingStore.selectedIds.length === 0)
            return;
        dispatch('drawing.removeMany', { ids: [...this.drawingStore.selectedIds] });
    }
    cycleDrawingColor() {
        const curColor = this.drawingStore.defaultStyle.color.toUpperCase();
        const idx = this.DRAW_COLORS.findIndex(c => c.toUpperCase() === curColor);
        const nextIdx = (idx + 1) % this.DRAW_COLORS.length;
        const nextColor = this.DRAW_COLORS[nextIdx];
        dispatch('drawing.setDefaultColor', { color: nextColor }, { record: false });
        if (this.dtColorDotEl) {
            this.dtColorDotEl.style.backgroundColor = nextColor;
        }
        // If objects are currently selected, also update their color
        for (const id of this.drawingStore.selectedIds) {
            dispatch('drawing.mutate', { id, apply: (d) => { d.style.color = nextColor; } });
        }
    }
    toolName(t) {
        switch (t) {
            case 'trendline': return 'Trendline';
            case 'hline': return 'Horizontal Line';
            case 'vline': return 'Vertical Line';
            case 'fibonacci': return 'Fibonacci';
            case 'rectangle': return 'Rectangle';
            case 'ray': return 'Ray';
            case 'crossline': return 'Cross Line';
            case 'ellipse': return 'Ellipse';
            case 'text': return 'Teks';
            case 'measure': return 'Ukur';
            default: return t;
        }
    }
    tfLabel(tf) {
        if (tf === 1)
            return '1m';
        if (tf === 5)
            return '5m';
        if (tf === 15)
            return '15m';
        if (tf === 60)
            return '1H';
        if (tf === 240)
            return '4H';
        if (tf === 1440)
            return 'D';
        return `${tf}m`;
    }
    detectTickSize(bars) {
        // detect from price precision
        let maxDec = 0;
        for (let i = 0; i < Math.min(bars.length, 20); i++) {
            const b = bars[i];
            for (const p of [b.o, b.h, b.l, b.c]) {
                const s = p.toString();
                const d = s.indexOf('.');
                if (d >= 0)
                    maxDec = Math.max(maxDec, s.length - d - 1);
            }
        }
        return Math.pow(10, -maxDec);
    }
}
/** Pemetaan kunci gaya garis ↔ array dash untuk panel pengaturan objek. */
function dashArrayOf(key) {
    if (key === 'dash')
        return [6, 4];
    if (key === 'dot')
        return [1.5, 3.5];
    return [];
}
function dashKeyOf(dash) {
    if (!dash || dash.length === 0)
        return 'solid';
    if (dash[0] <= 2)
        return 'dot';
    return 'dash';
}
