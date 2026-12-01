// Aksi domain chart (tf, source, symbol, volume, settings, TPO) — TV-0.
// Aksi-aksi ini TIDAK masuk riwayat undo (record: false di pemanggil):
// riwayat TV-0 hanya untuk viewport & drawing.
import { TF_CHOICES, BAR_COUNT_CHOICES } from '../state/chart-state.js';
import { sanitizeSetting, DEFAULT_SETTINGS } from '../state/settings-schema.js';
const SOURCES = ['main', 'binance', 'tv'];
export function registerChartActions(reg) {
    reg.register({
        id: 'chart.setTf',
        label: 'Ganti timeframe',
        run: ({ tf }, ctx) => {
            if (!TF_CHOICES.includes(tf))
                throw new Error(`tf tidak valid: ${tf}`);
            ctx.state.tf.set(tf);
            ctx.api.clientSetTf(tf);
            ctx.api.syncUI();
            ctx.api.refetch();
        },
    });
    reg.register({
        id: 'chart.setSource',
        label: 'Ganti sumber data',
        run: ({ src }, ctx) => {
            if (!SOURCES.includes(src))
                throw new Error(`source tidak valid: ${src}`);
            ctx.state.source.set(src);
            ctx.api.clientSetSource(src);
            ctx.api.persistKey('mcdash.chart.src', src);
            ctx.api.updateSymbolForSource(src);
            ctx.api.syncUI();
            ctx.api.syncIndicatorPanel();
            ctx.api.refetch();
        },
    });
    reg.register({
        id: 'chart.setSymbol',
        label: 'Ganti simbol',
        run: ({ sym }, ctx) => {
            if (!sym)
                return;
            ctx.state.symbol.set(sym);
            ctx.api.loadDrawingsForSymbol(sym);
            ctx.api.syncUI();
        },
    });
    reg.register({
        id: 'chart.setBarCount',
        label: 'Jumlah bar history',
        run: ({ n }, ctx) => {
            if (!BAR_COUNT_CHOICES.includes(n))
                throw new Error(`barCount tidak valid: ${n}`);
            ctx.state.barCount.set(n);
            ctx.api.persistKey('mcdash.chart.count', String(n));
            ctx.api.syncUI();
            ctx.api.refetch();
        },
    });
    reg.register({
        id: 'chart.setVolume',
        label: 'Tampilkan volume',
        run: ({ on }, ctx) => {
            ctx.state.indVolume.set(on);
            ctx.api.persistKey('mcdash.chart.vol', on ? '1' : '0');
            ctx.api.syncUI();
        },
    });
    reg.register({
        id: 'chart.setSetting',
        label: 'Ubah pengaturan chart',
        run: ({ key, value }, ctx) => {
            const r = sanitizeSetting(key, value);
            if (!r.ok)
                throw new Error(`pengaturan tidak valid: ${key}=${String(value)}`);
            const next = { ...ctx.state.settings(), [key]: r.value };
            ctx.state.settings.set(next);
            ctx.api.syncUI();
        },
    });
    reg.register({
        id: 'chart.resetSettings',
        label: 'Reset pengaturan',
        run: (_args, ctx) => {
            ctx.state.settings.set({ ...DEFAULT_SETTINGS });
            ctx.api.syncUI();
        },
    });
    reg.register({
        id: 'chart.setTpoProfile',
        label: 'Profil TPO',
        run: ({ tag }, ctx) => {
            if (ctx.state.source() !== 'main')
                return; // hanya sumber utama
            ctx.state.tpoProfile.set(tag);
            ctx.api.tpoSetProfile(tag);
            ctx.api.syncIndicatorPanel();
            ctx.api.markDirty();
        },
    });
    reg.register({
        id: 'chart.toggleTpoProfile',
        label: 'Ganti profil TPO',
        run: (_args, ctx) => {
            if (ctx.state.source() !== 'main')
                return;
            const tag = ctx.api.tpoToggleProfile();
            ctx.state.tpoProfile.set(tag);
            ctx.api.syncIndicatorPanel();
            ctx.api.markDirty();
        },
    });
    reg.register({
        id: 'chart.setTpoFlag',
        label: 'Toggle TPO',
        run: ({ key, on }, ctx) => {
            if (ctx.state.source() !== 'main')
                return;
            if (key === 'npoc') {
                ctx.state.showNPOC.set(on);
                ctx.api.tpoSetNPOC(on);
            }
            else if (key === 'nva') {
                ctx.state.showNVA.set(on);
                ctx.api.tpoSetNVA(on);
            }
            else {
                ctx.state.showLetters.set(on);
                ctx.api.tpoSetLetters(on);
            }
            ctx.api.syncIndicatorPanel();
            ctx.api.markDirty();
        },
    });
}
