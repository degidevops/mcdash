// Aksi domain viewport — TV-0. Semua mengubah Viewport live lewat ctx.api,
// mem-mirror ke signal state.viewport, dan mengembalikan patch undo/redo.
import { snapViewport, applyViewportSnap } from '../state/chart-state.js';
/** Helper: snapshot viewport+follow, jalankan mutasi, kembalikan patch. */
function vpPatch(ctx, mutate, follow) {
    const { state, api } = ctx;
    const vp = api.viewport();
    const before = snapViewport(vp);
    const beforeFollow = state.autoFollow();
    mutate();
    if (follow !== undefined && follow !== state.autoFollow()) {
        state.autoFollow.set(follow);
        api.setFollowUI(follow);
    }
    const after = snapViewport(vp);
    const afterFollow = state.autoFollow();
    state.viewport.set(after);
    api.afterViewportChange();
    const apply = (s, f) => {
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
export function registerViewActions(reg) {
    reg.register({
        id: 'view.pan',
        label: 'Geser chart',
        run: ({ dxPx, dyPx, autoFitYOff, followOff }, ctx) => vpPatch(ctx, () => {
            const vp = ctx.api.viewport();
            vp.pan(dxPx, dyPx);
            if (autoFitYOff)
                vp.autoFitY = false;
        }, followOff ? false : undefined),
    });
    reg.register({
        id: 'view.zoom',
        label: 'Zoom chart',
        run: ({ factor, anchorPx, followOff }, ctx) => vpPatch(ctx, () => ctx.api.viewport().zoom(factor, anchorPx), followOff ? false : undefined),
    });
    reg.register({
        id: 'view.zoomX',
        label: 'Zoom sumbu waktu',
        run: ({ factor, followOff }, ctx) => vpPatch(ctx, () => ctx.api.viewport().zoomX(factor), followOff ? false : undefined),
    });
    reg.register({
        id: 'view.zoomYCenter',
        label: 'Zoom sumbu harga',
        run: ({ factor }, ctx) => vpPatch(ctx, () => {
            const vp = ctx.api.viewport();
            vp.zoomYCenter(factor);
            vp.autoFitY = false;
        }, undefined),
    });
    reg.register({
        id: 'view.resetToLive',
        label: 'Reset ke live',
        run: (_args, ctx) => vpPatch(ctx, () => {
            const vp = ctx.api.viewport();
            vp.autoFitY = true;
            vp.scrollToEnd(ctx.api.barsLen());
            ctx.api.fitYToVisible();
        }, true),
    });
    // --- aksi tanpa riwayat (record: false di pemanggil) ---
    reg.register({
        id: 'view.setRange',
        label: 'Set range viewport',
        run: ({ xMin, xMax, yMin, yMax, autoFitY }, ctx) => {
            const vp = ctx.api.viewport();
            if (xMin !== undefined)
                vp.xMin = xMin;
            if (xMax !== undefined)
                vp.xMax = xMax;
            if (yMin !== undefined)
                vp.yMin = yMin;
            if (yMax !== undefined)
                vp.yMax = yMax;
            if (autoFitY !== undefined)
                vp.autoFitY = autoFitY;
            ctx.state.viewport.set(snapViewport(vp));
            ctx.api.markDirty();
        },
    });
    reg.register({
        id: 'view.sync',
        label: 'Sinkron viewport',
        run: (_args, ctx) => {
            ctx.state.viewport.set(snapViewport(ctx.api.viewport()));
        },
    });
    reg.register({
        id: 'view.setFollow',
        label: 'Auto-follow',
        run: ({ on }, ctx) => {
            ctx.state.autoFollow.set(on);
            ctx.api.setFollowUI(on);
        },
    });
    reg.register({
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
    reg.register({
        id: 'view.panBars',
        label: 'Geser per-bar',
        run: ({ bars, followOff }, ctx) => vpPatch(ctx, () => {
            const vp = ctx.api.viewport();
            vp.xMin += bars;
            vp.xMax += bars;
        }, followOff ? false : undefined),
    });
    reg.register({
        id: 'view.zoomYAt',
        label: 'Zoom harga di kursor',
        run: ({ factor, anchorPy }, ctx) => vpPatch(ctx, () => {
            const vp = ctx.api.viewport();
            vp.zoomY(factor, anchorPy);
            vp.autoFitY = false;
        }, undefined),
    });
    reg.register({
        id: 'view.goToIndex',
        label: 'Ke bar tertentu',
        run: ({ index, margin }, ctx) => vpPatch(ctx, () => {
            ctx.api.viewport().scrollToIndex(index, margin ?? 5);
        }, false),
    });
    reg.register({
        id: 'view.setPriceMode',
        label: 'Mode skala harga',
        run: ({ log, invert, locked }, ctx) => {
            const vp = ctx.api.viewport();
            vp.setPriceMode({ logY: log, invertY: invert, yLocked: locked });
            if (log !== undefined)
                ctx.state.priceLog.set(vp.logY);
            if (invert !== undefined)
                ctx.state.priceInvert.set(vp.invertY);
            if (locked !== undefined)
                ctx.state.priceLocked.set(vp.yLocked);
            ctx.api.markDirty();
        },
    });
    reg.register({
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
    reg.register({
        id: 'view.resetTimeScale',
        label: 'Reset skala waktu',
        run: (_args, ctx) => vpPatch(ctx, () => {
            const vp = ctx.api.viewport();
            const total = ctx.api.barsLen();
            const show = Math.min(total, 120);
            vp.xMax = total + 5;
            vp.xMin = vp.xMax - show;
        }, true),
    });
}
