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
        run: ({ id, additive }, ctx) => {
            const store = ctx.api.drawingStore();
            if (additive && id) {
                store.toggleSelected(id); // TV-4: Ctrl+klik = multi-select
            }
            else {
                store.setSelected(id);
            }
            ctx.state.selectedDrawingId.set(store.selectedId);
            ctx.api.syncUI();
        },
    });
    /** TV-4: hapus banyak objek sekaligus (satu entri undo). */
    reg.register({
        id: 'drawing.removeMany',
        label: 'Hapus objek terpilih',
        run: ({ ids }, ctx) => {
            const store = ctx.api.drawingStore();
            const snaps = ids.map(id => {
                const d = store.getDrawing(id);
                return d ? { id, snap: structuredClone(d), idx: store.drawings.indexOf(d) } : null;
            }).filter((x) => x !== null);
            if (snaps.length === 0)
                return;
            const beforeSel = ctx.state.selectedDrawingId();
            const apply = () => {
                for (const s of snaps)
                    store.removeDrawing(s.id);
                ctx.state.selectedDrawingId.set(store.selectedId);
                bump(ctx);
            };
            const revert = () => {
                for (const s of snaps) {
                    if (!store.drawings.some(d => d.id === s.id)) {
                        store.drawings.splice(Math.min(s.idx, store.drawings.length), 0, structuredClone(s.snap));
                    }
                }
                store.setSelectedIds(snaps.map(s => s.id));
                ctx.state.selectedDrawingId.set(beforeSel);
                bump(ctx);
            };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    /** TV-4: geser semua objek terpilih (panah keyboard) — satu entri undo per tekan. */
    reg.register({
        id: 'drawing.nudge',
        label: 'Geser objek terpilih',
        run: ({ dTime, dPrice }, ctx) => {
            const store = ctx.api.drawingStore();
            const ids = [...store.selectedIds];
            if (ids.length === 0 || (dTime === 0 && dPrice === 0))
                return;
            const before = ids.map(id => structuredClone(store.getDrawing(id)));
            const apply = () => {
                for (const id of ids) {
                    const d = store.getDrawing(id);
                    if (!d)
                        continue;
                    for (const p of d.points) {
                        p.time += dTime;
                        p.price += dPrice;
                    }
                }
                bump(ctx);
            };
            const revert = () => {
                ids.forEach((id, i) => {
                    const d = store.getDrawing(id);
                    if (d && before[i])
                        Object.assign(d, structuredClone(before[i]));
                });
                bump(ctx);
            };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    /** TV-4: Ctrl+C — salin objek terpilih ke clipboard internal (tidak terekam). */
    reg.register({
        id: 'drawing.copy',
        label: 'Salin objek terpilih',
        run: (_args, ctx) => {
            const store = ctx.api.drawingStore();
            ctx.state.clipboard.set(store.selectedIds.map(id => structuredClone(store.getDrawing(id))).filter(Boolean));
        },
    });
    /** TV-4: Ctrl+V — tempel clipboard sebagai objek baru (terekam). */
    reg.register({
        id: 'drawing.paste',
        label: 'Tempel objek',
        run: (_args, ctx) => {
            const store = ctx.api.drawingStore();
            const clips = ctx.state.clipboard();
            if (clips.length === 0)
                return;
            const clones = clips.map(src => {
                const c = structuredClone(src);
                c.id = `${src.type}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
                for (const p of c.points) {
                    p.time += 3;
                    p.price *= 1.002;
                }
                return c;
            });
            const beforeSel = ctx.state.selectedDrawingId();
            const apply = () => {
                for (const c of clones)
                    store.addDrawing(c);
                store.setSelectedIds(clones.map(c => c.id));
                ctx.state.selectedDrawingId.set(store.selectedId);
                bump(ctx);
            };
            const revert = () => {
                for (const c of clones)
                    store.removeDrawing(c.id);
                store.setSelected(beforeSel);
                ctx.state.selectedDrawingId.set(beforeSel);
                bump(ctx);
            };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    /** TV-4: mode magnet default (off/weak/strong) — tidak terekam. */
    reg.register({
        id: 'drawing.setMagnet',
        label: 'Mode magnet',
        run: ({ mode }, ctx) => {
            ctx.state.magnetMode.set(mode);
            ctx.api.persistKey('mcdash.drawing.magnet', mode);
            ctx.api.syncUI();
        },
    });
    /** TV-4: simpan gaya objek sebagai preset default tool-nya (localStorage, tidak terekam). */
    reg.register({
        id: 'drawing.setToolStyle',
        label: 'Jadikan gaya default tool',
        run: ({ type, patch }, ctx) => {
            const store = ctx.api.drawingStore();
            store.presets[type] = { ...store.presets[type], ...patch };
            store.savePresets();
        },
    });
    /** TV-4: kunci/buka kunci semua objek terpilih. */
    reg.register({
        id: 'drawing.lockSelected',
        label: 'Kunci objek terpilih',
        run: ({ locked }, ctx) => {
            const store = ctx.api.drawingStore();
            const ids = [...store.selectedIds];
            const before = ids.map(id => ({ id, locked: store.getDrawing(id)?.locked ?? false }));
            if (ids.length === 0)
                return;
            const apply = () => {
                for (const id of ids) {
                    const d = store.getDrawing(id);
                    if (d)
                        d.locked = locked;
                }
                bump(ctx);
            };
            const revert = () => {
                for (const b of before) {
                    const d = store.getDrawing(b.id);
                    if (d)
                        d.locked = b.locked;
                }
                bump(ctx);
            };
            apply();
            return { undo: revert, redo: apply };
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
    /** Porting TV (object tree): tampil/sembunyi satu objek — terekam. */
    reg.register({
        id: 'drawing.setVisible',
        label: 'Tampilkan/sembunyikan objek',
        run: ({ id, visible }, ctx) => {
            const store = ctx.api.drawingStore();
            const d = store.getDrawing(id);
            if (!d || d.visible === visible)
                return;
            const prev = d.visible;
            const apply = () => { d.visible = visible; bump(ctx); };
            const revert = () => { d.visible = prev; bump(ctx); };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    /** Porting TV (object tree): kunci/buka satu objek — terekam. */
    reg.register({
        id: 'drawing.setLocked',
        label: 'Kunci objek',
        run: ({ id, locked }, ctx) => {
            const store = ctx.api.drawingStore();
            const d = store.getDrawing(id);
            if (!d || d.locked === locked)
                return;
            const prev = d.locked;
            const apply = () => { d.locked = locked; bump(ctx); };
            const revert = () => { d.locked = prev; bump(ctx); };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    /** Porting TV: tampil/sembunyi SEMUA objek sekaligus (satu entri undo). */
    reg.register({
        id: 'drawing.setAllVisible',
        label: 'Tampilkan/sembunyikan semua objek',
        run: ({ visible }, ctx) => {
            const store = ctx.api.drawingStore();
            const prev = store.drawings.map(d => d.visible);
            if (store.drawings.every((d, i) => d.visible === visible || prev[i] === undefined)) {
                if (store.drawings.length === 0 || store.drawings.every(d => d.visible === visible))
                    return;
            }
            const apply = () => { store.drawings.forEach(d => { d.visible = visible; }); bump(ctx); };
            const revert = () => { store.drawings.forEach((d, i) => { d.visible = prev[i]; }); bump(ctx); };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    /** Porting TV: kunci semua objek — terekam. */
    reg.register({
        id: 'drawing.lockAll',
        label: 'Kunci semua objek',
        run: ({ locked }, ctx) => {
            const store = ctx.api.drawingStore();
            if (store.drawings.length === 0 || store.drawings.every(d => d.locked === locked))
                return;
            const prev = store.drawings.map(d => d.locked);
            const apply = () => { store.drawings.forEach(d => { d.locked = locked; }); bump(ctx); };
            const revert = () => { store.drawings.forEach((d, i) => { d.locked = prev[i]; }); bump(ctx); };
            apply();
            return { undo: revert, redo: apply };
        },
    });
    /** Porting TV: mode kursor (cross/pointer/hand) — UI only, tidak terekam. */
    reg.register({
        id: 'drawing.setCursorMode',
        label: 'Mode kursor',
        run: ({ mode }, ctx) => {
            ctx.state.cursorMode.set(mode);
            if (mode !== 'cross')
                ctx.api.drawingStore().setActiveTool(null);
            ctx.state.activeTool.set(ctx.api.drawingStore().activeTool);
            ctx.api.syncUI();
        },
    });
    /** Porting TV: stay in drawing mode — UI only. */
    reg.register({
        id: 'drawing.setStayInMode',
        label: 'Tetap dalam mode drawing',
        run: ({ on }, ctx) => {
            ctx.state.stayInMode.set(on);
            ctx.api.syncUI();
        },
    });
}
