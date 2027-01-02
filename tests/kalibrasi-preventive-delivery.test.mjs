import assert from 'node:assert/strict';
import test from 'node:test';
import { deliverKalibrasiPhotos } from '../src/lib/utils/kalibrasiPreventiveDelivery.ts';

const asset = (equipmentNumber) => ({ equipmentNumber, name: equipmentNumber });
const [XRAY, WTMD, HHMD] = ['ESE1', 'ESE2', 'ESE3'].map(asset);
const file = (photo, archiveUrl = `arsip/${photo}`) => ({ photo, archiveUrl });
const nums = (list) => list.map((x) => x.equipmentNumber);

/** Preventive palsu: mencatat foto yang benar-benar masuk ke tiap aset. */
function fake({ failCopy = () => false, uploadFails = 0 } = {}) {
  const photos = {};
  const calls = { copy: [], upload: [], waits: [] };
  const add = (x, photo) => { (photos[x.equipmentNumber] ??= []).push(photo); };
  return {
    photos, calls,
    deps: {
      copy: async (assets, photo, url) => {
        calls.copy.push([nums(assets), photo, url]);
        const failed = assets.filter((x) => failCopy(x, photo));
        const saved = assets.filter((x) => !failed.includes(x));
        saved.forEach((x) => add(x, photo));
        return { saved, added: [], same: [], full: [], failed };
      },
      upload: async (x, photo) => {
        calls.upload.push([x.equipmentNumber, photo]);
        if (calls.upload.length <= uploadFails) return false;
        add(x, photo);
        return true;
      },
      beforeRetry: async (n) => { calls.waits.push(n); },
    },
  };
}

test('tiap foto arsip disalin sekali ke asetnya; ponsel tidak mengunggah ulang', async () => {
  const f = fake();
  const r = await deliverKalibrasiPhotos([{ asset: XRAY, files: [file('x')] }, { asset: WTMD, files: [file('w')] }, { asset: HHMD, files: [file('h')] }], f.deps);
  assert.deepEqual(f.photos, { ESE1: ['x'], ESE2: ['w'], ESE3: ['h'] });
  assert.deepEqual(f.calls.upload, []);
  assert.deepEqual([nums(r.saved), r.failed], [['ESE1', 'ESE2', 'ESE3'], []]);
});

test('satu foto untuk banyak aset (Access Control) menjadi satu penyalinan', async () => {
  const f = fake();
  const shared = file('bl-e');
  await deliverKalibrasiPhotos([{ asset: XRAY, files: [shared] }, { asset: WTMD, files: [shared] }], f.deps);
  assert.deepEqual(f.calls.copy, [[['ESE1', 'ESE2'], 'bl-e', 'arsip/bl-e']]);
});

test('dua foto untuk aset yang sama tidak pernah disalin bersamaan (server memilih nomor foto dari catatan)', async () => {
  const f = fake();
  let busy = 0;
  const copy = f.deps.copy;
  f.deps.copy = async (...args) => {
    busy += 1;
    assert.equal(busy, 1);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const r = await copy(...args);
    busy -= 1;
    return r;
  };
  const r = await deliverKalibrasiPhotos([{ asset: XRAY, files: [file('a'), file('b')] }], f.deps);
  assert.deepEqual(f.photos, { ESE1: ['a', 'b'] });
  assert.deepEqual(nums(r.saved), ['ESE1']);
});

test('foto pertama gagal: foto berikutnya untuk aset itu ditahan agar Retry tetap memegang foto yang gagal', async () => {
  const f = fake({ failCopy: (_x, photo) => photo === 'a' });
  const r = await deliverKalibrasiPhotos([{ asset: XRAY, files: [file('a'), file('b')] }, { asset: WTMD, files: [file('w')] }], f.deps);
  assert.deepEqual(f.photos, { ESE2: ['w'] });
  assert.deepEqual([nums(r.saved), nums(r.failed)], [['ESE2'], ['ESE1']]);
});

test('arsip tidak ada di Cloudinary: diunggah langsung dan diulang bila terputus', async () => {
  const f = fake({ uploadFails: 2 });
  const r = await deliverKalibrasiPhotos([{ asset: XRAY, files: [file('x', null)] }], f.deps);
  assert.deepEqual(f.calls.copy, []);
  assert.deepEqual(f.photos, { ESE1: ['x'] });
  assert.deepEqual(f.calls.waits, [1, 2]);
  assert.deepEqual(nums(r.saved), ['ESE1']);
});

test('unggahan langsung yang terus gagal dilaporkan gagal', async () => {
  const f = fake({ uploadFails: 99 });
  const r = await deliverKalibrasiPhotos([{ asset: XRAY, files: [file('x', null)] }], f.deps);
  assert.deepEqual([r.saved, nums(r.failed)], [[], ['ESE1']]);
  assert.ok(f.calls.upload.length >= 2 && f.calls.upload.length <= 4);
});
