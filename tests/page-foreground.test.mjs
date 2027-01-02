import assert from 'node:assert/strict';
import test from 'node:test';
import { waitForForeground } from '../src/lib/utils/pageForeground.ts';

/** Halaman palsu: jam maju hanya lewat sleep, `ready` menentukan apakah halaman terlihat dan daring pada saat itu. */
const fakePage = (readyAt) => {
  let now = 0;
  return { clock: () => now, deps: { isReady: () => now >= readyAt, now: () => now, sleep: async (ms) => { now += ms; } } };
};

test('halaman terlihat: hanya menunggu jeda', async () => {
  const p = fakePage(0);
  await waitForForeground(1000, p.deps);
  assert.equal(p.clock(), 1000);
});

test('pengguna masih di WhatsApp: menunggu halaman terlihat lagi, lalu jeda', async () => {
  const p = fakePage(5000);
  await waitForForeground(1000, p.deps);
  assert.ok(p.clock() >= 6000 && p.clock() < 7000, String(p.clock()));
});

test('halaman tidak pernah terlihat: berhenti menunggu setelah batas, tidak menggantung', async () => {
  const p = fakePage(Infinity);
  await waitForForeground(1000, p.deps);
  assert.ok(p.clock() <= 32_000, String(p.clock()));
});
