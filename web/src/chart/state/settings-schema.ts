// Skema & validasi pengaturan chart — MURNI tanpa DOM/localStorage agar bisa
// dites di Node. settings.ts (singleton + localStorage) memakai modul ini.

/** TV-5: gaya chart yang didukung renderer WebGL. */
export type ChartStyle = 'candle' | 'hollow' | 'bars' | 'line' | 'area' | 'ha' | 'baseline';
export const CHART_STYLES: ChartStyle[] = ['candle', 'hollow', 'bars', 'line', 'area', 'ha', 'baseline'];
export const CHART_STYLE_LABELS: Record<ChartStyle, string> = {
  candle: 'Candlestick',
  hollow: 'Hollow candles',
  bars: 'Bars (OHLC)',
  line: 'Line',
  area: 'Area',
  ha: 'Heikin Ashi',
  baseline: 'Baseline',
};

export interface ChartSettingsData {
  /** TV-5: gaya chart aktif */
  chartStyle: ChartStyle;
  /** TV-5: warna garis untuk gaya line/area */
  lineColor: string;
  /** Warna body candle naik (close >= open), format #RRGGBB */
  candleUp: string;
  /** Warna body candle turun */
  candleDown: string;
  /** Lebar body candle sebagai fraksi lebar bar (0.2–0.5) */
  bodyWidth: number;
  /** Tampilkan grid harga/waktu */
  showGrid: boolean;
  /** Tampilkan countdown bar berikutnya di sumbu Y */
  showCountdown: boolean;
  /** Tinggi panel volume sebagai fraksi tinggi chart saat volume aktif (0.08–0.30) */
  volumeHeight: number;
  /** Warna bar volume naik */
  volumeUp: string;
  /** Warna bar volume turun */
  volumeDown: string;
  /** Opasitas bar volume (0.1–0.6) */
  volumeAlpha: number;
  /** Lebar histogram TPO sebagai fraksi lebar periode (0.3–0.9) */
  tpoWidth: number;
  /** Muat history lebih lama otomatis saat chart di-pan ke kiri */
  autoHistory: boolean;
}

export const DEFAULT_SETTINGS: ChartSettingsData = {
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

export type SettingKey = keyof ChartSettingsData;

function clamp(v: number, lo: number, hi: number): number { return v < lo ? lo : v > hi ? hi : v; }

function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

/** Validasi satu pasangan key/value dari aksi `chart.setSetting`.
 *  Mengembalikan nilai yang sudah di-clamp; { ok: false } bila key/tipe tidak valid. */
export function sanitizeSetting(key: string, value: unknown): { ok: true; value: string | number | boolean } | { ok: false } {
  switch (key) {
    case 'chartStyle':
      return typeof value === 'string' && (CHART_STYLES as string[]).includes(value)
        ? { ok: true, value: value as ChartStyle }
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
export function sanitizeSettings(parsed: unknown): Partial<ChartSettingsData> {
  const out: Partial<ChartSettingsData> = {};
  if (!parsed || typeof parsed !== 'object') return out;
  const p = parsed as Record<string, unknown>;
  for (const key of Object.keys(p)) {
    const r = sanitizeSetting(key, p[key]);
    if (r.ok) (out as Record<string, unknown>)[key] = r.value;
  }
  return out;
}
