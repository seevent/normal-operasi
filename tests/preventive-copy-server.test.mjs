import assert from 'node:assert/strict';
import test from 'node:test';
import { copyPhotoToAssets } from '../src/lib/server/preventiveCopy.server.ts';
import { PreventiveServerError, signCloudinaryParams } from '../src/lib/server/preventiveUpload.server.ts';

const SECRET = 'rahasia-uji-jangan-bocor';
const ENV = {
  CLOUDINARY_CLOUD_NAME: 'wha6e7fj', CLOUDINARY_API_KEY: '123456789012345', CLOUDINARY_API_SECRET: SECRET,
  SUPABASE_URL: 'https://proyek.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-role-uji',
};
const NOW = new Date('2026-12-27T09:30:00+07:00');
const TS = Math.floor(NOW.getTime() / 1000);
const SRC = `https://res.cloudinary.com/wha6e7fj/image/upload/v${TS - 20}/SSES_T2_Dokumentasi/Storing/Storing_2026-12-27_092940.jpg`;
const EQ = (n) => `ESE01100007475${n}`;
const FOLDER = 'PRIMA/PREVENTIVE/MAINTENANCE/DAILY/X-RAY KABIN';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const row = (n, extra = {}) => ({ equipment_number: EQ(n), asset_type: 'X-RAY KABIN', periods: ['D', 'W', 'M'], active: true, location_override: null, ...extra });

/** Cloudinary palsu: membalas seperti Upload API untuk public_id yang diminta. */
const cloudOk = (form, over = {}) => {
  const id = form.get('public_id');
  return json({ public_id: id, asset_folder: form.get('asset_folder'), version: TS + 1, format: 'jpg', width: 1280, height: 960, bytes: 240000,
    secure_url: `https://res.cloudinary.com/wha6e7fj/image/upload/v${TS + 1}/${id.replaceAll(' ', '%20')}.jpg`, ...over });
};
function fake({ assets = [row(1), row(2), row(3)], log = [], cloud = cloudOk, rpc = () => json({}), etags = {} } = {}) {
  const calls = { upload: [], rpc: [], db: [], head: [] };
  const fetch = async (url, init = {}) => {
    const u = String(url);
    if (init.method === 'HEAD') {
      calls.head.push(u);
      const etag = etags[u];
      if (etag instanceof Error) throw etag;
      return new Response(null, etag ? { status: 200, headers: { etag } } : { status: 404 });
    }
    if (u.includes('/rest/v1/prima_assets')) { calls.db.push(u); return json(assets); }
    if (u.includes('/rest/v1/preventive_photo_log')) { calls.db.push(u); return json(log); }
    if (u === 'https://api.cloudinary.com/v1_1/wha6e7fj/image/upload') { calls.upload.push(init.body); return cloud(init.body); }
    if (u.includes('/rpc/record_preventive_photo')) { const b = JSON.parse(init.body); calls.rpc.push(b); return rpc(b); }
    throw new Error(`panggilan tak terduga: ${u}`);
  };
  return { calls, deps: { env: ENV, fetch, now: () => NOW } };
}
const input = (over = {}) => ({ period: 'DAILY', expectedKey: '2026-12-27', sourceUrl: SRC, equipmentNumbers: [EQ(1), EQ(2), EQ(3)], ...over });
const rejects = async (over, code) => {
  const f = fake();
  await assert.rejects(copyPhotoToAssets(input(over), f.deps), (e) => {
    assert.ok(e instanceof PreventiveServerError, String(e));
    assert.equal(e.code, code);
    return true;
  });
  assert.equal(f.calls.upload.length, 0);
};

test('satu foto disalin ke tiap aset dengan public_id masing-masing lalu dicatat', async () => {
  const f = fake();
  const r = await copyPhotoToAssets(input(), f.deps);
  assert.equal(r.periodKey, '2026-12-27');
  assert.deepEqual(r.results.map((x) => [x.equipmentNumber, x.status, x.photoIndex]), [[EQ(1), 'saved', 1], [EQ(2), 'saved', 1], [EQ(3), 'saved', 1]]);
  for (const form of f.calls.upload) {
    assert.equal(form.get('file'), SRC);
    assert.equal(form.get('asset_folder'), FOLDER);
    assert.equal(form.get('signature'), signCloudinaryParams(
      { asset_folder: FOLDER, invalidate: true, overwrite: true, public_id: form.get('public_id'), timestamp: TS }, SECRET));
  }
  assert.deepEqual(f.calls.upload.map((x) => x.get('public_id')).sort(), [1, 2, 3].map((n) => `${FOLDER}/${EQ(n)}_20261227`));
  assert.deepEqual(f.calls.rpc.map((b) => [b.p_period, b.p_index, b.p_version]), Array(3).fill(['DAILY', 1, TS + 1]));
  assert.ok(f.calls.rpc.every((b) => b.p_secure_url.includes(b.p_equipment)));
  assert.equal(f.calls.db.length, 2, 'satu baca aset + satu baca log untuk semua aset');
  assert.ok(!JSON.stringify(r).includes(SECRET));
});

