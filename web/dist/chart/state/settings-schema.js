// Skema & validasi pengaturan chart — MURNI tanpa DOM/localStorage agar bisa
// dites di Node. settings.ts (singleton + localStorage) memakai modul ini.
export const CHART_STYLES = ['candle', 'hollow', 'bars', 'line', 'area', 'ha', 'baseline'];
export const CHART_STYLE_LABELS = {
    candle: 'Candlestick',
    hollow: 'Hollow candles',
    bars: 'Bars (OHLC)',
    line: 'Line',
    area: 'Area',
    ha: 'Heikin Ashi',
    baseline: 'Baseline',
};
export const DEFAULT_SETTINGS = {
    chartStyle: 'candle',
    lineColor: '#2962FF',
    candleUp: '#26A69A',
    candleDown: '#EF5350',
    bodyWidth: 0.38,
    showGrid: true,
    showCountdown: true,
    volumeHeight: 0.18,
    volumeUp: '#26A69A',
    volumeDown: '#EF5350',
    volumeAlpha: 0.25,
    tpoWidth: 0.70,
    autoHistory: true,
};
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function isHexColor(v) {
    return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}
/** Validasi satu pasangan key/value dari aksi `chart.setSetting`.
 *  Mengembalikan nilai yang sudah di-clamp; { ok: false } bila key/tipe tidak valid. */
export function sanitizeSetting(key, value) {
    switch (key) {
        case 'chartStyle':
            return typeof value === 'string' && CHART_STYLES.includes(value)
                ? { ok: true, value: value }
                : { ok: false };
        case 'candleUp':
        case 'candleDown':
        case 'volumeUp':
        case 'volumeDown':
        case 'lineColor':
            return isHexColor(value) ? { ok: true, value } : { ok: false };
        case 'bodyWidth':
            return typeof value === 'number' && isFinite(value) ? { ok: true, value: clamp(value, 0.2, 0.5) } : { ok: false };
        case 'volumeHeight':
            return typeof value === 'number' && isFinite(value) ? { ok: true, value: clamp(value, 0.08, 0.3) } : { ok: false };
        case 'volumeAlpha':
            return typeof value === 'number' && isFinite(value) ? { ok: true, value: clamp(value, 0.1, 0.6) } : { ok: false };
        case 'tpoWidth':
            return typeof value === 'number' && isFinite(value) ? { ok: true, value: clamp(value, 0.3, 0.9) } : { ok: false };
        case 'showGrid':
        case 'showCountdown':
        case 'autoHistory':
            return typeof value === 'boolean' ? { ok: true, value } : { ok: false };
        default:
            return { ok: false };
    }
}
/** Validasi hasil parse localStorage menjadi patch yang aman (dipakai settings.load). */
export function sanitizeSettings(parsed) {
    const out = {};
    if (!parsed || typeof parsed !== 'object')
        return out;
    const p = parsed;
    for (const key of Object.keys(p)) {
        const r = sanitizeSetting(key, p[key]);
        if (r.ok)
            out[key] = r.value;
    }
    return out;
}
