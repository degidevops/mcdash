// Aksi domain viewport — TV-0. Semua mengubah Viewport live lewat ctx.api,
// mem-mirror ke signal state.viewport, dan mengembalikan patch undo/redo.

import { snapViewport, applyViewportSnap, type ViewportSnap } from '../state/chart-state.js';
import type { Action, ActionCtx, ActionPatch, ActionRegistry } from './registry.js';

interface PanArgs { dxPx: number; dyPx: number; autoFitYOff?: boolean; followOff?: boolean }
interface ZoomArgs { factor: number; anchorPx: number; followOff?: boolean }
interface ZoomXArgs { factor: number; followOff?: boolean }
interface SetRangeArgs { xMin?: number; xMax?: number; yMin?: number; yMax?: number; autoFitY?: boolean }

/** Helper: snapshot viewport+follow, jalankan mutasi, kembalikan patch. */
function vpPatch(
  ctx: ActionCtx,
  mutate: () => void,
  follow: boolean | undefined,
): ActionPatch {
  const { state, api } = ctx;
  const vp = api.viewport();
  const before: ViewportSnap = snapViewport(vp);
  const beforeFollow = state.autoFollow();
  mutate();
  if (follow !== undefined && follow !== state.autoFollow()) {
    state.autoFollow.set(follow);
    api.setFollowUI(follow);
  }
  const after: ViewportSnap = snapViewport(vp);
  const afterFollow = state.autoFollow();
  state.viewport.set(after);
  api.afterViewportChange();
  const apply = (s: ViewportSnap, f: boolean): void => {
    applyViewportSnap(vp, s);
    if (state.autoFollow() !== f) {
      state.autoFollow.set(f);
      api.setFollowUI(f);
    }
    state.viewport.set(s);
    api.afterViewportChange();
  };
  return {
    undo: () => apply(before, beforeFollow),
    redo: () => apply(after, afterFollow),
  };
}

