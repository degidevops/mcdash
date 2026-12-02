// TV-5: tes gaya chart (settings schema + CandleRenderer multi-style)
import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSetting, CHART_STYLES, DEFAULT_SETTINGS } from '../dist/chart/state/settings-schema.js';
import { CandleRenderer } from '../dist/chart/candles.js';
import { BarBuffer } from '../dist/chart/data.js';
import { Viewport } from '../dist/chart/viewport.js';
import { settings } from '../dist/chart/settings.js';

function mkBars(n = 200, startPrice = 100) {
  const b = new BarBuffer();
  const t0 = 1_700_000_000;
  for (let i = 0; i < n; i++) {
    const o = startPrice + Math.sin(i / 7) * 2;
    const c = o + (i % 3 === 0 ? 1.5 : -1.2);
    b.upsert({ t: t0 + i * 60, o, h: Math.max(o, c) + 0.5, l: Math.min(o, c) - 0.5, c, v: 10 + i });
  }
  return b;
}

function mkVp(bars) {
  const vp = new Viewport();
  vp.setSize(1200, 600, 1);
  vp.xMin = 0; vp.xMax = bars.len - 1;
  const { lo, hi } = bars.priceRange();
  vp.fitY(lo, hi, 0.1);
  return vp;
}

test('TV-5 sanitizeSetting: chartStyle valid semua, invalid ditolak', () => {
  for (const s of CHART_STYLES) {
    const r = sanitizeSetting('chartStyle', s);
    assert.equal(r.ok, true, `style ${s} harus valid`);
    assert.equal(r.value, s);
  }
  assert.equal(sanitizeSetting('chartStyle', 'rainbow').ok, false);
  assert.equal(sanitizeSetting('chartStyle', 42).ok, false);
  assert.equal(sanitizeSetting('lineColor', '#2962FF').ok, true);
  assert.equal(sanitizeSetting('lineColor', 'blue').ok, false);
  assert.equal(DEFAULT_SETTINGS.chartStyle, 'candle');
});

test('TV-5 CandleRenderer: semua gaya menghasilkan vertex > 0', () => {
  const bars = mkBars(200);
  const vp = mkVp(bars);
  const r = new CandleRenderer();
  for (const s of CHART_STYLES) {
    settings.data.chartStyle = s;
    r.rebuild(bars, vp);
    assert.ok(r.vertexCount > 0, `style ${s} harus punya vertex`);
  }
  // candle = 3 quad/bar = 18 verts/bar; hollow bull bisa lebih (outline 6 quad)
  settings.data.chartStyle = 'candle';
  r.rebuild(bars, vp);
  const candleCount = r.vertexCount;
  assert.equal(candleCount % 18, 0);
  // line = 1 quad per segmen → (n-1)*6 vertex; pasti beda dengan candle
  settings.data.chartStyle = 'line';
  r.rebuild(bars, vp);
  assert.notEqual(r.vertexCount, candleCount);
  assert.equal(r.vertexCount, (200 - 1) * 6);
  // area = line quad + 2 tri = 12 verts per segmen
  settings.data.chartStyle = 'area';
  r.rebuild(bars, vp);
  assert.equal(r.vertexCount, (200 - 1) * 12);
  // kosong saat viewport di luar data
  vp.xMin = 1000; vp.xMax = 1100;
  r.rebuild(bars, vp);
  assert.equal(r.vertexCount, 0);
  settings.data.chartStyle = 'candle';
});
