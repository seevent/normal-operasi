import assert from 'node:assert/strict';
import test from 'node:test';
import { combineStoringMessages, copyInChunks, kalibrasiCopyMessage, isCloudinaryImageUrl, storingCopyMessage } from '../src/lib/utils/storingPreventiveCopy.ts';

const nums = (n) => Array.from({ length: n }, (_, i) => `ESE0110000${String(10000 + i)}`);
const saved = (equipmentNumber) => ({ equipmentNumber, status: 'saved', photoIndex: 1, version: 1, secureUrl: 'https://x' });
const failed = (equipmentNumber) => ({ equipmentNumber, status: 'failed', error: 'x' });

test('23 aset (PSCP Umrah) menjadi 4 permintaan, masing-masing paling banyak 6', async () => {
  const sizes = [];
  const r = await copyInChunks(nums(23), async (list) => { sizes.push(list.length); return list.map(saved); });
  assert.deepEqual(sizes, [6, 6, 6, 5]);
  assert.deepEqual(r.map((x) => x.equipmentNumber), nums(23));
});

test('hanya yang gagal diulang, dan hanya sekali', async () => {
  const calls = [];
  const all = nums(8);
  const r = await copyInChunks(all, async (list) => {
    calls.push([...list]);
    return list.map((n) => (n === all[1] || (n === all[7] && calls.length <= 2) ? failed(n) : saved(n)));
  });
  assert.deepEqual(calls.slice(2), [[all[1], all[7]]]);
  assert.deepEqual(r.filter((x) => x.status === 'failed').map((x) => x.equipmentNumber), [all[1]]);
  assert.equal(r.length, 8);
});

test('permintaan yang putus hanya menggagalkan potongannya; aset yang hilang dari balasan dianggap gagal', async () => {
  const all = nums(12);
  const r = await copyInChunks(all, async (list) => {
    if (list.includes(all[0])) throw new Error('Koneksi terputus.');
    return list.slice(1).map(saved);
  });
  assert.deepEqual(r.slice(0, 6).map((x) => [x.status, x.error]), Array(6).fill(['failed', 'Koneksi terputus.']));
  assert.equal(r[6].status, 'failed');
  assert.ok(r.slice(7).every((x) => x.status === 'saved'));
});

test('tersimpan di server tetapi balasannya hilang: percobaan ulang membalas skipped, bukan gagal', async () => {
  let first = true;
  const r = await copyInChunks(nums(2), async (list) => {
    if (first) { first = false; throw new Error('putus'); }
    return list.map((equipmentNumber) => ({ equipmentNumber, status: 'skipped', reason: 'same' }));
  });
  assert.deepEqual(r.map((x) => x.status), ['skipped', 'skipped']);
});

test('koneksi putus beberapa kali: diulang sampai berhasil, dengan jeda sebelum tiap pengulangan', async () => {
  const waits = [];
  let calls = 0;
  const r = await copyInChunks(nums(2), async (list) => {
    calls += 1;
    if (calls <= 2) throw new TypeError('Failed to fetch');
    return list.map(saved);
  }, undefined, { attempts: 4, beforeRetry: async (n) => { waits.push([n, calls]); } });
  assert.deepEqual(r.map((x) => x.status), ['saved', 'saved']);
  assert.deepEqual(waits, [[1, 1], [2, 2]]);
});

test('batas pengulangan tercapai: tetap dilaporkan gagal', async () => {
  let calls = 0;
  const r = await copyInChunks(nums(1), async () => { calls += 1; throw new Error('putus'); }, undefined, { attempts: 4, beforeRetry: async () => {} });
  assert.equal(calls, 4);
  assert.deepEqual(r.map((x) => [x.status, x.error]), [['failed', 'putus']]);
});

test('pesan Kalibrasi menyebut Monthly', () => {
  const m = (over) => kalibrasiCopyMessage({ saved: 0, added: 0, same: 0, full: 0, failed: [], ...over });
  assert.deepEqual(m({ saved: 3 }), { text: 'Foto kalibrasi masuk ke 3 aset Preventive Monthly.', tone: 'success' });
  assert.deepEqual(m({ saved: 1, failed: ['X-Ray Kabin PSCP D No.1'] }), { text: 'Foto kalibrasi gagal masuk ke 1 aset Preventive Monthly (X-Ray Kabin PSCP D No.1), 1 tersimpan. Buka tab Preventive lalu tekan Retry.', tone: 'error' });
});

test('pesan ringkas: satu per peralatan', () => {
  const m = (over) => storingCopyMessage('X-Ray', { saved: 0, added: 0, same: 0, full: 0, failed: [], ...over });
  assert.deepEqual(m({ saved: 5 }), { text: 'Foto Storing X-Ray masuk ke 5 aset Preventive Daily.', tone: 'success' });
  assert.deepEqual(m({ saved: 5, added: 2 }), { text: 'Foto Storing X-Ray masuk ke 5 aset Preventive Daily, 2 di antaranya sebagai foto tambahan.', tone: 'success' });
  assert.deepEqual(m({ saved: 3, same: 2 }), { text: 'Foto Storing X-Ray masuk ke 3 aset Preventive Daily. 2 aset sudah punya foto yang sama, tidak digandakan.', tone: 'success' });
  assert.deepEqual(m({ same: 3 }), { text: 'Foto Storing X-Ray: 3 aset sudah punya foto yang sama, tidak digandakan.', tone: 'info' });
  assert.deepEqual(m({ saved: 1, full: 1 }), { text: 'Foto Storing X-Ray masuk ke 1 aset Preventive Daily. 1 aset sudah berisi 10 foto, tidak ditambah.', tone: 'warning' });
  assert.deepEqual(m({ saved: 2, failed: ['PSCP 2D No.4'] }), { text: 'Foto Storing X-Ray gagal masuk ke 1 aset Preventive Daily (PSCP 2D No.4), 2 tersimpan. Buka tab Preventive lalu tekan Retry.', tone: 'error' });
});

test('foto di penyimpanan cadangan Supabase tidak dikirim ke server untuk disalin', () => {
  assert.equal(isCloudinaryImageUrl('https://res.cloudinary.com/wha6e7fj/image/upload/v1/SSES_T2_Dokumentasi/Storing/a.jpg'), true);
  assert.equal(isCloudinaryImageUrl('https://proyek.supabase.co/storage/v1/object/public/dokumentasi/a.jpg'), false);
  assert.equal(isCloudinaryImageUrl(null), false);
});

test('pesan beberapa peralatan digabung: kegagalan di depan dan tidak tertimpa sukses', () => {
  const ok = { text: 'A.', tone: 'success' };
  const bad = { text: 'B.', tone: 'error' };
  assert.deepEqual(combineStoringMessages([ok, null, bad]), { text: 'B. A.', tone: 'error' });
  assert.deepEqual(combineStoringMessages([ok, ok]), { text: 'A. A.', tone: 'success' });
  assert.equal(combineStoringMessages([null]), null);
});