const OLD = (n, i = 1) => `https://res.cloudinary.com/wha6e7fj/image/upload/v${TS - 3600}/lama/${EQ(n)}${i > 1 ? `_${i}` : ''}.jpg`;
const logRow = (n, i = 1) => ({ equipment_number: EQ(n), photo_index: i, secure_url: OLD(n, i) });

test('aset yang sudah berfoto mendapat foto tambahan di nomor kosong berikutnya; foto lama tidak ditimpa', async () => {
  const f = fake({ log: [logRow(2), logRow(3, 1), logRow(3, 3)], etags: { [SRC]: '"baru"', [OLD(2)]: '"lama"', [OLD(3)]: '"lama"', [OLD(3, 3)]: '"lama3"' } });
  const r = await copyPhotoToAssets(input(), f.deps);
  assert.deepEqual(r.results.map((x) => [x.status, x.photoIndex]), [['saved', 1], ['saved', 2], ['saved', 2]]);
  assert.deepEqual(f.calls.upload.map((x) => x.get('public_id')).sort(), [`${FOLDER}/${EQ(1)}_20261227`, `${FOLDER}/${EQ(2)}_20261227_2`, `${FOLDER}/${EQ(3)}_20261227_2`]);
  assert.deepEqual(f.calls.rpc.map((b) => [b.p_equipment, b.p_index]).sort(), [[EQ(1), 1], [EQ(2), 2], [EQ(3), 2]]);
});

test('foto yang sama persis tidak digandakan: percobaan ulang setelah balasan hilang, atau laporan yang dikirim dua kali', async () => {
  const f = fake({ log: [logRow(1), logRow(2), logRow(2, 2)], etags: { [SRC]: '"baru"', [OLD(1)]: '"lama"', [OLD(2)]: '"lama"', [OLD(2, 2)]: '"baru"' } });
  const r = await copyPhotoToAssets(input(), f.deps);
  assert.deepEqual(r.results.map((x) => [x.status, x.reason]), [['saved', undefined], ['skipped', 'same'], ['saved', undefined]]);
  assert.equal(f.calls.upload.length, 2);
});

test('foto lama yang tidak bisa diperiksa tidak menghalangi penambahan', async () => {
  for (const etags of [{}, { [SRC]: '"baru"' }, { [SRC]: '"baru"', [OLD(1)]: new TypeError('putus') }, { [SRC]: new TypeError('putus'), [OLD(1)]: '"lama"' }]) {
    const r = await copyPhotoToAssets(input({ equipmentNumbers: [EQ(1)] }), fake({ log: [logRow(1)], etags }).deps);
    assert.deepEqual(r.results.map((x) => [x.status, x.photoIndex]), [['saved', 2]]);
  }
});

test('aset yang sudah 10 foto tidak ditambah', async () => {
  const f = fake({ log: Array.from({ length: 10 }, (_, i) => logRow(1, i + 1)) });
  const r = await copyPhotoToAssets(input(), f.deps);
  assert.deepEqual(r.results.map((x) => [x.status, x.reason]), [['skipped', 'full'], ['saved', undefined], ['saved', undefined]]);
  assert.equal(f.calls.upload.length, 2);
});

test('tanpa foto lama, tidak ada pemeriksaan tambahan', async () => {
  const f = fake();
  await copyPhotoToAssets(input(), f.deps);
  assert.equal(f.calls.head.length, 0);
});

test('satu aset gagal tidak menggagalkan yang lain', async () => {
  const bad = (n, res) => (form) => (form.get('public_id').includes(EQ(n)) ? res(form) : cloudOk(form));
  const uploadFail = await copyPhotoToAssets(input(), fake({ cloud: bad(2, () => json({ error: { message: 'x' } }, 500)) }).deps);
  assert.deepEqual(uploadFail.results.map((x) => x.status), ['saved', 'failed', 'saved']);
  const network = await copyPhotoToAssets(input(), fake({ cloud: bad(1, () => { throw new TypeError('putus'); }) }).deps);
  assert.deepEqual(network.results.map((x) => x.status), ['failed', 'saved', 'saved']);
  const record = await copyPhotoToAssets(input(), fake({ rpc: (b) => (b.p_equipment === EQ(3) ? json({}, 400) : json({})) }).deps);
  assert.deepEqual(record.results.map((x) => x.status), ['saved', 'saved', 'failed']);
  assert.ok(record.results[2].error.length > 0);
});

