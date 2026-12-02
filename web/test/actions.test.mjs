// Tes unit registry aksi + riwayat undo/redo — TV-0.
// Memakai ActionApi palsu (Viewport & DrawingStore asli; sisanya stub).
// Jalankan: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Viewport } from '../dist/chart/viewport.js';
import { DrawingStore, createDrawing, pointsNeeded, fmtDur, timeToScreenX } from '../dist/chart/drawing.js';
import { BarBuffer } from '../dist/chart/data.js';
import { state } from '../dist/chart/state/chart-state.js';
import { registry, history, registerAllActions, dispatch, beginGroup, endGroup } from '../dist/chart/actions/index.js';
import { DEFAULT_SETTINGS } from '../dist/chart/state/settings-schema.js';

function makeFakeApi() {
  const vp = new Viewport();
  vp.setSize(1000, 500, 1);
  const store = new DrawingStore();
  const calls = { persistDrawings: 0, markDirty: 0, afterViewportChange: 0, syncUI: 0, refetch: 0, persistKeys: {} };
  const api = {
    viewport: () => vp,
    barsLen: () => 500,
    priceRange: (a, b) => [100, 200],
    fitYToVisible: () => { const [lo, hi] = api.priceRange(vp.xMin, vp.xMax); if (lo < Infinity) vp.fitY(lo, hi); },
    markDirty: () => { calls.markDirty++; },
    afterViewportChange: () => { calls.afterViewportChange++; },
    syncUI: () => { calls.syncUI++; },
    syncIndicatorPanel: () => {},
    persistDrawings: () => { calls.persistDrawings++; },
    persistKey: (k, v) => { calls.persistKeys[k] = v; },
    clientSetTf: () => {},
    clientSetSource: () => {},
    refetch: () => { calls.refetch++; },
    loadDrawingsForSymbol: () => {},
    setFollowUI: () => {},
    updateSymbolForSource: () => {},
    tpoSetProfile: () => {},
    tpoToggleProfile: () => 'S',
    tpoSetNPOC: () => {},
    tpoSetNVA: () => {},
    tpoSetLetters: () => {},
    getDrawing: (id) => store.getDrawing(id),
    drawingStore: () => store,
    openPanel: () => {},
    snapshot: () => {},
  };
  return { api, vp, store, calls };
}

function setup() {
  history.clear();
  const { api, vp, store, calls } = makeFakeApi();
  registry.setApi(api);
  registerAllActions(api); // register() akan throw bila duplikat — sengaja tidak dipanggil ulang
  return { api, vp, store, calls };
}

// registerAllActions hanya sekali per proses; tes memakai state global yang sama.
let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  setup();
}

test('view.zoom tercatat di riwayat; undo mengembalikan viewport, redo mengulang', () => {
  boot();
  const { vp } = setupFresh();
  const before = { xMin: vp.xMin, xMax: vp.xMax };
  dispatch('view.zoom', { factor: 1.5, anchorPx: vp.w / 2, followOff: true });
  assert.notEqual(vp.xMin, before.xMin);
  assert.equal(state.autoFollow(), false);
  assert.ok(history.canUndo());
  history.undo();
  assert.equal(vp.xMin, before.xMin);
  assert.equal(vp.xMax, before.xMax);
  assert.equal(state.autoFollow(), true);
  history.redo();
  assert.notEqual(vp.xMin, before.xMin);
  assert.equal(state.autoFollow(), false);
});

test('gesture pan terkelompok menjadi SATU entri undo', () => {
  boot();
  const { vp } = setupFresh();
  const before = vp.xMin;
  beginGroup('gesture', 'Gesture chart');
  dispatch('view.pan', { dxPx: 10, dyPx: 0, followOff: true }, { group: 'gesture' });
  dispatch('view.pan', { dxPx: 10, dyPx: 0 }, { group: 'gesture' });
  dispatch('view.pan', { dxPx: 10, dyPx: 0 }, { group: 'gesture' });
  endGroup('gesture');
  assert.equal(history.depth, 1); // 3 pan = 1 entri
  const after3 = vp.xMin;
  assert.notEqual(after3, before);
  history.undo();
  assert.equal(vp.xMin, before); // sekali undo -> kembali ke awal gesture
  history.redo();
  assert.equal(vp.xMin, after3);
});

