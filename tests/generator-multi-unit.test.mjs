import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildXRayUnits, resolveUnitsFromLokasiRows } from '../src/lib/utils/generatorUnit.ts';
import { formatGeneratorBlock, duplicateSnAcrossUnits } from '../src/lib/utils/generatorMessage.ts';
import { generateWA_Kegiatan } from '../src/lib/utils/kegiatanMessage.ts';

const P = (id, tipe, jenis, lokasi, titik, sn) => ({
  id: `p-${id}`,
  id_unit: id,
  tipe_peralatan: { nama: tipe, jenis_peralatan: { nama: jenis } },
  unit_peralatan: { id, serial_number: sn, milik: null, kode_sumber: null, status: 'operasi' },
  lokasi: { nama: lokasi },
  titik_lokasi: titik == null ? null : { nomor: titik },
});
const units = buildXRayUnits([
  P('d1', 'X-Ray Rapiscan 620DV', 'X-Ray', 'PSCP D', '1', 'SN-D1'),
  P('e2', 'X-Ray Rapiscan 620DV', 'X-Ray', 'PSCP E', '2', 'SN-E2'),
  P('e3', 'X-Ray Rapiscan 620DV', 'X-Ray', 'PSCP E', '3', 'SN-E3'),
]);
const T = 'X-Ray Rapiscan 620DV';

test('resolveUnitsFromLokasiRows: unit per baris lokasi, urut baris, tanpa duplikat', () => {
  const r = resolveUnitsFromLokasiRows(units, T, [
    { lokasi1: 'PSCP E', lokasi2: '2' },
    { lokasi1: 'PSCP D', lokasi2: '1' },
    { lokasi1: 'PSCP E', lokasi2: '2' },
  ]);
  assert.deepEqual(r.units.map(u => u.lokasiLabel), ['PSCP E 2', 'PSCP D 1']);
  assert.deepEqual(r.tidakDikenali, []);
});

test('resolveUnitsFromLokasiRows: lokasi manual / nomor belum dipilih / tak terdaftar masuk tidakDikenali', () => {
  const r = resolveUnitsFromLokasiRows(units, T, [
    { lokasi1: 'PSCP D', lokasi2: '1' },
    { lokasi1: 'PSCP E', lokasi2: '' },
    { lokasi1: 'Gudang Baru', lokasi2: '-', isManual: true },
    { lokasi1: 'PSCP F', lokasi2: '9' },
    { lokasi1: '', lokasi2: '' },
  ]);
  assert.deepEqual(r.units.map(u => u.lokasiLabel), ['PSCP D 1']);
  assert.deepEqual(r.tidakDikenali, ['PSCP E', 'Gudang Baru', 'PSCP F 9']);
});

const info = (lokasiUnit, snUnit, snBaru) => ({
  lokasiUnit, snUnit, items: [{ posisi: 'Vertikal', snLama: '', snBaru, kondisiLama: 'Normal', catatan: 'cek ulang' }],
});

test('formatGeneratorBlock: beberapa unit jadi satu blok per unit dipisah baris kosong; satu unit tetap sama', () => {
  const a = info('PSCP D 1', 'SN-D1', 'GN-1');
  const b = info('PSCP E 2', 'SN-E2', 'GN-2');
  assert.equal(formatGeneratorBlock([a, b]), `${formatGeneratorBlock(a)}\n\n${formatGeneratorBlock(b)}`);
  assert.equal(formatGeneratorBlock([a]), formatGeneratorBlock(a));
  assert.equal(formatGeneratorBlock([]), '');
  assert.match(formatGeneratorBlock(a), /Catatan : cek ulang/);
});

test('pesan Kegiatan memuat blok generator semua unit yang dicentang', () => {
  const msg = generateWA_Kegiatan(
    { tanggal: '2026-12-14', waktuMulai: '22:00', waktuSelesai: '', peralatan: T, lokasi: 'PSCP D 1, PSCP E 2', kegiatan: 'Pasang generator' },
    [info('PSCP D 1', 'SN-D1', 'GN-1'), info('PSCP E 2', 'SN-E2', 'GN-2')],
  );
  assert.match(msg, /Penggantian Generator X-Ray PSCP D 1 \(S\/N unit SN-D1\)[\s\S]*GN-1[\s\S]*\n\n☢️ Penggantian Generator X-Ray PSCP E 2 \(S\/N unit SN-E2\)[\s\S]*GN-2/);
});

test('duplicateSnAcrossUnits: S/N sama di dua unit ditolak, beda unit boleh', () => {
  assert.deepEqual(duplicateSnAcrossUnits([{ lokasiLabel: 'PSCP D 1', sns: ['gn-1'] }, { lokasiLabel: 'PSCP E 2', sns: ['GN-1 '] }]), [
    'S/N GN-1 dipakai di lebih dari satu unit (PSCP D 1, PSCP E 2).',
  ]);
  assert.deepEqual(duplicateSnAcrossUnits([{ lokasiLabel: 'PSCP D 1', sns: ['GN-1', ''] }, { lokasiLabel: 'PSCP E 2', sns: ['GN-2'] }]), []);
});

test('form centang memakai form lengkap yang sama (EntryForm → BlockCard dengan catatan dll.)', () => {
  const section = readFileSync(new URL('../src/components/shared/GantiGeneratorSection.tsx', import.meta.url), 'utf8');
  const checklist = section.slice(section.indexOf('const MultiUnitChecklist'), section.indexOf('export const GantiGeneratorSection'));
  assert.match(checklist, /<EntryForm e=\{g\.entryFor\(u\.unitId, u\)\}/);
  const blockCard = section.slice(section.indexOf('const BlockCard'), section.indexOf('const UnitTidakTerdaftarHint'));
  for (const label of ['S/N generator baru', 'S/N tabung', 'Foto generator', 'Kondisi generator lama', 'Catatan']) {
    assert.ok(blockCard.includes(label), label);
  }
  for (const tab of ['TabKegiatan', 'TabPerbaikan']) {
    const src = readFileSync(new URL(`../src/components/features/${tab}.tsx`, import.meta.url), 'utf8');
    assert.match(src, /for \(const snap of generatorSnaps\)/, tab);
  }
});
