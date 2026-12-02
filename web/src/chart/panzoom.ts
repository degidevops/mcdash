// PanZoom — menerjemahkan gesture mouse/touch menjadi ViewIntent.
// TV-0: PanZoom TIDAK lagi memutasi Viewport langsung; semua mutasi viewport
// lewat dispatch('view.*') di app.ts (sehingga bisa di-undo).

import type { Viewport } from './viewport.js';

export type ViewIntent =
  | { kind: 'pan'; dxPx: number; dyPx: number; autoFitYOff?: boolean; followOff?: boolean; wheel?: boolean }
  | { kind: 'zoom'; factor: number; anchorPx: number; followOff?: boolean; wheel?: boolean }
  | { kind: 'zoomX'; factor: number; followOff?: boolean; wheel?: boolean }
  | { kind: 'zoomYCenter'; factor: number; wheel?: boolean }
  | { kind: 'zoomBoth'; factor: number; anchorPx: number; anchorPy: number; followOff?: boolean; wheel?: boolean }
  | { kind: 'zoomXAt'; factor: number; anchorPx: number; followOff?: boolean }
  | { kind: 'autoFitY'; on: boolean }
  | { kind: 'follow'; on: boolean };

export interface PZCallbacks {
  onIntent: (intent: ViewIntent) => void;
  /** Awal/akhir gesture (untuk grouping undo). */
  onGestureBegin: () => void;
  onGestureEnd: () => void;
  onCrosshair: (x: number, y: number) => void;
  onCrosshairLeave: () => void;
  isInteracting?: () => boolean;
  onResetView?: () => void;
}

export class PanZoom {
  constructor(
    private el: HTMLElement,
    private yAxisEl: HTMLElement,
    private xAxisEl: HTMLElement,
    private vp: Viewport,
    private cb: PZCallbacks,
  ) {
    this.bindMouse();
    this.bindXAxis();
    this.bindYAxis();
    this.bindTouch();
    this.bindWheel();
  }

  private bindMouse(): void {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    this.el.addEventListener('mousedown', (e: MouseEvent) => {
      if (e.button !== 0 && e.button !== 1) return;
      if (this.cb.isInteracting?.()) return; // jangan pan saat menggambar
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      this.el.style.cursor = 'grabbing';
      this.cb.onGestureBegin();
    });

    window.addEventListener('mousemove', (e: MouseEvent) => {
      if (dragging) {
        const dpr = window.devicePixelRatio || 1;
        const dx = (e.clientX - lastX) * dpr;
        const dy = (e.clientY - lastY) * dpr;
        lastX = e.clientX;
        lastY = e.clientY;
        this.cb.onIntent({
          kind: 'pan',
          dxPx: dx,
          dyPx: dy,
          autoFitYOff: Math.abs(dy) > 2,
          followOff: Math.abs(dx) > 2,
        });
      }
    });

    window.addEventListener('mouseup', () => {
      if (dragging) {
        dragging = false;
        this.cb.onGestureEnd();
        this.el.style.cursor = this.cb.isInteracting?.() ? 'crosshair' : 'default';
      }
    });

    this.el.addEventListener('mouseleave', () => this.cb.onCrosshairLeave());
    this.el.addEventListener('mousemove', (e: MouseEvent) => {
      const rect = this.el.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      this.cb.onCrosshair((e.clientX - rect.left) * dpr, (e.clientY - rect.top) * dpr);
    });

    this.el.addEventListener('dblclick', () => this.cb.onResetView?.());
  }

  private bindXAxis(): void {
    let dragMode = 0; // 0 = off, 1 = zoom X (default), 2 = pan (Shift)
    let lastX = 0;
    let startAnchorPx = 0;

    this.xAxisEl.addEventListener('mousedown', (e: MouseEvent) => {
      if (e.button !== 0) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = this.el.getBoundingClientRect();
      dragMode = e.shiftKey ? 2 : 1;
      lastX = e.clientX;
      startAnchorPx = (e.clientX - rect.left) * dpr;
      this.cb.onGestureBegin();
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e: MouseEvent) => {
      if (!dragMode) return;
      const dpr = window.devicePixelRatio || 1;
      const dx = (e.clientX - lastX) * dpr;
      lastX = e.clientX;
      if (dragMode === 2) {
        this.cb.onIntent({ kind: 'pan', dxPx: dx, dyPx: 0, followOff: Math.abs(dx) > 2 });
      } else {
        // TV-2: drag sumbu X = zoom waktu yang di-anchor di titik awal klik (padanan zoom Y di sumbu harga)
        this.cb.onIntent({ kind: 'zoomXAt', factor: 1 - dx / 300, anchorPx: startAnchorPx, followOff: true });
      }
    });

    window.addEventListener('mouseup', () => {
      if (dragMode) {
        dragMode = 0;
        this.cb.onGestureEnd();
      }
    });

    // Dbl-click sumbu X: zoom agar ~120 bar terlihat
    this.xAxisEl.addEventListener('dblclick', (e: MouseEvent) => {
      e.preventDefault();
      const range = Math.max(10, this.vp.xMax - this.vp.xMin);
      const factor = range / 120;
      const rect = this.el.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      this.cb.onIntent({ kind: 'zoom', factor, anchorPx: (e.clientX - rect.left) * dpr, followOff: true });
    });
  }

