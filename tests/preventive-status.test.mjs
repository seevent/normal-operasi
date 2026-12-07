import assert from 'node:assert/strict';
import test from 'node:test';
import { rowKey, deriveStatus, pruneStaleLocals, buildSavedMap, mergeSavedEntries } from '../src/lib/utils/preventiveStatus.ts';

const KEYS = { DAILY: '2026-10-20', WEEKLY: '2026-10-18', MONTHLY: '2026-10-01' };
const EQ = 'ESE011000074751';
const saved = (over = {}) => ({ periodKey: '2026-10-20', version: 100, secureUrl: 'https://res.cloudinary.com/x/1.jpg', uploadedAt: '2026-10-20T01:00:00Z', ...over });

test('rowKey menggabungkan periode dan nomor equipment', () => {
  assert.equal(rowKey('DAILY', EQ), `DAILY:${EQ}`);
});

test('tanpa data apa pun status idle', () => {
  assert.equal(deriveStatus(undefined, undefined, KEYS.DAILY), 'idle');
});

test('log periode berjalan -> saved; log periode lama diabaikan (inilah reset 07.00)', () => {
  assert.equal(deriveStatus(undefined, saved(), KEYS.DAILY), 'saved');
  assert.equal(deriveStatus(undefined, saved({ periodKey: '2026-10-19' }), KEYS.DAILY), 'idle');
});

test('prioritas: tersimpan > uploading/failed > idle (satu foto tersimpan sudah cukup)', () => {
  // Foto tambahan yang sedang diunggah atau gagal tidak mencabut status Tersimpan.
  assert.equal(deriveStatus({ status: 'uploading', periodKey: KEYS.DAILY }, saved(), KEYS.DAILY), 'saved');
  assert.equal(deriveStatus({ status: 'failed', periodKey: KEYS.DAILY, error: 'x' }, saved(), KEYS.DAILY), 'saved');
  assert.equal(deriveStatus({ status: 'uploading', periodKey: KEYS.DAILY }, undefined, KEYS.DAILY), 'uploading');
  assert.equal(deriveStatus({ status: 'failed', periodKey: KEYS.DAILY, error: 'x' }, undefined, KEYS.DAILY), 'failed');
});

test('entri lokal dari periode lama tidak dipakai', () => {
  assert.equal(deriveStatus({ status: 'failed', periodKey: '2026-10-19', error: 'x' }, undefined, KEYS.DAILY), 'idle');
  assert.equal(deriveStatus({ status: 'uploading', periodKey: '2026-10-19' }, saved(), KEYS.DAILY), 'saved');
});

test('pruneStaleLocals membuang entri yang periodenya sudah berganti, mempertahankan yang masih berlaku', () => {
  const locals = {
    [rowKey('DAILY', 'ESE000000000001')]: { status: 'failed', periodKey: '2026-10-19', error: 'a' },
    [rowKey('DAILY', 'ESE000000000002')]: { status: 'failed', periodKey: '2026-10-20', error: 'b' },
    [rowKey('WEEKLY', 'ESE000000000003')]: { status: 'uploading', periodKey: '2026-10-11' },
    [rowKey('MONTHLY', 'ESE000000000004')]: { status: 'failed', periodKey: '2026-10-01', error: 'c' },
  };
  const out = pruneStaleLocals(locals, KEYS);
  assert.deepEqual(Object.keys(out).sort(), [rowKey('DAILY', 'ESE000000000002'), rowKey('MONTHLY', 'ESE000000000004')].sort());
});

test('buildSavedMap hanya memuat log pada kunci periode berjalan dan memilih versi terbaru', () => {
  const rows = [
    { period: 'DAILY', equipment_number: EQ, period_key: '2026-10-20', secure_url: 'u1', cloudinary_version: 100, uploaded_at: 't1' },
    { period: 'DAILY', equipment_number: EQ, period_key: '2026-10-19', secure_url: 'old', cloudinary_version: 50, uploaded_at: 't0' },
    { period: 'WEEKLY', equipment_number: EQ, period_key: '2026-10-18', secure_url: 'w', cloudinary_version: 70, uploaded_at: 't2' },
    { period: 'WEEKLY', equipment_number: EQ, period_key: '2026-10-11', secure_url: 'wold', cloudinary_version: 10, uploaded_at: 't3' },
    { period: 'MONTHLY', equipment_number: EQ, period_key: '2026-10-01', secure_url: 'm1', cloudinary_version: 5, uploaded_at: 't4' },
    { period: 'MONTHLY', equipment_number: EQ, period_key: '2026-10-01', secure_url: 'm2', cloudinary_version: 9, uploaded_at: 't5' },
  ];
  const map = buildSavedMap(rows, KEYS);
  assert.deepEqual(Object.keys(map).sort(), [rowKey('DAILY', EQ), rowKey('MONTHLY', EQ), rowKey('WEEKLY', EQ)].sort());
  assert.equal(map[rowKey('DAILY', EQ)].secureUrl, 'u1');
  assert.equal(map[rowKey('DAILY', EQ)].version, 100);
  assert.equal(map[rowKey('MONTHLY', EQ)].secureUrl, 'm2');
});

