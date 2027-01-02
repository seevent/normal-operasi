import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { copyPhotoLink } from '../src/lib/utils/copyPhotoLink.ts';

const URL_FOTO = 'https://res.cloudinary.com/wha6e7fj/image/upload/v1798803247/PRIMA/PREVENTIVE/MAINTENANCE/MONTHLY/X-RAY%20KABIN/ESE011000074748_20270101.jpg';

test('link yang disalin adalah URL foto asli apa adanya', async () => {
  const written = [];
  assert.equal(await copyPhotoLink(URL_FOTO, { writeText: async (t) => { written.push(t); } }), true);
  assert.deepEqual(written, [URL_FOTO]);
});

test('clipboard ditolak atau tidak tersedia: dilaporkan gagal, tidak melempar', async () => {
  assert.equal(await copyPhotoLink(URL_FOTO, { writeText: async () => { throw new Error('NotAllowedError'); } }), false);
  assert.equal(await copyPhotoLink(URL_FOTO, undefined), false);
});

test('tombol Salin link ada di baris aset yang berfoto dan di pratinjau tiap foto', () => {
  const row = readFileSync(new URL('../src/components/features/preventive/PreventiveAssetRow.tsx', import.meta.url), 'utf8');
  assert.match(row, /\{cover && \(\s*<CopyPhotoLinkButton/);
  assert.match(row, /action=\{\s*<CopyPhotoLinkButton[\s\S]*?photos\[previewIndex\]/);
});