test('view.resetToLive bisa di-undo', () => {
  boot();
  const { vp } = setupFresh();
  dispatch('view.pan', { dxPx: 200, dyPx: 0, followOff: true });
  const moved = { xMin: vp.xMin, follow: state.autoFollow() };
  assert.equal(moved.follow, false);
  dispatch('view.resetToLive', {});
  assert.equal(state.autoFollow(), true);
  assert.ok(vp.xMax >= 500); // scrollToEnd(500)
  history.undo(); // undo resetToLive
  assert.equal(vp.xMin, moved.xMin);
  assert.equal(state.autoFollow(), false);
});

test('drawing.add lalu undo -> hilang & seleksi kembali; redo -> muncul lagi', () => {
  boot();
  const { store } = setupFresh();
  const d = createDrawing('hline', [{ time: 100, price: 1950 }], { color: '#2962FF', width: 1.5 });
  dispatch('drawing.add', { drawing: d });
  assert.equal(store.drawings.length, 1);
  assert.equal(state.selectedDrawingId(), d.id);
  history.undo();
  assert.equal(store.drawings.length, 0);
  assert.equal(state.selectedDrawingId(), null);
  history.redo();
  assert.equal(store.drawings.length, 1);
  assert.equal(state.selectedDrawingId(), d.id);
});

test('drawing.remove mengembalikan objek pada indeks semula saat undo', () => {
  boot();
  const { store } = setupFresh();
  const d1 = createDrawing('hline', [{ time: 1, price: 1 }], {});
  const d2 = createDrawing('vline', [{ time: 2, price: 2 }], {});
  const d3 = createDrawing('hline', [{ time: 3, price: 3 }], {});
  dispatch('drawing.add', { drawing: d1 });
  dispatch('drawing.add', { drawing: d2 });
  dispatch('drawing.add', { drawing: d3 });
  history.clear();
  dispatch('drawing.remove', { id: d2.id });
  assert.deepEqual(store.drawings.map(x => x.id), [d1.id, d3.id]);
  history.undo();
  assert.deepEqual(store.drawings.map(x => x.id), [d1.id, d2.id, d3.id]);
});

test('drawing.mutate (drag) undo mengembalikan points awal', () => {
  boot();
  const { store } = setupFresh();
  const d = createDrawing('trendline', [{ time: 10, price: 100 }, { time: 20, price: 110 }], { color: '#FFF', width: 2 });
  dispatch('drawing.add', { drawing: d });
  history.clear();
  const before = structuredClone(d);
  // simulasi drag: mutasi live saat gesture, lalu commit via mutate
  d.points[1].price = 999;
  dispatch('drawing.mutate', { id: d.id, before }, { group: 'drag' });
  assert.equal(store.getDrawing(d.id).points[1].price, 999);
  history.undo();
  assert.equal(store.getDrawing(d.id).points[1].price, 110);
  history.redo();
  assert.equal(store.getDrawing(d.id).points[1].price, 999);
});

test('drawing.clearAll ter-undo', () => {
  boot();
  const { store } = setupFresh();
  dispatch('drawing.add', { drawing: createDrawing('hline', [{ time: 1, price: 1 }], {}) });
  dispatch('drawing.add', { drawing: createDrawing('vline', [{ time: 2, price: 2 }], {}) });
  history.clear();
  dispatch('drawing.clearAll', {});
  assert.equal(store.drawings.length, 0);
  history.undo();
  assert.equal(store.drawings.length, 2);
});

test('aksi record:false (setVolume, setTf, setTool) TIDAK masuk riwayat', () => {
  boot();
  const { calls } = setupFresh();
  history.clear();
  dispatch('chart.setVolume', { on: false }, { record: false });
  dispatch('chart.setTf', { tf: 15 }, { record: false });
  dispatch('drawing.setTool', { tool: 'hline' }, { record: false });
  assert.equal(history.depth, 0);
  assert.equal(state.indVolume(), false);
  assert.equal(state.tf(), 15);
  assert.equal(state.activeTool(), 'hline');
  assert.ok(calls.refetch > 0); // setTf memicu refetch
});

