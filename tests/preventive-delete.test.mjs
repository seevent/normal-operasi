import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { deletePreventivePhotos, normalizePhotoIndexes } from '../src/lib/server/preventiveDelete.server.ts';
import { groupAssetNameFromQrPublicId, listPreventiveQrCodes } from '../src/lib/server/preventiveQr.server.ts';
import {
  buildSavedMap,
  deletedMarkKey,
  dropDeletedPhotos,
  removeSavedPhotos,
  rowKey,
} from '../src/lib/utils/preventiveStatus.ts';

const ENV = {
  CLOUDINARY_CLOUD_NAME: 'wha6e7fj',
  CLOUDINARY_API_KEY: '123456789012345',
  CLOUDINARY_API_SECRET: 'rahasia-uji-jangan-bocor',
  SUPABASE_URL: 'https://proyek.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-uji',
};
const EQ = 'ESE011000074751';
const TOKEN = 'token-login-uji-yang-cukup-panjang';
const NOW = new Date('2026-12-07T10:00:00+07:00');
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** fetch palsu: auth ok, log berisi `rows`, Cloudinary menjawab `outcomes` per public_id. */
function fake({ rows, outcomes = {}, auth = true, cloudStatus = 200, dbDeleteStatus = 204 } = {}) {
  const calls = [];
  const fn = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, method: init.method ?? 'GET' });
    if (u.includes('/auth/v1/user')) return auth ? json({ id: 'u1', email: 'a@b.c' }) : json({}, 401);
    if (u.includes('/rest/v1/preventive_photo_log')) {
      if ((init.method ?? 'GET') === 'DELETE') return new Response(null, { status: dbDeleteStatus });
      return json(rows);
    }
    if (u.includes('api.cloudinary.com') && init.method === 'DELETE') {
      if (cloudStatus !== 200) return json({}, cloudStatus);
      const ids = [...new URL(u).searchParams.getAll('public_ids[]')];
      return json({ deleted: Object.fromEntries(ids.map((id) => [id, outcomes[id] ?? 'deleted'])) });
    }
    throw new Error(`panggilan tak terduga: ${u}`);
  };
  fn.calls = calls;
  return fn;
}
const run = (fetch, over = {}) =>
  deletePreventivePhotos({ accessToken: TOKEN, period: 'MONTHLY', equipmentNumber: EQ, photoIndexes: [1, 3], ...over }, { env: ENV, fetch, now: () => NOW });
const rows = [
  { photo_index: 1, public_id: 'PRIMA/PREVENTIVE/M/1' },
  { photo_index: 3, public_id: 'PRIMA/PREVENTIVE/M/3' },
];

test('hapus: Cloudinary lalu catatan, hanya foto yang dipilih', async () => {
  const f = fake({ rows });
  const r = await run(f);
  assert.deepEqual(r.deleted, [1, 3]);
  assert.deepEqual(r.failed, []);
  const del = f.calls.filter((c) => c.method === 'DELETE');
  assert.equal(del.length, 2);
  assert.match(del[0].url, /api\.cloudinary\.com.*resources\/image\/upload/);
  assert.match(del[0].url, /invalidate=true/);
  assert.match(del[1].url, /preventive_photo_log.*period=eq\.MONTHLY.*period_key=eq\.2026-12-01.*photo_index=in\.\(1,3\)/);
});

test('hapus: wajib login, tanpa login tidak ada yang dihapus', async () => {
  const f = fake({ rows, auth: false });
  await assert.rejects(run(f), /login/i);
  assert.equal(f.calls.filter((c) => c.method === 'DELETE').length, 0);
  await assert.rejects(run(f, { accessToken: undefined }), /login/i);
});

