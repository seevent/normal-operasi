import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  nextStoringPeralatan,
  removedEquipWithMedia,
  confirmRemoveMessage,
  keepEquipEntries,
  equipWithMedia,
} from '../src/lib/utils/storingPhotos.ts';

test('centang peralatan: tambah, lepas, dan aturan Access Control / Mirroring X-Ray eksklusif', () => {
  assert.deepEqual(nextStoringPeralatan([], 'X-Ray'), ['X-Ray']);
  assert.deepEqual(nextStoringPeralatan(['X-Ray'], 'WTMD'), ['X-Ray', 'WTMD']);
  assert.deepEqual(nextStoringPeralatan(['X-Ray', 'WTMD'], 'X-Ray'), ['WTMD']);
  assert.deepEqual(nextStoringPeralatan(['X-Ray', 'WTMD'], 'Access Control'), ['Access Control']);
  assert.deepEqual(nextStoringPeralatan(['X-Ray'], 'Mirroring X-Ray'), ['Mirroring X-Ray']);
  assert.deepEqual(nextStoringPeralatan(['Access Control'], 'X-Ray'), ['Access Control']);
  assert.deepEqual(nextStoringPeralatan(['Mirroring X-Ray'], 'HHMD'), ['Mirroring X-Ray']);
  assert.deepEqual(nextStoringPeralatan(['Access Control'], 'Access Control'), []);
});

test('peralatan yang lepas dan masih punya lampiran butuh konfirmasi', () => {
  const photos = { 'X-Ray': [1, 2], WTMD: [], HHMD: [1] };
  assert.deepEqual(removedEquipWithMedia(['X-Ray', 'WTMD', 'HHMD'], ['HHMD'], photos), [{ equip: 'X-Ray', count: 2 }]);
  assert.deepEqual(removedEquipWithMedia(['X-Ray', 'HHMD'], ['Access Control'], photos), [
    { equip: 'X-Ray', count: 2 },
    { equip: 'HHMD', count: 1 },
  ]);
  assert.deepEqual(removedEquipWithMedia(['WTMD'], [], photos), []);
  assert.equal(confirmRemoveMessage([]), null);
  assert.equal(
    confirmRemoveMessage([{ equip: 'X-Ray', count: 2 }, { equip: 'HHMD', count: 1 }]),
    'Lampiran X-Ray (2 foto/video), HHMD (1 foto/video) ikut terhapus bila centangnya dilepas. Lanjutkan?',
  );
});

test('lampiran hanya disimpan untuk peralatan yang masih dicentang, urutan kirim = urutan centang', () => {
  assert.deepEqual(keepEquipEntries({ 'X-Ray': 'a', WTMD: 'b', HHMD: 'c' }, ['HHMD', 'X-Ray']), { 'X-Ray': 'a', HHMD: 'c' });
  const photos = { 'X-Ray': [1], WTMD: [], HHMD: [1, 2] };
  assert.deepEqual(equipWithMedia(['HHMD', 'WTMD', 'X-Ray', 'ETD'], photos), ['HHMD', 'X-Ray']);
});

test('TabStoring memakai lampiran per peralatan untuk WA, Cloudinary, dan Preventive', () => {
  const src = readFileSync(new URL('../src/components/features/TabStoring.tsx', import.meta.url), 'utf8');
  assert.match(src, /storingData\.peralatan\.map\(\(equip, idx\)/);
  assert.match(src, /listType=\{`storing-\$\{equip\}`\}/);
  assert.match(src, /equipWithMedia\(storingData\.peralatan, photosByEquip\)/);
  assert.match(src, /shareReportWithMedia\(message, shareGroups,/);
  assert.match(src, /form: \{ peralatan: \[equip\], acLokasi: storingData\.acLokasi, acNomor: storingData\.acNomor \}/);
  assert.match(src, /sendToPreventive\(g\.equip, g\.collage,/);
  assert.doesNotMatch(src, /groupPseudoAsset|sendStoringCollage/);
  assert.match(src, /window\.confirm\(confirmText\)/);
  assert.doesNotMatch(src, /useState<Photo\[\]>/);
});