test('chart.setSetting: validasi & clamp; key tidak dikenal melempar error', () => {
  boot();
  setupFresh();
  dispatch('chart.setSetting', { key: 'bodyWidth', value: 99 }, { record: false });
  assert.equal(state.settings().bodyWidth, 0.5); // di-clamp ke batas atas
  dispatch('chart.setSetting', { key: 'candleUp', value: '#FFD700' }, { record: false });
  assert.equal(state.settings().candleUp, '#FFD700');
  assert.throws(() => dispatch('chart.setSetting', { key: 'candleUp', value: 'merah' }, { record: false }));
  assert.throws(() => dispatch('chart.setSetting', { key: 'reticulatingSplines', value: 1 }, { record: false }));
  dispatch('chart.resetSettings', {}, { record: false });
  assert.deepEqual(state.settings(), DEFAULT_SETTINGS);
});

test('chart.setTf menolak nilai di luar pilihan', () => {
  boot();
  setupFresh();
  assert.throws(() => dispatch('chart.setTf', { tf: 7 }, { record: false }));
});

test('aksi tidak dikenal melempar error', () => {
  boot();
  setupFresh();
  assert.throws(() => dispatch('view.tidakAda', {}));
});

test('riwayat dibatasi (limit) dan aksi baru mengosongkan redo', () => {
  boot();
  const { vp } = setupFresh();
  history.clear();
  for (let i = 0; i < 120; i++) dispatch('view.pan', { dxPx: 1, dyPx: 0 });
  assert.ok(history.depth <= 100);
  history.undo();
  assert.ok(history.canRedo());
  dispatch('view.pan', { dxPx: 5, dyPx: 0 }); // aksi baru -> redo bersih
  assert.equal(history.canRedo(), false);
  assert.ok(vp.xMin !== undefined);
});

test('TV-1 drawing.toggleHiddenAll: toggle + undo/redo + set eksplisit', () => {
  setupFresh();
  assert.equal(state.drawingsHiddenAll(), false);
  dispatch('drawing.toggleHiddenAll', {});
  assert.equal(state.drawingsHiddenAll(), true);
  history.undo();
  assert.equal(state.drawingsHiddenAll(), false);
  history.redo();
  assert.equal(state.drawingsHiddenAll(), true);
  dispatch('drawing.toggleHiddenAll', { on: false });
  assert.equal(state.drawingsHiddenAll(), false);
});

test('TV-2 view.panBars: geser per-bar + undo', () => {
  const { vp } = setupFresh();
  vp.xMin = 100; vp.xMax = 200;
  dispatch('view.panBars', { bars: 5 });
  assert.equal(vp.xMin, 105);
  assert.equal(vp.xMax, 205);
  history.undo();
  assert.equal(vp.xMin, 100);
  assert.equal(vp.xMax, 200);
});

test('TV-2 view.goToIndex: lompat ke bar (go to date) + undo', () => {
  const { vp } = setupFresh();
  vp.xMin = 0; vp.xMax = 100;
  dispatch('view.goToIndex', { index: 400 });
  assert.equal(vp.xMax, 405);
  assert.equal(vp.xMax - vp.xMin, 100); // lebar tampilan dipertahankan
  history.undo();
  assert.equal(vp.xMin, 0);
  assert.equal(vp.xMax, 100);
});

test('TV-2 view.setPriceMode: log/invert/lock tercermin di state & tidak terekam', () => {
  const { vp } = setupFresh();
  dispatch('view.setPriceMode', { log: true }, { record: false });
  assert.equal(state.priceLog(), true);
  assert.equal(vp.logY, true);
  dispatch('view.setPriceMode', { invert: true }, { record: false });
  assert.equal(state.priceInvert(), true);
  dispatch('view.setPriceMode', { locked: true }, { record: false });
  assert.equal(state.priceLocked(), true);
  assert.equal(vp.yLocked, true);
  assert.equal(history.canUndo(), false); // record:false tidak masuk riwayat
});

