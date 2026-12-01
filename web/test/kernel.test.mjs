// Tes unit kernel reaktif (signal/computed/effect/batch) — TV-0.
// Jalankan: npm test  (build dulu, tes impor dari dist/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signal, computed, effect, batch, untracked } from '../dist/chart/kernel/signal.js';

test('signal: baca/tulis & notifikasi hanya saat berubah', () => {
  const s = signal(1);
  let runs = 0;
  const dispose = effect(() => { s(); runs++; });
  assert.equal(runs, 1); // efek langsung jalan sekali
  s.set(2);
  assert.equal(runs, 2);
  s.set(2); // nilai sama -> tidak notify
  assert.equal(runs, 2);
  s.update(v => v + 10);
  assert.equal(s(), 12);
  assert.equal(runs, 3);
  dispose();
  s.set(99);
  assert.equal(runs, 3); // setelah dispose tidak jalan lagi
});

test('computed: cache & invalidasi saat dependency berubah', () => {
  const a = signal(2);
  const b = signal(3);
  let computeCount = 0;
  const sum = computed(() => { computeCount++; return a() + b(); });
  assert.equal(sum(), 5);
  assert.equal(computeCount, 1);
  assert.equal(sum(), 5); // cache, tidak recompute
  assert.equal(computeCount, 1);
  let effectRuns = 0;
  const dispose = effect(() => { sum(); effectRuns++; });
  assert.equal(effectRuns, 1);
  a.set(10);
  assert.equal(sum(), 13);
  assert.equal(effectRuns, 2);
  b.set(3); // nilai sama -> computed tidak berubah -> effect tidak jalan
  assert.equal(effectRuns, 2);
  dispose();
});

test('batch: menunda notifikasi sampai blok selesai', () => {
  const a = signal(1);
  const b = signal(2);
  let runs = 0;
  const dispose = effect(() => { a(); b(); runs++; });
  assert.equal(runs, 1);
  batch(() => {
    a.set(10);
    b.set(20);
    assert.equal(runs, 1); // belum ter-notify di tengah batch
  });
  assert.equal(runs, 2); // sekali setelah batch
  dispose();
});

test('untracked: baca tanpa mengumpulkan dependency', () => {
  const a = signal(1);
  const b = signal(1);
  let runs = 0;
  const dispose = effect(() => { a(); untracked(() => b()); runs++; });
  b.set(2);
  assert.equal(runs, 1); // b tidak dilacak
  a.set(5);
  assert.equal(runs, 2);
  dispose();
});