test('hapus: foto yang gagal di Cloudinary tetap tercatat', async () => {
  const f = fake({ rows, outcomes: { 'PRIMA/PREVENTIVE/M/3': 'error' } });
  const r = await run(f);
  assert.deepEqual(r.deleted, [1]);
  assert.deepEqual(r.failed, [3]);
  const dbDelete = f.calls.find((c) => c.method === 'DELETE' && c.url.includes('preventive_photo_log'));
  assert.match(dbDelete.url, /photo_index=in\.\(1\)/);
  assert.doesNotMatch(dbDelete.url, /photo_index=in\.\([^)]*3/);
});

test('hapus: berkas sudah tidak ada di Cloudinary (not_found) -> catatan dibersihkan', async () => {
  const r = await run(fake({ rows, outcomes: { 'PRIMA/PREVENTIVE/M/1': 'not_found' } }));
  assert.deepEqual(r.deleted, [1, 3]);
});

test('hapus: nomor yang tidak tercatat dianggap sudah terhapus tanpa menyentuh Cloudinary', async () => {
  const f = fake({ rows: [] });
  const r = await run(f);
  assert.deepEqual(r.deleted, [1, 3]);
  assert.equal(f.calls.filter((c) => c.method === 'DELETE').length, 0);
});

test('hapus: Cloudinary menolak -> galat, catatan tidak disentuh', async () => {
  const f = fake({ rows, cloudStatus: 500 });
  await assert.rejects(run(f), /Foto tidak dihapus/);
  assert.equal(f.calls.filter((c) => c.method === 'DELETE' && c.url.includes('preventive_photo_log')).length, 0);
});

test('hapus: catatan gagal dihapus setelah berkas terhapus -> galat, bukan sukses', async () => {
  await assert.rejects(run(fake({ rows, dbDeleteStatus: 500 })), /catatannya gagal dihapus/);
});

test('hapus: input tidak valid ditolak sebelum menyentuh apa pun', async () => {
  const f = fake({ rows });
  await assert.rejects(run(f, { period: 'YEARLY' }), /Periode/);
  await assert.rejects(run(f, { equipmentNumber: 'ESE1' }), /equipment/);
  await assert.rejects(run(f, { photoIndexes: [] }), /Pilih foto/);
  await assert.rejects(run(f, { photoIndexes: [0] }), /Nomor foto/);
  await assert.rejects(run(f, { photoIndexes: [11] }), /Nomor foto/);
  assert.equal(f.calls.filter((c) => c.method === 'DELETE').length, 0);
  assert.deepEqual(normalizePhotoIndexes([3, 1, 3]), [1, 3]);
});

// ---------- helper status ----------
const photo = (index, version) => ({ index, version, secureUrl: `https://x/${index}.jpg`, uploadedAt: '2026-12-07T01:00:00Z' });
const entry = (...photos) => ({ periodKey: '2026-12-01', version: photos[0].version, secureUrl: photos[0].secureUrl, uploadedAt: photos[0].uploadedAt, photos });

test('removeSavedPhotos: sisa foto tidak dinomori ulang; kosong -> undefined', () => {
  const e = entry(photo(1, 10), photo(2, 20), photo(3, 30));
  const left = removeSavedPhotos(e, [1]);
  assert.deepEqual(left.photos.map((p) => p.index), [2, 3]);
  assert.equal(left.secureUrl, 'https://x/2.jpg'); // sampul = foto pertama yang tersisa
  assert.equal(removeSavedPhotos(e, [1, 2, 3]), undefined);
  assert.equal(removeSavedPhotos(e, [9]), e);
  assert.equal(removeSavedPhotos(undefined, [1]), undefined);
});

test('dropDeletedPhotos: pembacaan log lama tidak menghidupkan foto yang dihapus; unggahan ulang (versi baru) lolos', () => {
  const k = rowKey('MONTHLY', EQ);
  const saved = { [k]: entry(photo(1, 10), photo(2, 20)) };
  const marks = { [deletedMarkKey(k, 1)]: 10 };
  assert.deepEqual(dropDeletedPhotos(saved, marks)[k].photos.map((p) => p.index), [2]);
  const reuploaded = { [k]: entry(photo(1, 99), photo(2, 20)) };
  assert.deepEqual(dropDeletedPhotos(reuploaded, marks)[k].photos.map((p) => p.index), [1, 2]);
  assert.deepEqual(dropDeletedPhotos({ [k]: entry(photo(1, 10)) }, marks), {});
});

