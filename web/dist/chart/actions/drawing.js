// Aksi domain drawing — TV-0. Memutasi DrawingStore via ctx.api dan
// mengembalikan patch undo/redo untuk aksi yang tampak di chart.
function bump(ctx) {
    ctx.state.drawingsVersion.update(v => v + 1);
    ctx.api.persistDrawings();
    ctx.api.syncUI();
}
export function registerDrawingActions(reg) {
    reg.register({
        id: 'drawing.setTool',
        label: 'Pilih alat gambar',
        run: ({ tool }, ctx) => {
            ctx.api.drawingStore().setActiveTool(tool);
            ctx.state.activeTool.set(tool);
            ctx.api.syncUI();
        },
    });
    reg.register({
        id: 'drawing.select',
        label: 'Pilih objek',
        run: ({ id }, ctx) => {
            ctx.api.drawingStore().setSelected(id);
            ctx.state.selectedDrawingId.set(id);
            ctx.api.syncUI();
        },
    });
    reg.register({
        id: 'drawing.add',
        label: 'Tambah gambar',
        run: ({ drawing }, ctx) => {
            const store = ctx.api.drawingStore();
            const beforeSel = ctx.state.selectedDrawingId();
            const apply = () => {
                store.addDrawing(drawing);
                store.setSelected(drawing.id);
                ctx.state.selectedDrawingId.set(drawing.id);
                bump(ctx);
            };
            const revert = () => {
                store.removeDrawing(drawing.id);
                store.setSelected(beforeSel);
                ctx.state.selectedDrawingId.set(beforeSel);
                bump(ctx);
            };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    reg.register({
        id: 'drawing.remove',
        label: 'Hapus gambar',
        run: ({ id }, ctx) => {
            const store = ctx.api.drawingStore();
            const idx = store.drawings.findIndex(d => d.id === id);
            if (idx < 0)
                return;
            const snap = structuredClone(store.drawings[idx]);
            const beforeSel = ctx.state.selectedDrawingId();
            const apply = () => {
                const i = store.drawings.findIndex(d => d.id === id);
                if (i >= 0)
                    store.drawings.splice(i, 1);
                if (ctx.state.selectedDrawingId() === id) {
                    store.setSelected(null);
                    ctx.state.selectedDrawingId.set(null);
                }
                bump(ctx);
            };
            const revert = () => {
                if (!store.drawings.some(d => d.id === id)) {
                    store.drawings.splice(Math.min(idx, store.drawings.length), 0, snap);
                }
                store.setSelected(beforeSel);
                ctx.state.selectedDrawingId.set(beforeSel);
                bump(ctx);
            };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    reg.register({
        id: 'drawing.clearAll',
        label: 'Hapus semua gambar',
        run: (_args, ctx) => {
            const store = ctx.api.drawingStore();
            const snap = structuredClone(store.drawings);
            const beforeSel = ctx.state.selectedDrawingId();
            const apply = () => {
                store.clearAll();
                store.setSelected(null);
                ctx.state.selectedDrawingId.set(null);
                bump(ctx);
            };
            const revert = () => {
                store.drawings = snap;
                store.setSelected(beforeSel);
                ctx.state.selectedDrawingId.set(beforeSel);
                bump(ctx);
            };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    reg.register({
        id: 'drawing.mutate',
        label: 'Ubah gambar',
        run: ({ id, apply, before }, ctx) => {
            const d = ctx.api.getDrawing(id);
            if (!d)
                return;
            const beforeSnap = before ? structuredClone(before) : structuredClone(d);
            if (apply)
                apply(d);
            const afterSnap = structuredClone(d);
            bump(ctx);
            const restore = (snap) => {
                Object.assign(d, structuredClone(snap));
                bump(ctx);
            };
            return { undo: () => restore(beforeSnap), redo: () => restore(afterSnap) };
        },
    });
    reg.register({
        id: 'drawing.setDefaultColor',
        label: 'Warna default gambar',
        run: ({ color }, ctx) => {
            ctx.api.drawingStore().defaultStyle.color = color;
            ctx.api.markDirty();
        },
    });
    // TV-1: Ctrl+Alt+H — sembunyikan semua gambar (bisa di-undo)
    reg.register({
        id: 'drawing.toggleHiddenAll',
        label: 'Sembunyikan/tampilkan semua gambar',
        run: ({ on }, ctx) => {
            const target = on ?? !ctx.state.drawingsHiddenAll();
            const prev = ctx.state.drawingsHiddenAll();
            if (target === prev)
                return;
            ctx.state.drawingsHiddenAll.set(target);
            ctx.api.markDirty();
            return {
                undo: () => { ctx.state.drawingsHiddenAll.set(prev); ctx.api.markDirty(); },
                redo: () => { ctx.state.drawingsHiddenAll.set(target); ctx.api.markDirty(); },
            };
        },
    });
    reg.register({
        id: 'drawing.clone',
        label: 'Clone gambar',
        run: ({ id }, ctx) => {
            const store = ctx.api.drawingStore();
            const src = ctx.api.getDrawing(id);
            if (!src)
                return;
            const clone = structuredClone(src);
            clone.id = `${src.type}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
            // Offset kecil supaya clone terlihat sebagai objek baru (lalu bisa langsung di-drag).
            for (const p of clone.points)
                p.time += 3;
            const beforeSel = ctx.state.selectedDrawingId();
            const apply = () => {
                store.addDrawing(clone);
                store.setSelected(clone.id);
                ctx.state.selectedDrawingId.set(clone.id);
                ctx.api.persistDrawings();
                bump(ctx);
            };
            const revert = () => {
                const i = store.drawings.findIndex(d => d.id === clone.id);
                if (i >= 0)
                    store.drawings.splice(i, 1);
                store.setSelected(beforeSel);
                ctx.state.selectedDrawingId.set(beforeSel);
                ctx.api.persistDrawings();
                bump(ctx);
            };
            apply();
            return { undo: revert, redo: apply };
        },
    });
}
