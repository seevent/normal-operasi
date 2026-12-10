import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildXRayUnits,
  isXRayTipe,
  resolveUnitFromLokasi,
  unitsForTipe,
  activeGeneratorAt,
  snStatus,
  unitHistory,
  isRecentReplacement,
  mentionsGeneratorReplacement,
  unitMatchesSearch,
} from '../src/lib/utils/generatorUnit.ts';

const P = (id, tipe, jenis, lokasi, titik, unit = {}) => ({
  id: `p-${id}`,
  id_unit: id,
  tipe_peralatan: { nama: tipe, jenis_peralatan: { nama: jenis } },
  unit_peralatan: { id, serial_number: unit.sn ?? null, milik: unit.milik ?? null, kode_sumber: unit.kode ?? null, status: 'operasi' },
  lokasi: { nama: lokasi },
  titik_lokasi: titik == null ? null : { nomor: titik },
});

const penempatan = [
  P('u3', 'X-Ray Rapiscan 620DV', 'X-Ray', 'PSCP E', '3', { sn: '61208N33' }),
  P('u2', 'X-Ray Rapiscan 620DV', 'X-Ray', 'PSCP E', '2', { sn: '6191223', kode: 'KS-01' }),
  P('u10', 'X-Ray Rapiscan 620DV', 'X-Ray', 'PSCP E', '10', { sn: 'X10' }),
  P('m1', 'Mirroring X-Ray A', 'Mirroring X-Ray', 'PSCP E', '2'),
  P('w1', 'WTMD CEIA', 'WTMD', 'PSCP E', '2'),
  P('bc', 'X-Ray Smith Heimann HS 100100T-2is', 'X-Ray', 'Redline Arrival F', null, { milik: 'Bea Cukai' }),
];

test('buildXRayUnits: hanya jenis X-Ray, urut lokasi lalu titik numerik, milik kosong = API', () => {
  const units = buildXRayUnits(penempatan);
  assert.deepEqual(units.map(u => u.lokasiLabel), ['PSCP E 2', 'PSCP E 3', 'PSCP E 10', 'Redline Arrival F']);
  assert.equal(units[0].snUnit, '6191223');
  assert.equal(units[0].kodeSumber, 'KS-01');
  assert.equal(units[0].milik, 'API');
  assert.equal(units[3].milik, 'Bea Cukai');
  assert.equal(units[3].snUnit, '');
});

test('isXRayTipe: Mirroring X-Ray dan WTMD bukan X-Ray', () => {
  assert.equal(isXRayTipe(penempatan, 'X-Ray Rapiscan 620DV'), true);
  assert.equal(isXRayTipe(penempatan, 'Mirroring X-Ray A'), false);
  assert.equal(isXRayTipe(penempatan, 'WTMD CEIA'), false);
  assert.equal(isXRayTipe(penempatan, ''), false);
});

test('resolveUnitFromLokasi: tepat satu unit dari tipe + lokasi + titik', () => {
  const units = buildXRayUnits(penempatan);
  assert.equal(resolveUnitFromLokasi(units, 'X-Ray Rapiscan 620DV', 'PSCP E', '2')?.unitId, 'u2');
  assert.equal(resolveUnitFromLokasi(units, 'X-Ray Rapiscan 620DV', 'PSCP E', ''), null);
  assert.equal(resolveUnitFromLokasi(units, 'X-Ray Smith Heimann HS 100100T-2is', 'Redline Arrival F', '-')?.unitId, 'bc');
  assert.equal(resolveUnitFromLokasi(units, 'WTMD CEIA', 'PSCP E', '2'), null);
});

test('unitsForTipe: disaring ke tipe X-Ray, selain itu semua unit', () => {
  const units = buildXRayUnits(penempatan);
  assert.equal(unitsForTipe(units, 'X-Ray Rapiscan 620DV').length, 3);
  assert.equal(unitsForTipe(units, '').length, 4);
  assert.equal(unitsForTipe(units, 'WTMD CEIA').length, 4);
});

