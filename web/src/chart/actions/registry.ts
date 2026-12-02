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
import type { ChartState } from '../state/chart-state.js';
import type { Viewport } from '../viewport.js';
import type { Drawing, DrawingStore } from '../drawing.js';
import type { ChartSource } from '../client.js';

/** Jembatan efek samping ke dunia luar (diimplementasikan ChartApp). */
export interface ActionApi {
  viewport(): Viewport;
  barsLen(): number;
  priceRange(xMin: number, xMax: number): [number, number];
  /** Fit sumbu Y ke range harga bar yang terlihat saat ini. */
  fitYToVisible(): void;
  markDirty(): void;
  /** Dipanggil setelah viewport berubah karena interaksi (markDirty + auto-history). */
  afterViewportChange(): void;
  /** Sinkronkan semua panel/toolbar/seleksi UI dengan state (versi ringan,
   *  tanpa panel indikator/TPO agar tidak memicu fetch berlebihan). */
  syncUI(): void;
  /** Sinkron panel indikator (checkbox TPO/nPOC/nVA + refresh data TPO). */
  syncIndicatorPanel(): void;
  persistDrawings(): void;
  persistKey(key: string, value: string): void;
  clientSetTf(tf: number): void;
  clientSetSource(src: ChartSource): void;
  /** Ambil ulang bar untuk (tf, source) aktif — fire and forget. */
  refetch(): void;
  loadDrawingsForSymbol(symbol: string): void;
  setFollowUI(follow: boolean): void;
  updateSymbolForSource(src: ChartSource): void;
  tpoSetProfile(tag: string | null): void;
  tpoToggleProfile(): string | null;
  tpoSetNPOC(on: boolean): void;
  tpoSetNVA(on: boolean): void;
  tpoSetLetters(on: boolean): void;
  getDrawing(id: string): Drawing | undefined;
  drawingStore(): DrawingStore;
  /** TV-3: buka panel/modal dari menu (settings, indicators, shortcuts, goto, object). */
  openPanel(panel: string, id?: string): void;
  /** TV-3: snapshot chart ke file PNG. */
  snapshot(): void;
}

export interface ActionCtx {
  state: ChartState;
  api: ActionApi;
}

export type UndoFn = () => void;

/** Patch yang dikembalikan aksi: undo mengembalikan state sebelum, redo mengulang. */
export interface ActionPatch {
  undo: UndoFn;
  redo: UndoFn;
}

export interface Action<A = unknown> {
  id: string;
  label: string;
  run(args: A, ctx: ActionCtx): ActionPatch | void;
}

export interface HistoryEntry {
  label: string;
  undo: UndoFn;
  redo: UndoFn;
}

export class History {
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  readonly limit: number;
  constructor(limit = 100, private onChange?: () => void) {
    this.limit = limit;
  }
  /** Pasang/bongkar pendengar perubahan riwayat (mis. untuk tombol undo/redo). */
  setOnChange(fn: (() => void) | undefined): void {
    this.onChange = fn;
  }
  push(entry: HistoryEntry): void {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0; // aksi baru mengosongkan redo
    this.onChange?.();
  }
  canUndo(): boolean { return this.undoStack.length > 0; }
  canRedo(): boolean { return this.redoStack.length > 0; }
  get depth(): number { return this.undoStack.length; }
  undo(): boolean {
    const e = this.undoStack.pop();
    if (!e) return false;
    batch(() => e.undo());
    this.redoStack.push(e);
    this.onChange?.();
    return true;
  }
  redo(): boolean {
    const e = this.redoStack.pop();
    if (!e) return false;
    batch(() => e.redo());
    this.undoStack.push(e);
    this.onChange?.();
    return true;
  }
  clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.onChange?.();
  }
}

export interface DispatchOptions {
  /** false = aksi tidak dicatat ke riwayat undo (default true). */
  record?: boolean;
  /** Bila diisi, patch digabung ke grup terbuka dengan key ini (gesture). */
  group?: string;
}

interface OpenGroup {
  label: string;
  patches: ActionPatch[];
}

export class ActionRegistry {
  private actions = new Map<string, Action<never>>();
  private groups = new Map<string, OpenGroup>();
  private ctx!: ActionCtx;
  readonly history: History;

  constructor(state: ChartState, onHistoryChange?: () => void) {
    this.history = new History(100, onHistoryChange);
    this.ctx = { state, api: undefined as unknown as ActionApi };
  }

  setApi(api: ActionApi): void {
    this.ctx.api = api;
  }

  register<A>(action: Action<A>): void {
    if (this.actions.has(action.id)) throw new Error(`aksi duplikat: ${action.id}`);
    this.actions.set(action.id, action as Action<never>);
  }

  has(id: string): boolean {
    return this.actions.has(id);
  }

  /** Buka grup gesture: semua dispatch ber-group key ini sampai endGroup
   *  menjadi SATU entri undo. */
  beginGroup(key: string, label: string): void {
    if (!this.groups.has(key)) this.groups.set(key, { label, patches: [] });
  }

  endGroup(key: string): void {
    const g = this.groups.get(key);
    if (!g) return;
    this.groups.delete(key);
    if (g.patches.length === 0) return;
    this.history.push({
      label: g.label,
      undo: () => { for (let i = g.patches.length - 1; i >= 0; i--) g.patches[i].undo(); },
      redo: () => { for (let i = 0; i < g.patches.length; i++) g.patches[i].redo(); },
    });
  }

  dispatch<A>(id: string, args: A, opts: DispatchOptions = {}): void {
    const action = this.actions.get(id) as Action<A> | undefined;
    if (!action) throw new Error(`aksi tidak dikenal: ${id}`);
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