test('TV-2 view.resetPriceScale: buka kunci + auto-fitY', () => {
  const { vp } = setupFresh();
  vp.yLocked = true;
  state.priceLocked.set(true);
  dispatch('view.resetPriceScale', {}, { record: false });
  assert.equal(vp.yLocked, false);
  assert.equal(vp.autoFitY, true);
  assert.equal(state.priceLocked(), false);
});

test('TV-2 Viewport log/invert: round-trip yToScreen->screenToY konsisten', () => {
  const vp = new Viewport();
  vp.setSize(1000, 500, 1);
  vp.yMin = 100; vp.yMax = 200;
  for (const mode of [{ logY: true }, { invertY: true }, { logY: true, invertY: true }]) {
    vp.setPriceMode(mode);
    for (const p of [110, 150, 190]) {
      const rt = vp.screenToY(vp.yToScreen(p));
      assert.ok(Math.abs(rt - p) < 1e-6 * p, `roundtrip p=${p} mode=${JSON.stringify(mode)} -> ${rt}`);
    }
  }
  vp.setPriceMode({ logY: false, invertY: false });
});

test('TV-2 yLocked: fitY diabaikan sampai force / unlock', () => {
  const vp = new Viewport();
  vp.yMin = 100; vp.yMax = 200;
  vp.setPriceMode({ yLocked: true });
  vp.fitY(1, 2);
  assert.equal(vp.yMin, 100); // dikunci
  vp.fitY(1, 2, 0.05, true);
  assert.ok(vp.yMin < 1); // force tetap jalan
  vp.setPriceMode({ yLocked: false });
  vp.yMin = 100; vp.yMax = 200;
  vp.fitY(50, 60);
  assert.ok(vp.yMin < 50);
});

// --- helper: reset state global antar tes ---
function setupFresh() {
  history.clear();
  const { api, vp, store, calls } = makeFakeApi();
  registry.setApi(api);
  // kembalikan state default
  state.symbol.set('XAUUSDT');
  state.tf.set(60);
  state.source.set('main');
  state.barCount.set(500);
  state.indVolume.set(true);
  state.autoFollow.set(true);
  state.activeTool.set(null);
  state.selectedDrawingId.set(null);
  state.drawingsHiddenAll.set(false);
  state.magnetMode.set('off');
  state.clipboard.set([]);
  store.presets = {};
  state.priceLog.set(false);
  state.priceInvert.set(false);
  state.priceLocked.set(false);
  state.settings.set({ ...DEFAULT_SETTINGS });
  store.clearAll();
  return { api, vp, store, calls };
}

test('TV-3 drawing.clone: duplikasi + offset, undo menghapus clone', () => {
  const { store } = setupFresh();
  dispatch('drawing.add', { drawing: { id: 'orig-1', type: 'hline', points: [{ time: 100, price: 2000 }], style: { color: '#FFD700', width: 1 }, visible: true, locked: false } });
  const n0 = store.drawings.length;
  dispatch('drawing.clone', { id: 'orig-1' });
  assert.equal(store.drawings.length, n0 + 1);
  const clone = store.drawings.find(d => d.id !== 'orig-1');
  assert.equal(clone.type, 'hline');
  assert.ok(clone.points[0].time > 100, 'clone di-offset di sumbu waktu');
  assert.equal(state.selectedDrawingId(), clone.id);
  history.undo();
  assert.equal(store.drawings.length, n0);
  assert.equal(store.drawings[0].id, 'orig-1');
  history.redo();
  assert.equal(store.drawings.length, n0 + 1);
});

test('TV-3 view.resetTimeScale: kembali ke ~120 bar di ujung + terekam', () => {
  const { vp } = setupFresh();
  vp.xMin = 0; vp.xMax = 500;
  dispatch('view.resetTimeScale', {});
  assert.equal(vp.xMax, 505);
  assert.equal(vp.xMin, 505 - 120);
  history.undo();
  assert.equal(vp.xMin, 0);
  assert.equal(vp.xMax, 500);
});