export function registerViewActions(reg: ActionRegistry): void {
  reg.register<PanArgs>({
    id: 'view.pan',
    label: 'Geser chart',
    run: ({ dxPx, dyPx, autoFitYOff, followOff }, ctx) =>
      vpPatch(ctx, () => {
        const vp = ctx.api.viewport();
        vp.pan(dxPx, dyPx);
        if (autoFitYOff) vp.autoFitY = false;
      }, followOff ? false : undefined),
  });

  reg.register<ZoomArgs>({
    id: 'view.zoom',
    label: 'Zoom chart',
    run: ({ factor, anchorPx, followOff }, ctx) =>
      vpPatch(ctx, () => ctx.api.viewport().zoom(factor, anchorPx), followOff ? false : undefined),
  });

  reg.register<ZoomXArgs>({
    id: 'view.zoomX',
    label: 'Zoom sumbu waktu',
    run: ({ factor, followOff }, ctx) =>
      vpPatch(ctx, () => ctx.api.viewport().zoomX(factor), followOff ? false : undefined),
  });

  reg.register<{ factor: number }>({
    id: 'view.zoomYCenter',
    label: 'Zoom sumbu harga',
    run: ({ factor }, ctx) =>
      vpPatch(ctx, () => {
        const vp = ctx.api.viewport();
        vp.zoomYCenter(factor);
        vp.autoFitY = false;
      }, undefined),
  });

  reg.register<{}>({
    id: 'view.resetToLive',
    label: 'Reset ke live',
    run: (_args, ctx) =>
      vpPatch(ctx, () => {
        const vp = ctx.api.viewport();
        vp.autoFitY = true;
        vp.scrollToEnd(ctx.api.barsLen());
        ctx.api.fitYToVisible();
      }, true),
  });

  // --- aksi tanpa riwayat (record: false di pemanggil) ---

  reg.register<SetRangeArgs>({
    id: 'view.setRange',
    label: 'Set range viewport',
    run: ({ xMin, xMax, yMin, yMax, autoFitY }, ctx) => {
      const vp = ctx.api.viewport();
      if (xMin !== undefined) vp.xMin = xMin;
      if (xMax !== undefined) vp.xMax = xMax;
      if (yMin !== undefined) vp.yMin = yMin;
      if (yMax !== undefined) vp.yMax = yMax;
      if (autoFitY !== undefined) vp.autoFitY = autoFitY;
      ctx.state.viewport.set(snapViewport(vp));
      ctx.api.markDirty();
    },
  });

  reg.register<{}>({
    id: 'view.sync',
    label: 'Sinkron viewport',
    run: (_args, ctx) => {
      ctx.state.viewport.set(snapViewport(ctx.api.viewport()));
    },
  });

  reg.register<{ on: boolean }>({
    id: 'view.setFollow',
    label: 'Auto-follow',
    run: ({ on }, ctx) => {
      ctx.state.autoFollow.set(on);
      ctx.api.setFollowUI(on);
    },
  });

  reg.register<{ on: boolean }>({
    id: 'view.setAutoFitY',
    label: 'Auto-fit harga',
    run: ({ on }, ctx) => {
      const vp = ctx.api.viewport();
      vp.autoFitY = on;
      ctx.state.viewport.set(snapViewport(vp));
      ctx.api.afterViewportChange();
    },
  });

  // ---- TV-2: navigasi per-bar, zoom harga di kursor, mode skala, go-to-date ----

  reg.register<{ bars: number; followOff?: boolean }>({
    id: 'view.panBars',
    label: 'Geser per-bar',
    run: ({ bars, followOff }, ctx) =>
      vpPatch(ctx, () => {
        const vp = ctx.api.viewport();
        vp.xMin += bars;
        vp.xMax += bars;
      }, followOff ? false : undefined),
  });

  reg.register<{ factor: number; anchorPy: number }>({
    id: 'view.zoomYAt',
    label: 'Zoom harga di kursor',
    run: ({ factor, anchorPy }, ctx) =>
      vpPatch(ctx, () => {
        const vp = ctx.api.viewport();
        vp.zoomY(factor, anchorPy);
        vp.autoFitY = false;
      }, undefined),
  });

  reg.register<{ index: number; margin?: number }>({
    id: 'view.goToIndex',
    label: 'Ke bar tertentu',
    run: ({ index, margin }, ctx) =>
      vpPatch(ctx, () => {
        ctx.api.viewport().scrollToIndex(index, margin ?? 5);
      }, false),
  });

  reg.register<{ log?: boolean; invert?: boolean; locked?: boolean }>({
    id: 'view.setPriceMode',
    label: 'Mode skala harga',
    run: ({ log, invert, locked }, ctx) => {
      const vp = ctx.api.viewport();
      vp.setPriceMode({ logY: log, invertY: invert, yLocked: locked });
      if (log !== undefined) ctx.state.priceLog.set(vp.logY);
      if (invert !== undefined) ctx.state.priceInvert.set(vp.invertY);
      if (locked !== undefined) ctx.state.priceLocked.set(vp.yLocked);
      ctx.api.markDirty();
    },
  });

  reg.register<{}>({
    id: 'view.resetPriceScale',
    label: 'Reset skala harga',
    run: (_args, ctx) => {
      const vp = ctx.api.viewport();
      vp.yLocked = false;
      vp.autoFitY = true;
      ctx.api.fitYToVisible();
      ctx.state.priceLocked.set(false);
      ctx.state.viewport.set(snapViewport(vp));
      ctx.api.afterViewportChange();
    },
  });

  reg.register<{}>({
    id: 'view.resetTimeScale',
    label: 'Reset skala waktu',
    run: (_args, ctx) =>
      vpPatch(ctx, () => {
        const vp = ctx.api.viewport();
        const total = ctx.api.barsLen();
        const show = Math.min(total, 120);
        vp.xMax = total + 5;
        vp.xMin = vp.xMax - show;
      }, true),
  });
}
