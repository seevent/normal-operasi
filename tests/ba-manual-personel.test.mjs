import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const tab = readFileSync(new URL('../src/components/features/TabBASerahTerima.tsx', import.meta.url), 'utf8');

test('BA Serah Terima: pihak SSES T2 bisa diisi personel manual di kedua sisi', () => {
  assert.match(tab, /Isi Personel Manual/);
  assert.match(tab, /Pilih dari Personel Berdinas/);
  // Tombol muncul untuk penyerah dan penerima
  assert.match(tab, /setPihakManual\(true, isPenyerahDariDaftar\)/);
  assert.match(tab, /setPihakManual\(false, isPenerimaDariDaftar\)/);
});

test('BA Serah Terima: saat manual, jabatan & unit bisa diedit; saat dari daftar tetap terkunci', () => {
  assert.equal((tab.match(/readOnly=\{isPenyerahDariDaftar\}/g) || []).length, 2);
  assert.equal((tab.match(/readOnly=\{isPenerimaDariDaftar\}/g) || []).length, 2);
  assert.doesNotMatch(tab, /readOnly=\{isPenyerahSses\}|readOnly=\{isPenerimaSses\}/);
});

test('BA Serah Terima: ganti jenis transaksi mengembalikan mode pilih dari daftar', () => {
  assert.match(tab, /handleJenisToggle[\s\S]{0,120}setManualPihak\(\{ penyerah: false, penerima: false \}\)/);
});
