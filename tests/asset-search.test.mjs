import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesAssetSearch } from '../src/lib/utils/assetSearch.ts';

const xray = {
  lokasi: { nama: 'SSCP E' },
  tipe_peralatan: { nama: 'X-Ray Smith Heimann HS 6040-2is', jenis_peralatan: { nama: 'X-Ray' } },
  unit_peralatan: { serial_number: '148913', milik: 'API' },
  titik_lokasi: { nomor: '-' }
};
const ac = {
  lokasi: { nama: 'HBSCP Umrah' },
  tipe_peralatan: { nama: 'Access Control', jenis_peralatan: { nama: 'Access Control' } },
  unit_peralatan: null,
  titik_lokasi: { nomor: 'Kanan' }
};
const tanpaRelasi = { lokasi: null, tipe_peralatan: null, unit_peralatan: undefined, titik_lokasi: null };

test('pencarian kosong atau hanya spasi cocok dengan semua mesin', () => {
  assert.equal(matchesAssetSearch(xray, ''), true);
  assert.equal(matchesAssetSearch(xray, '   '), true);
  assert.equal(matchesAssetSearch(tanpaRelasi, ''), true);
});

test('cocok pada lokasi, jenis, tipe, S/N, kepemilikan, dan titik tanpa membedakan huruf besar kecil', () => {
  assert.equal(matchesAssetSearch(xray, 'sscp e'), true);
  assert.equal(matchesAssetSearch(xray, 'X-RAY'), true);
  assert.equal(matchesAssetSearch(xray, 'heimann'), true);
  assert.equal(matchesAssetSearch(xray, '148913'), true);
  assert.equal(matchesAssetSearch(xray, 'api'), true);
  assert.equal(matchesAssetSearch(ac, 'kanan'), true);
  assert.equal(matchesAssetSearch(ac, 'umrah'), true);
});

test('beberapa kata harus cocok semuanya, urutan bebas dan boleh di kolom berbeda', () => {
  assert.equal(matchesAssetSearch(xray, 'sscp heimann'), true);
  assert.equal(matchesAssetSearch(xray, 'heimann sscp'), true);
  assert.equal(matchesAssetSearch(xray, 'sscp rapiscan'), false);
});

test('tidak cocok bila kata tidak ada di data; mesin tanpa unit atau relasi tidak error', () => {
  assert.equal(matchesAssetSearch(xray, 'hbscp'), false);
  assert.equal(matchesAssetSearch(ac, '148913'), false);
  assert.equal(matchesAssetSearch(tanpaRelasi, 'sscp'), false);
});

test('kolom Daftar Mesin Terpasang memakai pencarian ini', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/components/features/AssetManager.tsx', import.meta.url), 'utf8');
  assert.match(src, /matchesAssetSearch\(a, searchQuery[,)]/);
});

test('pencarian juga mencocokkan kode sumber Bapeten dan S/N generator (extra)', () => {
  const unit = { lokasi: { nama: 'PSCP E' }, unit_peralatan: { serial_number: '6191223', kode_sumber: 'KS-0002' }, titik_lokasi: { nomor: '2' } };
  assert.equal(matchesAssetSearch(unit, 'ks-0002'), true);
  assert.equal(matchesAssetSearch(unit, 'v-2306'), false);
  assert.equal(matchesAssetSearch(unit, 'v-2306', ['V-2306-0058', 'H-1']), true);
});
