// ChartState — SATU SUMBER STATE chart dalam bentuk signal reaktif.
// TV-0: state yang bisa di-undo (viewport, drawings) + state sesi tampilan
// (tf, source, settings, dst.) tinggal di sini; UI membacanya, dan SEMUA
// mutasi setelah init melewati dispatch() (actions/registry.ts).
//
// Catatan: objek live (Viewport, DrawingStore) tetap dipakai renderer dan
// disinkronkan dari signal di sini lewat effect() di app.ts.
import { signal, computed } from '../kernel/signal.js';
import { DEFAULT_SETTINGS } from './settings-schema.js';
export function snapViewport(vp) {
    return { xMin: vp.xMin, xMax: vp.xMax, yMin: vp.yMin, yMax: vp.yMax, autoFitY: vp.autoFitY };
}
export function applyViewportSnap(vp, s) {
    vp.xMin = s.xMin;
    vp.xMax = s.xMax;
    vp.yMin = s.yMin;
    vp.yMax = s.yMax;
    vp.autoFitY = s.autoFitY;
}
export const TF_CHOICES = [1, 5, 15, 60, 240, 1440];
export const BAR_COUNT_CHOICES = [500, 2000, 20000];
export const state = {
    symbol: signal('XAUUSDT'),
    tf: signal(60),
    source: signal('main'),
    barCount: signal(500),
    indVolume: signal(true),
    autoFollow: signal(true),
    viewport: signal({ xMin: 0, xMax: 125, yMin: 0, yMax: 1, autoFitY: true }),
    activeTool: signal(null),
    selectedDrawingId: signal(null),
    /** dinaikkan setiap ada mutasi DrawingStore (add/remove/mutate) agar UI bereaksi. */
    drawingsVersion: signal(0),
    tpoProfile: signal(null),
    showNPOC: signal(true),
    showNVA: signal(true),
    showLetters: signal(true),
    /** TV-1: Ctrl+Alt+H — sembunyikan semua gambar sekaligus. */
    drawingsHiddenAll: signal(false),
    /** TV-4: mode magnet default — 'off' | 'weak' (snap ke tick) | 'strong' (snap ke OHLC bar). Ctrl saat drag = strong sementara. */
    magnetMode: signal('off'),
    /** TV-4: clipboard internal untuk Ctrl+C / Ctrl+V objek gambar. */
    clipboard: signal([]),
    /** Porting TV: mode kursor — 'cross' (buat/pilih), 'pointer' (pilih saja), 'hand' (geser chart). */
    cursorMode: signal('cross'),
    /** Porting TV: tetap dalam mode drawing setelah objek dibuat (tool tidak nonaktif). */
    stayInMode: signal(false),
    settings: signal({ ...DEFAULT_SETTINGS }),
    // TV-2: mode skala harga (mirror dari Viewport, untuk UI menu & tes)
    priceLog: signal(false),
    priceInvert: signal(false),
    priceLocked: signal(false),
};
/** Sumber utama — TPO & harga live hanya berlaku di sini. */
export const isMainSource = computed(() => state.source() === 'main');