test('TV-3 ui.openPanel & ui.snapshot tidak masuk riwayat', () => {
  setupFresh();
  const before = history.canUndo();
  dispatch('ui.openPanel', { panel: 'settings' }, { record: false });
  dispatch('ui.snapshot', {}, { record: false });
  assert.equal(history.canUndo(), before);
});

// --- TV-4: sistem drawing lengkap ---

test('TV-4 pointsNeeded: 1 titik untuk hline/vline/crossline/text, 2 untuk lainnya', () => {
  assert.equal(pointsNeeded('hline'), 1);
  assert.equal(pointsNeeded('vline'), 1);
  assert.equal(pointsNeeded('crossline'), 1);
  assert.equal(pointsNeeded('text'), 1);
  assert.equal(pointsNeeded('trendline'), 2);
  assert.equal(pointsNeeded('ray'), 2);
  assert.equal(pointsNeeded('ellipse'), 2);
  assert.equal(pointsNeeded('measure'), 2);
});

test('TV-4 createDrawing: tipe baru dapat dibuat dengan warna & dash default', () => {
  const c = createDrawing('crossline', [{ time: 10, price: 100 }]);
  assert.equal(c.type, 'crossline');
  assert.deepEqual(c.style.dash, [4, 4]);
  const t = createDrawing('text', [{ time: 10, price: 100 }]);
  assert.equal(t.text, 'Teks');
  const m = createDrawing('measure', [{ time: 0, price: 100 }, { time: 60, price: 101 }]);
  assert.equal(m.points.length, 2);
});

test('TV-4 multi-select: drawing.select additive menambah & melepas seleksi', () => {
  const { store } = setupFresh();
  dispatch('drawing.add', { drawing: { id: 'a', type: 'hline', points: [{ time: 1, price: 1 }], style: { color: '#fff', width: 1 }, visible: true, locked: false } });
  dispatch('drawing.add', { drawing: { id: 'b', type: 'hline', points: [{ time: 2, price: 2 }], style: { color: '#fff', width: 1 }, visible: true, locked: false } }, { record: false });
  dispatch('drawing.select', { id: 'a' }, { record: false });
  dispatch('drawing.select', { id: 'b', additive: true }, { record: false });
  assert.deepEqual([...store.selectedIds].sort(), ['a', 'b']);
  assert.equal(state.selectedDrawingId(), 'a');
  dispatch('drawing.select', { id: 'b', additive: true }, { record: false });
  assert.deepEqual(store.selectedIds, ['a']);
});

test('TV-4 drawing.nudge: geser semua terpilih + undo satu entri', () => {
  const { store } = setupFresh();
  dispatch('drawing.add', { drawing: { id: 'a', type: 'hline', points: [{ time: 100, price: 50 }], style: { color: '#fff', width: 1 }, visible: true, locked: false } }, { record: false });
  dispatch('drawing.add', { drawing: { id: 'b', type: 'trendline', points: [{ time: 100, price: 50 }, { time: 200, price: 60 }], style: { color: '#fff', width: 2 }, visible: true, locked: false } }, { record: false });
  dispatch('drawing.select', { id: 'a' }, { record: false });
  dispatch('drawing.select', { id: 'b', additive: true }, { record: false });
  dispatch('drawing.nudge', { dTime: 60, dPrice: 1 });
  assert.equal(store.getDrawing('a').points[0].time, 160);
  assert.equal(store.getDrawing('a').points[0].price, 51);
  assert.equal(store.getDrawing('b').points[1].time, 260);
  history.undo();
  assert.equal(store.getDrawing('a').points[0].time, 100);
  assert.equal(store.getDrawing('b').points[1].price, 60);
});

test('TV-4 drawing.removeMany: hapus banyak sekaligus + undo mengembalikan', () => {
  const { store } = setupFresh();
  dispatch('drawing.add', { drawing: { id: 'a', type: 'hline', points: [{ time: 1, price: 1 }], style: { color: '#fff', width: 1 }, visible: true, locked: false } }, { record: false });
  dispatch('drawing.add', { drawing: { id: 'b', type: 'vline', points: [{ time: 2, price: 0 }], style: { color: '#fff', width: 1 }, visible: true, locked: false } }, { record: false });
  dispatch('drawing.removeMany', { ids: ['a', 'b'] });
  assert.equal(store.drawings.length, 0);
  history.undo();
  assert.equal(store.drawings.length, 2);
  assert.deepEqual([...store.selectedIds].sort(), ['a', 'b']);
});

