import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
// Buang komentar supaya yang dicek hanya teks yang tampil ke pengguna.
const tanpaKomentar = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('Switch generator di Perbaikan & Kegiatan berlabel "Ganti/Pasang Generator"', () => {
  const section = read('src/components/shared/GantiGeneratorSection.tsx');
  assert.match(section, />Ganti\/Pasang Generator</);
  assert.match(section, /aria-label="Ganti\/Pasang Generator"/);
  assert.match(read('src/components/features/TabPerbaikan.tsx'), /<GantiGeneratorSection/);
  assert.match(read('src/components/features/TabKegiatan.tsx'), /<GantiGeneratorSection/);
});

test('Tidak ada lagi teks tampil "Ganti Generator" tanpa "/Pasang"', () => {
  for (const p of [
    'src/components/shared/GantiGeneratorSection.tsx',
    'src/components/features/TabPerbaikan.tsx',
    'src/components/features/TabKegiatan.tsx',
    'src/lib/utils/generatorFormReport.ts',
  ]) {
    assert.doesNotMatch(tanpaKomentar(read(p)), /Ganti Generator/, p);
  }
});

test('Pilihan unit X-Ray menjelaskan cara mencatat generator di lokasi yang belum terdaftar', () => {
  const section = read('src/components/shared/GantiGeneratorSection.tsx');
  assert.match(section, /Unit\/lokasi tidak ada di daftar\? Daftarkan dulu lokasi, unit, dan penempatannya di tab <b>Data<\/b>/);
  // Petunjuk tampil di bawah pilihan unit (mode satu unit) dan di daftar centang (mode beberapa unit)
  const picker = section.slice(section.indexOf('-- Pilih Unit X-Ray --'));
  assert.match(picker, /<UnitTidakTerdaftarHint \/>/);
  const checklist = section.slice(section.indexOf('const MultiUnitChecklist'), section.indexOf('export const GantiGeneratorSection'));
  assert.match(checklist, /<UnitTidakTerdaftarHint \/>/);
});