test('balasan Cloudinary yang tidak cocok atau tidak terkompresi tidak dicatat', async () => {
  for (const over of [{ public_id: 'lain' }, { asset_folder: 'lain' }, { width: 3320 }, { format: 'png' }, { bytes: 5_000_000 }, { version: TS - 5000 }, { secure_url: undefined }]) {
    const f = fake({ assets: [row(1)], cloud: (form) => cloudOk(form, over) });
    const r = await copyPhotoToAssets(input({ equipmentNumbers: [EQ(1)] }), f.deps);
    assert.equal(r.results[0].status, 'failed', JSON.stringify(over));
    assert.equal(f.calls.rpc.length, 0, JSON.stringify(over));
  }
});

test('aset di gudang, nonaktif, tidak terjadwal, atau tidak dikenal ditolak per aset', async () => {
  const f = fake({ assets: [row(1, { location_override: 'Gudang' }), row(2, { active: false }), row(3, { periods: ['M'] }), row(5)] });
  const r = await copyPhotoToAssets(input({ equipmentNumbers: [EQ(1), EQ(2), EQ(3), EQ(4), EQ(5)] }), f.deps);
  assert.deepEqual(r.results.map((x) => x.status), ['failed', 'failed', 'failed', 'failed', 'saved']);
  assert.equal(f.calls.upload.length, 1);
});

test('sumber foto selain arsip Storing milik sendiri yang baru ditolak tanpa mengunggah', async () => {
  const swap = (a, b) => ({ sourceUrl: SRC.replace(a, b) });
  for (const over of [
    swap('wha6e7fj', 'cloudlain'), swap('res.cloudinary.com', 'jahat.example'), swap('https:', 'http:'), swap('/Storing/', '/../PRIMA/'),
    swap('SSES_T2_Dokumentasi/Storing', 'SSES_T2_Dokumentasi/Kalibrasi'), swap('image/upload', 'image/fetch'), swap('.jpg', '.jpg?x=https://jahat.example'),
    { sourceUrl: SRC.replace(`v${TS - 20}`, `v${TS - 7 * 3600}`) }, { sourceUrl: SRC.replace(`v${TS - 20}`, `v${TS + 1000}`) }, { sourceUrl: '' }, { sourceUrl: null },
  ]) await rejects(over, 'bad_request');
});

const KAL = SRC.replaceAll('Storing', 'Kalibrasi');
const MONTHLY = { period: 'MONTHLY', expectedKey: '2026-12-01' };

test('foto arsip Kalibrasi disalin ke foto Monthly', async () => {
  const f = fake();
  const r = await copyPhotoToAssets(input({ ...MONTHLY, sourceUrl: KAL }), f.deps);
  assert.deepEqual(r.results.map((x) => x.status), ['saved', 'saved', 'saved']);
  assert.ok(f.calls.upload.every((x) => x.get('file') === KAL && x.get('public_id').includes('/MONTHLY/')));
});

test('arsip hanya untuk periodenya: Storing tidak ke Monthly, Kalibrasi tidak ke Daily', async () => {
  await rejects({ ...MONTHLY, sourceUrl: SRC }, 'bad_request');
  await rejects({ sourceUrl: KAL }, 'bad_request');
});

test('ponsel lama berada di WhatsApp sebelum kembali: foto arsip berumur beberapa jam masih disalin', async () => {
  const r = await copyPhotoToAssets(input({ sourceUrl: SRC.replace(`v${TS - 20}`, `v${TS - 5 * 3600}`) }), fake().deps);
  assert.deepEqual(r.results.map((x) => x.status), ['saved', 'saved', 'saved']);
});

test('periode sudah berganti sejak laporan dibuat: ditolak, tidak masuk ke hari yang salah', async () => {
  await rejects({ expectedKey: '2026-12-26' }, 'period_changed');
});

test('jumlah dan nomor aset dibatasi', async () => {
  await rejects({ equipmentNumbers: [] }, 'bad_request');
  await rejects({ equipmentNumbers: [1, 2, 3, 4, 5, 6, 7].map(EQ) }, 'bad_request');
  await rejects({ equipmentNumbers: [EQ(1), EQ(1)] }, 'bad_request');
  await rejects({ equipmentNumbers: ['ESE1),active.eq.(false'] }, 'bad_request');
  await rejects({ equipmentNumbers: 'ESE011000074751' }, 'bad_request');
  await rejects({ period: 'YEARLY' }, 'bad_request');
});