const photo = (index, version, url = `u${index}`) => ({ index, version, secureUrl: url, uploadedAt: `t${index}` });
const entry = (photos, periodKey = '2026-10-20') => ({ periodKey, version: photos[0].version, secureUrl: photos[0].secureUrl, uploadedAt: photos[0].uploadedAt, photos });

test('buildSavedMap: beberapa foto satu peralatan -> berurutan menurut nomor; baris lama tanpa photo_index = foto ke-1', () => {
  const base = { period: 'DAILY', equipment_number: EQ, period_key: '2026-10-20', uploaded_at: 't' };
  const rows = [
    { ...base, photo_index: 3, secure_url: 'c', cloudinary_version: 30 },
    { ...base, secure_url: 'a', cloudinary_version: 10 },
    { ...base, photo_index: 2, secure_url: 'b', cloudinary_version: 20 },
  ];
  const e = buildSavedMap(rows, KEYS)[rowKey('DAILY', EQ)];
  assert.deepEqual(e.photos.map((p) => [p.index, p.secureUrl]), [[1, 'a'], [2, 'b'], [3, 'c']]);
  assert.equal(e.secureUrl, 'a', 'sampul = foto pertama');
  assert.equal(e.version, 10);
});

test('buildSavedMap: nomor foto yang sama dua kali -> versi terbaru; nomor tidak valid dilewati', () => {
  const base = { period: 'DAILY', equipment_number: EQ, period_key: '2026-10-20', uploaded_at: 't' };
  const rows = [
    { ...base, photo_index: 1, secure_url: 'lama', cloudinary_version: 5 },
    { ...base, photo_index: 1, secure_url: 'baru', cloudinary_version: 9 },
    { ...base, photo_index: 0, secure_url: 'nol', cloudinary_version: 9 },
    { ...base, photo_index: 'x', secure_url: 'abc', cloudinary_version: 9 },
  ];
  const e = buildSavedMap(rows, KEYS)[rowKey('DAILY', EQ)];
  assert.deepEqual(e.photos.map((p) => p.secureUrl), ['baru']);
});

test('mergeSavedEntries: foto dari dua sumber digabung per nomor; periode berbeda tidak dicampur', () => {
  const a = entry([photo(1, 10), photo(2, 20)]);
  const b = entry([photo(2, 25, 'u2-baru'), photo(3, 30)]);
  const m = mergeSavedEntries(a, b);
  assert.deepEqual(m.photos.map((p) => [p.index, p.secureUrl]), [[1, 'u1'], [2, 'u2-baru'], [3, 'u3']]);
  assert.equal(mergeSavedEntries(undefined, b), b);
  const lain = entry([photo(1, 1)], '2026-10-19');
  assert.equal(mergeSavedEntries(lain, b), b, 'catatan periode lama dibuang');
});

// ---- Status lewat foto group (Storing → foto group Preventive Daily) ----
import { deriveAssetStatus } from '../src/lib/utils/preventiveStatus.ts';

test('aset tanpa foto sendiri + foto group periode berjalan -> saved lewat group', () => {
  assert.deepEqual(deriveAssetStatus(undefined, undefined, saved(), KEYS.DAILY), { status: 'saved', via: 'group' });
});

test('foto sendiri didahulukan atas foto group', () => {
  assert.deepEqual(deriveAssetStatus(undefined, saved(), saved(), KEYS.DAILY), { status: 'saved', via: 'self' });
});

test('foto group periode kemarin tidak membuat aset Tersimpan hari ini', () => {
  assert.deepEqual(deriveAssetStatus(undefined, undefined, saved({ periodKey: '2026-10-19' }), KEYS.DAILY), { status: 'idle', via: null });
});

test('tanpa foto group: perilaku lama (uploading/failed/idle)', () => {
  assert.deepEqual(deriveAssetStatus({ status: 'failed', periodKey: KEYS.DAILY, error: 'x' }, undefined, undefined, KEYS.DAILY), { status: 'failed', via: null });
  assert.deepEqual(deriveAssetStatus(undefined, undefined, undefined, KEYS.DAILY), { status: 'idle', via: null });
});

test('unggahan sendiri gagal tetapi group tersimpan -> tetap saved lewat group', () => {
  assert.deepEqual(deriveAssetStatus({ status: 'failed', periodKey: KEYS.DAILY, error: 'x' }, undefined, saved(), KEYS.DAILY), { status: 'saved', via: 'group' });
});
