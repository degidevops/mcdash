// Registry aksi + riwayat undo/redo — TV-0.
// MURNI tanpa DOM: efek samping (render, localStorage, fetch, TPO renderer)
// dijembatani lewat ActionApi yang diisi app.ts (atau fake saat tes Node).
//
// Aturan inti:
//  - Satu-satunya cara mengubah state setelah init adalah dispatch(id, args).
//  - Aksi mengembalikan ActionPatch { undo, redo }; bila opts.record !== false,
//    patch itu masuk riwayat (Ctrl+Z / Ctrl+Y).
//  - beginGroup(key)/endGroup(key) menggabungkan banyak aksi menjadi SATU
//    entri undo (dipakai untuk gesture pan/zoom/drag).
import { batch } from '../kernel/signal.js';
export class History {
    onChange;
    undoStack = [];
    redoStack = [];
    limit;
    constructor(limit = 100, onChange) {
        this.onChange = onChange;
        this.limit = limit;
    }
    /** Pasang/bongkar pendengar perubahan riwayat (mis. untuk tombol undo/redo). */
    setOnChange(fn) {
        this.onChange = fn;
    }
    push(entry) {
        this.undoStack.push(entry);
        if (this.undoStack.length > this.limit)
            this.undoStack.shift();
        this.redoStack.length = 0; // aksi baru mengosongkan redo
        this.onChange?.();
    }
    canUndo() { return this.undoStack.length > 0; }
    canRedo() { return this.redoStack.length > 0; }
    get depth() { return this.undoStack.length; }
    undo() {
        const e = this.undoStack.pop();
        if (!e)
            return false;
        batch(() => e.undo());
        this.redoStack.push(e);
        this.onChange?.();
        return true;
    }
    redo() {
        const e = this.redoStack.pop();
        if (!e)
            return false;
        batch(() => e.redo());
        this.undoStack.push(e);
        this.onChange?.();
        return true;
    }
    clear() {
        this.undoStack.length = 0;
        this.redoStack.length = 0;
        this.onChange?.();
    }
}
export class ActionRegistry {
    actions = new Map();
    groups = new Map();
    ctx;
    history;
    constructor(state, onHistoryChange) {
        this.history = new History(100, onHistoryChange);
        this.ctx = { state, api: undefined };
    }
    setApi(api) {
        this.ctx.api = api;
    }
    register(action) {
        if (this.actions.has(action.id))
            throw new Error(`aksi duplikat: ${action.id}`);
        this.actions.set(action.id, action);
    }
    has(id) {
        return this.actions.has(id);
    }
    /** Buka grup gesture: semua dispatch ber-group key ini sampai endGroup
     *  menjadi SATU entri undo. */
    beginGroup(key, label) {
        if (!this.groups.has(key))
            this.groups.set(key, { label, patches: [] });
    }
    endGroup(key) {
        const g = this.groups.get(key);
        if (!g)
            return;
        this.groups.delete(key);
        if (g.patches.length === 0)
            return;
        this.history.push({
            label: g.label,
            undo: () => { for (let i = g.patches.length - 1; i >= 0; i--)
                g.patches[i].undo(); },
            redo: () => { for (let i = 0; i < g.patches.length; i++)
                g.patches[i].redo(); },
        });
    }
    dispatch(id, args, opts = {}) {
        const action = this.actions.get(id);
        if (!action)
            throw new Error(`aksi tidak dikenal: ${id}`);
        const patch = action.run(args, this.ctx);
        if (patch && opts.record !== false) {
            if (opts.group) {
                const g = this.groups.get(opts.group);
                if (g) {
                    g.patches.push(patch);
                    return;
                }
            }
            this.history.push({ label: action.label, undo: patch.undo, redo: patch.redo });
        }
    }
}
