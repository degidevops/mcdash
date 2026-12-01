// ChartSettings — singleton pengaturan tampilan chart (localStorage).
// Skema, default, dan validasi ada di state/settingsSchema.ts (murni, bisa dites di Node);
// file ini hanya menangani penyimpanan.

import { DEFAULT_SETTINGS, sanitizeSettings } from './state/settings-schema.js';
import type { ChartSettingsData } from './state/settings-schema.js';

export type { ChartSettingsData } from './state/settings-schema.js';
export { DEFAULT_SETTINGS } from './state/settings-schema.js';

const STORAGE_KEY = 'mcdash.chart.settings';

class ChartSettings {
  data: ChartSettingsData = { ...DEFAULT_SETTINGS };

  constructor() {
    this.load();
  }

  load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const patch = sanitizeSettings(JSON.parse(raw));
      Object.assign(this.data, patch);
    } catch { /* korup / tidak ada — pakai default */ }
  }

  save(): void {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data)); } catch { /* ignore */ }
  }

  /** Reset ke default (dipakai tombol "Kembalikan default" di panel pengaturan chart). */
  reset(): void {
    this.data = { ...DEFAULT_SETTINGS };
    this.save();
  }
}

/** Singleton — dibaca langsung oleh renderer (candles, volume, grid, axis, tpo). */
export const settings = new ChartSettings();

/** Konversi #RRGGBB → [r,g,b,a] dinormalisasi 0..1 untuk vertex WebGL. */
export function hexToRgb01(hex: string, alpha = 1.0): [number, number, number, number] {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16) / 255;
  const g = parseInt(h.substring(2, 4), 16) / 255;
  const b = parseInt(h.substring(4, 6), 16) / 255;
  return [r, g, b, alpha];
}