test('TV-4 copy/paste: clipboard terisi & paste membuat objek baru terekam', () => {
  const { store } = setupFresh();
  dispatch('drawing.add', { drawing: { id: 'a', type: 'rectangle', points: [{ time: 10, price: 100 }, { time: 20, price: 90 }], style: { color: '#2962FF', width: 1.5 }, visible: true, locked: false } }, { record: false });
  dispatch('drawing.select', { id: 'a' }, { record: false });
  dispatch('drawing.copy', {}, { record: false });
  assert.equal(state.clipboard().length, 1);
  assert.equal(history.canUndo(), false); // copy tidak terekam
  dispatch('drawing.paste', {});
  assert.equal(store.drawings.length, 2);
  const pasted = store.drawings.find(d => d.id !== 'a');
  assert.ok(pasted.points[0].time > 10); // offset
  history.undo();
  assert.equal(store.drawings.length, 1);
});

test('TV-4 setMagnet & setToolStyle: tidak terekam, tersimpan di state/preset', () => {
  const { store, calls } = setupFresh();
  dispatch('drawing.setMagnet', { mode: 'strong' }, { record: false });
  assert.equal(state.magnetMode(), 'strong');
  assert.equal(calls.persistKeys['mcdash.drawing.magnet'], 'strong');
  dispatch('drawing.setToolStyle', { type: 'trendline', patch: { color: '#FF0000', width: 3 } }, { record: false });
  assert.equal(store.presets.trendline.color, '#FF0000');
  assert.equal(store.defaultFor('trendline').color, '#FF0000');
  assert.equal(store.defaultFor('trendline').width, 3);
  assert.equal(history.canUndo(), false);
});

test('TV-4 lockSelected: kunci semua terpilih + undo', () => {
  const { store } = setupFresh();
  dispatch('drawing.add', { drawing: { id: 'a', type: 'hline', points: [{ time: 1, price: 1 }], style: { color: '#fff', width: 1 }, visible: true, locked: false } }, { record: false });
  dispatch('drawing.select', { id: 'a' }, { record: false });
  dispatch('drawing.lockSelected', { locked: true });
  assert.equal(store.getDrawing('a').locked, true);
  history.undo();
  assert.equal(store.getDrawing('a').locked, false);
});

test('TV-4 store: hitTest mengenai tipe baru (ray, crossline, ellipse, text, measure)', () => {
  const { store, vp } = setupFresh();
  const bars = new BarBuffer();
  const t0 = 1700000000;
  for (let i = 0; i < 100; i++) bars.upsert({ t: t0 + i * 60, o: 100 + i, h: 101 + i, l: 99 + i, c: 100.5 + i, v: 10 });
  vp.setSize(1000, 500, 1);
  vp.xMin = 0; vp.xMax = 100; vp.fitY(90, 200, 0.05, true);
  const mk = (id, type, pts) => ({ id, type, points: pts, style: { color: '#fff', width: 1 }, visible: true, locked: false });
  store.drawings = [
    mk('r1', 'ray', [{ time: t0, price: 100 }, { time: t0 + 60 * 10, price: 120 }]),
    mk('c1', 'crossline', [{ time: t0 + 60 * 50, price: 150 }]),
    mk('e1', 'ellipse', [{ time: t0 + 60 * 20, price: 110 }, { time: t0 + 60 * 40, price: 140 }]),
    mk('t1', 'text', [{ time: t0 + 60 * 70, price: 160 }]),
    mk('m1', 'measure', [{ time: t0, price: 100 }, { time: t0 + 60 * 80, price: 180 }]),
  ];
  const X = (t) => timeToScreenX(t, vp, bars);
  const Y = (p) => vp.yToScreen(p);
  assert.equal(store.hitTest(X(t0 + 60 * 8), Y(116), vp, bars)?.drawing.id, 'r1'); // di garis ray (t+480 → harga 116)
  assert.equal(store.hitTest(X(t0 + 60 * 50), Y(100), vp, bars)?.drawing.id, 'c1'); // garis vertikal crossline
  assert.equal(store.hitTest(X(t0 + 60 * 30), Y(115), vp, bars)?.drawing.id, 'e1'); // dalam ellipse, jauh dari measure
  assert.equal(store.hitTest(X(t0 + 60 * 70), Y(160), vp, bars)?.drawing.id, 't1'); // dekat teks
  assert.equal(store.hitTest(X(t0 + 60 * 60), Y(160), vp, bars)?.drawing.id, 'm1'); // di garis measure (t+3600 → harga 160)
});