const rows = [
  { id: 'a', id_unit: 'u2', posisi: 'Vertikal', serial_number: 'V-1', foto_url: 'https://x/a', dipasang_pada: '2026-11-01T00:00:00Z', sumber: 'perbaikan', dilepas_pada: '2026-12-01T00:00:00Z', kondisi_dilepas: 'Rusak' },
  { id: 'b', id_unit: 'u2', posisi: 'Vertikal', serial_number: 'V-2', foto_url: 'https://x/b', dipasang_pada: '2026-12-01T00:00:00Z', sumber: 'perbaikan' },
  { id: 'c', id_unit: 'u3', posisi: 'Horizontal', serial_number: 'H-9', foto_url: 'https://x/c', dipasang_pada: '2026-10-01T00:00:00Z', sumber: 'data_awal' },
];

test('snStatus: sama, dipindah, dipasang kembali (tanpa beda huruf besar/kecil), baru', () => {
  const units = buildXRayUnits(penempatan);
  assert.equal(snStatus(rows, units, 'u2', 'Vertikal', 'v-2').kind, 'sama');
  const pindah = snStatus(rows, units, 'u2', 'Horizontal', 'h-9');
  assert.equal(pindah.kind, 'dipindah');
  assert.equal(pindah.dari.lokasiLabel, 'PSCP E 3');
  assert.equal(snStatus(rows, units, 'u2', 'Vertikal', 'v-1').kind, 'dipasang_kembali');
  assert.equal(snStatus(rows, units, 'u2', 'Horizontal', 'v-1').kind, 'baru');
  assert.equal(snStatus(rows, units, 'u2', 'Vertikal', '  ').kind, 'kosong');
});

test('activeGeneratorAt dan unitHistory (terbaru dulu)', () => {
  assert.equal(activeGeneratorAt(rows, 'u2', 'Vertikal')?.serial_number, 'V-2');
  assert.equal(activeGeneratorAt(rows, 'u2', 'Horizontal'), null);
  assert.deepEqual(unitHistory(rows, 'u2').Vertikal.map(r => r.id), ['b', 'a']);
});

test('isRecentReplacement: 30 hari, data awal tidak dihitung', () => {
  const now = new Date('2026-12-10T00:00:00Z');
  assert.equal(isRecentReplacement(rows[1], now), true);
  assert.equal(isRecentReplacement(rows[0], now), false);
  assert.equal(isRecentReplacement({ ...rows[2], dipasang_pada: '2026-12-09T00:00:00Z' }, now), false);
});

test('mentionsGeneratorReplacement', () => {
  assert.equal(mentionsGeneratorReplacement('• Melakukan penggantian generator vertikal'), true);
  assert.equal(mentionsGeneratorReplacement('• Ganti generator'), true);
  assert.equal(mentionsGeneratorReplacement('• Mengganti 1 generator'), true);
  assert.equal(mentionsGeneratorReplacement('• Cek generator, normal'), false);
});

test('unitMatchesSearch: S/N unit, S/N generator aktif, kode sumber, lokasi', () => {
  const units = buildXRayUnits(penempatan);
  const u2 = units.find(u => u.unitId === 'u2');
  assert.equal(unitMatchesSearch(u2, rows, 'pscp e 2'), true);
  assert.equal(unitMatchesSearch(u2, rows, '6191223'), true);
  assert.equal(unitMatchesSearch(u2, rows, 'v-2'), true);
  assert.equal(unitMatchesSearch(u2, rows, 'ks-01'), true);
  assert.equal(unitMatchesSearch(u2, rows, 'v-1'), false);
});

test('unitMatchesSearch: kata pendek hanya cocok di awal kata ("pscp e 2" tidak cocok PSCP D 2 Heimann)', () => {
  const pd = { unitId: 'd2', tipe: 'X-Ray Smith Heimann HS 6040T-2is', lokasi: 'PSCP D', titik: '2', lokasiLabel: 'PSCP D 2', snUnit: '148728', milik: 'API', kodeSumber: '', status: '' };
  const pe = { ...pd, unitId: 'e2', tipe: 'X-Ray Rapiscan 620DV', lokasi: 'PSCP E', lokasiLabel: 'PSCP E 2', snUnit: '6191223' };
  assert.equal(unitMatchesSearch(pd, [], 'pscp e 2'), false);
  assert.equal(unitMatchesSearch(pe, [], 'pscp e 2'), true);
  assert.equal(unitMatchesSearch(pd, [], '8728'), true);
});