test('buildSavedMap + dropDeletedPhotos bekerja pada baris log', () => {
  const keys = { DAILY: '2026-12-07', WEEKLY: '2026-12-07', MONTHLY: '2026-12-01' };
  const log = (i, v) => ({ period: 'MONTHLY', equipment_number: EQ, period_key: '2026-12-01', photo_index: i, secure_url: `https://x/${i}.jpg`, cloudinary_version: v, uploaded_at: '2026-12-07T01:00:00Z' });
  const map = buildSavedMap([log(1, 10), log(2, 20)], keys);
  const out = dropDeletedPhotos(map, { [deletedMarkKey(rowKey('MONTHLY', EQ), 2)]: 20 });
  assert.deepEqual(out[rowKey('MONTHLY', EQ)].photos.map((p) => p.index), [1]);
});

// ---------- QR group asset ----------
test('QR group: nama berkas -> nama group asset OPTIMA; berkas lain diabaikan', () => {
  const f = 'PRIMA/QR CODE/GROUP ASSET/';
  assert.equal(groupAssetNameFromQrPublicId(`${f}ACCESS_CONTROL_SYSTEM_TERMINAL_D`), 'ACCESS CONTROL SYSTEM TERMINAL D');
  assert.equal(groupAssetNameFromQrPublicId(`${f}ACCESS_CONTROL_SYSTEM_TERMINAL_F`), 'ACCESS CONTROL SYSTEM TERMINAL F');
  assert.equal(groupAssetNameFromQrPublicId(`${f}ACCESS_CONTROL_SYSTEM_BREAKDOWN_DAN_LIFT`), 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT');
  assert.equal(groupAssetNameFromQrPublicId(`${f}ACCESS_CONTROL_SYSTEM_TERMINAL_Z`), null);
  assert.equal(groupAssetNameFromQrPublicId(`${f}catatan`), null);
  assert.equal(groupAssetNameFromQrPublicId('PRIMA/QR CODE/X-RAY KABIN/ESE011000074758_X'), null);
});

test('daftar QR memuat QR group dengan kunci nama group, QR peralatan tetap per nomor equipment', async () => {
  const res = (publicId) => ({ public_id: publicId, secure_url: `https://res.cloudinary.com/wha6e7fj/image/upload/v1/${encodeURI(publicId)}.jpg`, created_at: '2026-12-07T08:29:40Z' });
  const fetch = async () =>
    json({
      resources: [
        res('PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_TERMINAL_D'),
        res('PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_BREAKDOWN_DAN_LIFT'),
        res('PRIMA/QR CODE/X-RAY KABIN/ESE011000074758_X_Ray_Kabin_SSCP_E'),
      ],
    });
  const map = await listPreventiveQrCodes({ env: ENV, fetch });
  assert.deepEqual(Object.keys(map).sort(), ['ACCESS CONTROL SYSTEM BREAKDOWN & LIFT', 'ACCESS CONTROL SYSTEM TERMINAL D', 'ESE011000074758']);
});

// ---------- struktur UI ----------
test('UI: tombol hapus foto + dialog pilih foto terpasang; QR group hanya di kartu grup', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const row = read('src/components/features/preventive/PreventiveAssetRow.tsx');
  assert.match(row, /Hapus foto \$\{asset\.name\}/);
  assert.match(row, /<DeletePhotosDialog/);
  const dialog = read('src/components/features/preventive/DeletePhotosDialog.tsx');
  assert.match(dialog, /role=\{single \? undefined : 'checkbox'\}/);
  assert.match(read('src/components/features/TabPreventive.tsx'), /g\.key\.startsWith\('grup:'\) \? qrUrls\[g\.title\]/);
  assert.match(read('src/components/features/preventive/PreventiveGroupCard.tsx'), /data-testid="preventive-group-qr"/);
});