test('TV-4 fmtDur: format durasi measure', () => {
  assert.equal(fmtDur(45), '45d');
  assert.equal(fmtDur(300), '5m');
  assert.equal(fmtDur(5400), '1j 30m');
  assert.equal(fmtDur(90000), '25j');
  assert.equal(fmtDur(86400 * 3), '3hr');
});

// ===== Porting TV: object tree actions =====
test('porting: setVisible/setLocked terekam & bisa undo/redo', () => {
  const { vp, store, api } = setupFresh();
  void vp;
  const t0 = 1_700_000_000;
  const d = createDrawing('hline', [{ time: t0, price: 100 }]);
  dispatch('drawing.add', { drawing: d });
  assert.equal(store.getDrawing(d.id).visible, true);
  dispatch('drawing.setVisible', { id: d.id, visible: false });
  assert.equal(store.getDrawing(d.id).visible, false);
  dispatch('drawing.setLocked', { id: d.id, locked: true });
  assert.equal(store.getDrawing(d.id).locked, true);
  history.undo(); // buka lock
  assert.equal(store.getDrawing(d.id).locked, false);
  history.undo(); // tampilkan lagi
  assert.equal(store.getDrawing(d.id).visible, true);
  history.redo(); history.redo();
  assert.equal(store.getDrawing(d.id).visible, false);
  assert.equal(store.getDrawing(d.id).locked, true);
  void api;
});

test('porting: setAllVisible & lockAll terekam dan bisa di-undo', () => {
  const { store } = setupFresh();
  const t0 = 1_700_000_000;
  for (let i = 0; i < 3; i++) dispatch('drawing.add', { drawing: createDrawing('hline', [{ time: t0 + i * 60, price: 100 + i }]) });
  dispatch('drawing.setAllVisible', { visible: false });
  dispatch('drawing.lockAll', { locked: true });
  assert.ok(store.drawings.every(d => !d.visible && d.locked));
  history.undo(); // batal lockAll
  assert.ok(store.drawings.every(d => !d.locked));
  history.undo(); // batal setAllVisible
  assert.ok(store.drawings.every(d => d.visible));
});

test('porting: setAllVisible mengembalikan visible lama saat undo', () => {
  const { store } = setupFresh();
  const t0 = 1_700_000_000;
  const a = createDrawing('hline', [{ time: t0, price: 100 }]);
  const b = createDrawing('vline', [{ time: t0 + 60, price: 100 }]);
  dispatch('drawing.add', { drawing: a });
  dispatch('drawing.add', { drawing: b });
  dispatch('drawing.setVisible', { id: a.id, visible: false }); // a sudah hidden
  dispatch('drawing.setAllVisible', { visible: false });
  assert.equal(store.getDrawing(a.id).visible, false);
  assert.equal(store.getDrawing(b.id).visible, false);
  history.undo(); // batal setAllVisible → a tetap false, b kembali true
  assert.equal(store.getDrawing(a.id).visible, false);
  assert.equal(store.getDrawing(b.id).visible, true);
});

test('porting: cursorMode & stayInMode tidak terekam di riwayat', () => {
  setupFresh();
  dispatch('drawing.setCursorMode', { mode: 'hand' }, { record: false });
  dispatch('drawing.setStayInMode', { on: true }, { record: false });
  assert.equal(state.cursorMode(), 'hand');
  assert.equal(state.stayInMode(), true);
  assert.equal(history.canUndo(), false); // tidak ada entri baru
});
