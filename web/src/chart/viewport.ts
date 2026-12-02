// Viewport: maps (barIndex, price) → screen pixels and back
import { clamp } from './util.js';

export class Viewport {
  // visible range in world coordinates
  xMin = 0;    // leftmost bar index
  xMax = 100;  // rightmost bar index
  yMin = 0;    // bottom price
  yMax = 100;  // top price

  /** When true, price scale automatically fits the visible bars */
  autoFitY = true;

  // ---- TV-2: mode skala harga ----
  /** Skala harga logaritmik (Alt+L). Transformasi hanya di yToScreen/screenToY/pan/zoomY. */
  logY = false;
  /** Skala harga dibalik (Alt+I). */
  invertY = false;
  /** Skala harga terkunci — fitY diabaikan sampai di-unlock (Alt+K / reset price scale). */
  yLocked = false;

  private static readonly EPS = 1e-9;
  /** Transformasi harga ke domain skala (log bila aktif). */
  private yT(p: number): number { return this.logY ? Math.log(Math.max(p, Viewport.EPS)) : p; }
  private yUnT(t: number): number { return this.logY ? Math.exp(t) : t; }
  private get yLoT(): number { return this.yT(this.yMin); }
  private get yHiT(): number { return this.yT(this.yMax); }

  setPriceMode(m: { logY?: boolean; invertY?: boolean; yLocked?: boolean }): void {
    if (m.logY !== undefined) this.logY = m.logY;
    if (m.invertY !== undefined) this.invertY = m.invertY;
    if (m.yLocked !== undefined) this.yLocked = m.yLocked;
  }

  // screen dimensions
  w = 800;
  h = 600;
  dpr = 1;

  // volume panel occupies bottom fraction of canvas
  volFrac = 0.18;

  /** Chart area height (above volume panel) */
  get chartH(): number { return this.h * (1 - this.volFrac); }
  /** Volume panel height */
  get volH(): number { return this.h * this.volFrac; }

  setSize(w: number, h: number, dpr = 1): void {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
  }

  /** Number of visible bars */
  get visibleBars(): number { return this.xMax - this.xMin; }

  /** Width of one bar in pixels */
  get barW(): number { return this.w / this.visibleBars; }

  /** Auto-fit Y range to data with padding. Diabaikan saat skala terkunci (yLocked). */
  fitY(lo: number, hi: number, pad = 0.05, force = false): void {
    if (this.yLocked && !force) return;
    const rng = hi - lo || 1;
    this.yMin = lo - rng * pad;
    this.yMax = hi + rng * pad;
  }

  /** Reset Y back to auto-fit (sekaligus membuka kunci skala) */
  resetY(lo: number, hi: number, pad = 0.05): void {
    this.autoFitY = true;
    this.yLocked = false;
    this.fitY(lo, hi, pad, true);
  }

  // ---- World → Screen ----
  xToScreen(barIdx: number): number {
    return (barIdx - this.xMin) / (this.xMax - this.xMin) * this.w;
  }
  yToScreen(price: number): number {
    // price increases upward, screen Y increases downward; transformasi logY & invertY di sini
    const lo = this.yLoT, hi = this.yHiT;
    let py = this.chartH * (1 - (this.yT(price) - lo) / (hi - lo || 1e-12));
    if (this.invertY) py = this.chartH - py;
    return py;
  }

  // ---- Screen → World ----
  screenToX(px: number): number { return this.xMin + px / this.w * (this.xMax - this.xMin); }
  screenToY(py: number): number {
    if (this.invertY) py = this.chartH - py;
    const lo = this.yLoT, hi = this.yHiT;
    return this.yUnT(lo + (1 - py / this.chartH) * (hi - lo));
  }

  // ---- WebGL clip coordinates ----
  /** Returns [xMin, xMax, yMinWithVol, yMax] for WebGL clip coordinates */
  clipView(): [number, number, number, number] {
    const priceRange = this.yMax - this.yMin;
    const volWorldH = priceRange * this.volFrac / (1 - this.volFrac);
    return [this.xMin, this.xMax, this.yMin - volWorldH, this.yMax];
  }

  // ---- Interaction ----
  pan(dxPx: number, dyPx: number): void {
    const dxWorld = -dxPx / this.w * (this.xMax - this.xMin);
    // dy di domain transformasi (log) agar gerakan konsisten di layar
    const dyT = dyPx / this.chartH * (this.yHiT - this.yLoT);
    this.xMin += dxWorld; this.xMax += dxWorld;
    this.yMin = this.yUnT(this.yLoT + dyT);
    this.yMax = this.yUnT(this.yHiT + dyT);
  }

  zoom(factor: number, anchorPx: number): void {
    const anchorWorld = this.screenToX(anchorPx);
    const newRange = clamp((this.xMax - this.xMin) * factor, 10, 5000);
    const ratio = (anchorWorld - this.xMin) / (this.xMax - this.xMin);
    this.xMin = anchorWorld - newRange * ratio;
    this.xMax = anchorWorld + newRange * (1 - ratio);
  }

  /** Zoom horizontal time scale centered on anchor screen X or viewport center */
  zoomX(factor: number, anchorPx?: number): void {
    const px = anchorPx !== undefined ? anchorPx : this.w / 2;
    this.zoom(factor, px);
  }

  zoomY(factor: number, anchorPy: number): void {
    // anchor & range dihitung di domain transformasi agar titik anchor tidak melompat saat logY
    const anchorT = this.yT(this.screenToY(anchorPy));
    const lo = this.yLoT, hi = this.yHiT;
    const rangeT = hi - lo;
    if (rangeT <= 0) return;
    const newRangeT = Math.max(1e-12, rangeT * factor);
    const ratio = (anchorT - lo) / rangeT;
    this.yMin = this.yUnT(anchorT - newRangeT * ratio);
    this.yMax = this.yUnT(anchorT + newRangeT * (1 - ratio));
  }

  /** Zoom vertical price scale smoothly centered at chart mid-price (symmetric, no jump) */
  zoomYCenter(factor: number): void {
    const lo = this.yLoT, hi = this.yHiT;
    const midT = (lo + hi) / 2;
    const newRangeT = Math.max(1e-12, (hi - lo) * factor);
    this.yMin = this.yUnT(midT - newRangeT / 2);
    this.yMax = this.yUnT(midT + newRangeT / 2);
  }

  /** Scroll to show latest bars at right edge */
  scrollToEnd(totalBars: number, margin = 5): void {
    const vis = this.xMax - this.xMin;
    this.xMax = totalBars + margin;
    this.xMin = this.xMax - vis;
  }

  /** TV-2: lompat ke bar index tertentu (go to date) — bar tsb ditempatkan di tepi kanan. */
  scrollToIndex(idx: number, margin = 5): void {
    const vis = this.xMax - this.xMin;
    this.xMax = idx + margin;
    this.xMin = this.xMax - vis;
  }
}
