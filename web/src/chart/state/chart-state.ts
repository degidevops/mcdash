// ChartState — SATU SUMBER STATE chart dalam bentuk signal reaktif.
// TV-0: state yang bisa di-undo (viewport, drawings) + state sesi tampilan
// (tf, source, settings, dst.) tinggal di sini; UI membacanya, dan SEMUA
// mutasi setelah init melewati dispatch() (actions/registry.ts).
//
// Catatan: objek live (Viewport, DrawingStore) tetap dipakai renderer dan
// disinkronkan dari signal di sini lewat effect() di app.ts.

import { signal, computed } from '../kernel/signal.js';
import type { ChartSettingsData } from './settings-schema.js';
import { DEFAULT_SETTINGS } from './settings-schema.js';
import type { Drawing, DrawingType } from '../drawing.js';
import type { ChartSource } from '../client.js';
import type { Viewport } from '../viewport.js';

/** Snapshot viewport yang bisa disimpan/dikembalikan (untuk undo). */
export interface ViewportSnap {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  autoFitY: boolean;
}

export function snapViewport(vp: Pick<Viewport, 'xMin' | 'xMax' | 'yMin' | 'yMax' | 'autoFitY'>): ViewportSnap {
  return { xMin: vp.xMin, xMax: vp.xMax, yMin: vp.yMin, yMax: vp.yMax, autoFitY: vp.autoFitY };
}

export function applyViewportSnap(
  vp: Pick<Viewport, 'xMin' | 'xMax' | 'yMin' | 'yMax' | 'autoFitY'> & Partial<Viewport>,
  s: ViewportSnap,
): void {
  vp.xMin = s.xMin;
  vp.xMax = s.xMax;
  vp.yMin = s.yMin;
  vp.yMax = s.yMax;
  vp.autoFitY = s.autoFitY;
}

export const TF_CHOICES = [1, 5, 15, 60, 240, 1440] as const;
export const BAR_COUNT_CHOICES = [500, 2000, 20000] as const;

export const state = {
  symbol: signal<string>('XAUUSDT'),
  tf: signal<number>(60),
  source: signal<ChartSource>('main'),
  barCount: signal<number>(500),
  indVolume: signal<boolean>(true),
  autoFollow: signal<boolean>(true),
  viewport: signal<ViewportSnap>({ xMin: 0, xMax: 125, yMin: 0, yMax: 1, autoFitY: true }),
  activeTool: signal<DrawingType | null>(null),
  selectedDrawingId: signal<string | null>(null),
  /** dinaikkan setiap ada mutasi DrawingStore (add/remove/mutate) agar UI bereaksi. */
  drawingsVersion: signal(0),
  tpoProfile: signal<string | null>(null),
  showNPOC: signal<boolean>(true),
  showNVA: signal<boolean>(true),
  showLetters: signal<boolean>(true),
  /** TV-1: Ctrl+Alt+H — sembunyikan semua gambar sekaligus. */
  drawingsHiddenAll: signal<boolean>(false),
  /** TV-4: mode magnet default — 'off' | 'weak' (snap ke tick) | 'strong' (snap ke OHLC bar). Ctrl saat drag = strong sementara. */
  magnetMode: signal<'off' | 'weak' | 'strong'>('off'),
  /** TV-4: clipboard internal untuk Ctrl+C / Ctrl+V objek gambar. */
  clipboard: signal<Drawing[]>([]),
  /** Porting TV: mode kursor — 'cross' (buat/pilih), 'pointer' (pilih saja), 'hand' (geser chart). */
  cursorMode: signal<'cross' | 'pointer' | 'hand'>('cross'),
  /** Porting TV: tetap dalam mode drawing setelah objek dibuat (tool tidak nonaktif). */
  stayInMode: signal<boolean>(false),
  settings: signal<ChartSettingsData>({ ...DEFAULT_SETTINGS }),
  // TV-2: mode skala harga (mirror dari Viewport, untuk UI menu & tes)
  priceLog: signal<boolean>(false),
  priceInvert: signal<boolean>(false),
  priceLocked: signal<boolean>(false),
};

export type ChartState = typeof state;

/** Sumber utama — TPO & harga live hanya berlaku di sini. */
export const isMainSource = computed(() => state.source() === 'main');
