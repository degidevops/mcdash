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
}
