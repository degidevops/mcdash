// Kernel reaktif minimal untuk TV-0: signal / computed / effect / batch.
// MURNI tanpa DOM — bisa dijalankan & dites di Node (web/test/*.test.mjs).
//
// Aturan:
//  - signal(): sumber nilai; .set() hanya notify bila nilai berubah (Object.is).
//  - computed(): nilai turunan, di-cache, di-recompute saat dependency berubah.
//  - effect(): menjalankan fn saat dependency-nya berubah; return dispose.
//  - batch(): menunda semua notifikasi sampai blok selesai (dipakai saat
//    undo/redo & gesture agar UI tidak ter-render berkali-kali).
let currentObserver = null;
let batchDepth = 0;
const pendingObservers = new Set();
function track(src) {
    if (currentObserver) {
        src.subs.add(currentObserver);
        currentObserver.deps.add(src);
    }
}
function trigger(src) {
    for (const o of Array.from(src.subs))
        schedule(o);
}
function schedule(o) {
    if (batchDepth > 0) {
        pendingObservers.add(o);
    }
    else {
        o.run();
    }
}
function flush() {
    // Loop sampai stabil; dibatasi agar loop tak berujung tidak membekukan UI.
    let guard = 0;
    while (pendingObservers.size > 0) {
        if (++guard > 1000) {
            pendingObservers.clear();
            throw new Error('signal: terlalu banyak notifikasi (kemungkinan loop)');
        }
        const batch = Array.from(pendingObservers);
        pendingObservers.clear();
        for (const o of batch)
            o.run();
    }
}
/** Jalankan fn tanpa mengumpulkan dependency (berguna di dalam effect). */
export function untracked(fn) {
    const prev = currentObserver;
    currentObserver = null;
    try {
        return fn();
    }
    finally {
        currentObserver = prev;
    }
}
export function signal(initial) {
    const src = { subs: new Set() };
    let value = initial;
    const get = () => {
        track(src);
        return value;
    };
    get.set = (v) => {
        if (Object.is(v, value))
            return;
        value = v;
        trigger(src);
    };
    get.update = (fn) => {
        get.set(fn(value));
    };
    return get;
}
export function computed(fn) {
    const src = { subs: new Set() };
    let value;
    const obs = {
        deps: new Set(),
        run() {
            for (const d of obs.deps)
                d.subs.delete(obs);
            obs.deps.clear();
            const prev = currentObserver;
            currentObserver = obs;
            let v;
            try {
                v = fn();
            }
            finally {
                currentObserver = prev;
            }
            if (!Object.is(v, value)) {
                value = v;
                trigger(src);
            }
        },
    };
    obs.run(); // hitung nilai awal
    return () => {
        track(src);
        return value;
    };
}
/** Efek samping reaktif. Mengembalikan fungsi dispose. */
export function effect(fn) {
    const obs = {
        deps: new Set(),
        run() {
            for (const d of obs.deps)
                d.subs.delete(obs);
            obs.deps.clear();
            const prev = currentObserver;
            currentObserver = obs;
            try {
                fn();
            }
            finally {
                currentObserver = prev;
            }
        },
    };
    obs.run();
    return () => {
        for (const d of obs.deps)
            d.subs.delete(obs);
        obs.deps.clear();
        pendingObservers.delete(obs);
    };
}
/** Kelompokkan banyak perubahan menjadi satu notifikasi. Boleh nested. */
export function batch(fn) {
    batchDepth++;
    try {
        return fn();
    }
    finally {
        batchDepth--;
        if (batchDepth === 0)
            flush();
    }
}