  private bindYAxis(): void {
    let draggingY = false;
    let lastY = 0;

    this.yAxisEl.addEventListener('mousedown', (e: MouseEvent) => {
      if (e.button !== 0) return;
      draggingY = true;
      lastY = e.clientY;
      this.cb.onGestureBegin();
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e: MouseEvent) => {
      if (!draggingY) return;
      const dpr = window.devicePixelRatio || 1;
      const dy = (e.clientY - lastY) * dpr;
      lastY = e.clientY;
      this.cb.onIntent({ kind: 'zoomYCenter', factor: 1 + dy / 300 });
    });

    window.addEventListener('mouseup', () => {
      if (draggingY) {
        draggingY = false;
        this.cb.onGestureEnd();
      }
    });

    // Dbl-click sumbu Y: auto-fit harga
    this.yAxisEl.addEventListener('dblclick', (e: MouseEvent) => {
      e.preventDefault();
      this.cb.onIntent({ kind: 'autoFitY', on: true });
    });
  }

  private bindWheel(): void {
    this.el.addEventListener('wheel', (e: WheelEvent) => {
      if (this.cb.isInteracting?.()) return;
      e.preventDefault();
      const dpr = window.devicePixelRatio || 1;
      const rect = this.el.getBoundingClientRect();
      const anchorPx = (e.clientX - rect.left) * dpr;
      const anchorPy = (e.clientY - rect.top) * dpr;
      // deltaY > 0 (scroll down) = zoom out (factor > 1 memperkecil? lihat Viewport.zoom)
      const factor = e.deltaY > 0 ? 1.1 : 1 / 1.1;
      if (e.shiftKey) {
        // TV-2: Shift+wheel = geser waktu (pan horizontal ~3 bar per notch)
        this.cb.onIntent({ kind: 'pan', dxPx: Math.sign(e.deltaY) * this.vp.barW * 3, dyPx: 0, followOff: true, wheel: true });
      } else if (e.ctrlKey || e.metaKey) {
        // TV-2: Ctrl+wheel = zoom area fokus (sumbu waktu + harga di titik kursor)
        this.cb.onIntent({ kind: 'zoomBoth', factor, anchorPx, anchorPy, followOff: true, wheel: true });
      } else {
        this.cb.onIntent({ kind: 'zoom', factor, anchorPx, followOff: true, wheel: true });
      }
    }, { passive: false });

    this.xAxisEl.addEventListener('wheel', (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.1 : 1 / 1.1;
      this.cb.onIntent({ kind: 'zoomX', factor, followOff: true, wheel: true });
    }, { passive: false });

    this.yAxisEl.addEventListener('wheel', (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.1 : 1 / 1.1;
      this.cb.onIntent({ kind: 'zoomYCenter', factor, wheel: true });
    }, { passive: false });
  }

  private bindTouch(): void {
    let lastTouches: Touch[] = [];

    this.el.addEventListener('touchstart', (e: TouchEvent) => {
      if (e.touches.length === 1 && !this.cb.isInteracting?.()) {
        this.cb.onGestureBegin();
      }
      lastTouches = Array.from(e.touches);
      if (e.touches.length === 1) {
        const rect = this.el.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        this.cb.onCrosshair(
          (e.touches[0].clientX - rect.left) * dpr,
          (e.touches[0].clientY - rect.top) * dpr,
        );
      }
    }, { passive: false });

    this.el.addEventListener('touchmove', (e: TouchEvent) => {
      if (this.cb.isInteracting?.()) return;
      e.preventDefault();
      const cur = Array.from(e.touches);
      const dpr = window.devicePixelRatio || 1;

      if (cur.length === 1 && lastTouches.length === 1) {
        // 1 jari = pan
        const dx = (cur[0].clientX - lastTouches[0].clientX) * dpr;
        const dy = (cur[0].clientY - lastTouches[0].clientY) * dpr;
        this.cb.onIntent({
          kind: 'pan',
          dxPx: dx,
          dyPx: dy,
          autoFitYOff: Math.abs(dy) > 2,
          followOff: Math.abs(dx) > 2,
        });
        const rect = this.el.getBoundingClientRect();
        this.cb.onCrosshair(
          (cur[0].clientX - rect.left) * dpr,
          (cur[0].clientY - rect.top) * dpr,
        );
      } else if (cur.length === 2 && lastTouches.length === 2) {
        // 2 jari = pinch zoom X
        const d0 = Math.hypot(lastTouches[1].clientX - lastTouches[0].clientX, lastTouches[1].clientY - lastTouches[0].clientY);
        const d1 = Math.hypot(cur[1].clientX - cur[0].clientX, cur[1].clientY - cur[0].clientY);
        if (d0 > 0 && d1 > 0) {
          const factor = d0 / d1;
          const rect = this.el.getBoundingClientRect();
          const midX = ((cur[0].clientX + cur[1].clientX) / 2 - rect.left) * dpr;
          this.cb.onIntent({ kind: 'zoom', factor, anchorPx: midX, followOff: true });
        }
      }
      lastTouches = cur;
    }, { passive: false });

    this.el.addEventListener('touchend', (e: TouchEvent) => {
      if (this.cb.isInteracting?.()) return;
      if (e.touches.length === 0) {
        lastTouches = [];
        this.cb.onGestureEnd();
        this.cb.onCrosshairLeave();
      } else {
        lastTouches = Array.from(e.touches);
      }
    });
  }
}
