import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  LOKASI_MANUAL_ENTRY,
  addLokasiRow,
  emptyLokasiRow,
  lokasiRowOptions,
  lokasiRowToList,
  removeLokasiRow,
  updateLokasiRow,
} from '../src/lib/utils/lokasiRows.ts';
import { formatLokasiRows } from '../src/lib/utils/lokasiFormat.ts';

// Data titik tiruan: PSCP D punya titik 1-2, Ruang Monitoring tidak bertitik.
const titik = { 'PSCP D': ['1', '2'], 'PSCP E': ['1'], 'Ruang Monitoring': ['-'] };
const lokasi2Options = (l) => titik[l] || [];
const opts = { peralatanManual: false, lokasi2Options };

test('lokasiRows: pilih lokasi mengosongkan titik, lokasi tanpa titik diisi "-"', () => {
  let rows = [emptyLokasiRow()];
  rows = updateLokasiRow(rows, 0, 'lokasi1', 'PSCP D', opts);
  assert.deepEqual(rows[0], { lokasi1: 'PSCP D', lokasi2: '', isManual: false });
  rows = updateLokasiRow(rows, 0, 'lokasi2', '2', opts);
  assert.equal(formatLokasiRows(rows), 'PSCP D 2');
  rows = updateLokasiRow(rows, 0, 'lokasi1', 'Ruang Monitoring', opts);
  assert.equal(rows[0].lokasi2, '-');
});

test('lokasiRows: Tambah Lokasi, hapus, manual, dan kembali ke daftar', () => {
  let rows = updateLokasiRow([emptyLokasiRow()], 0, 'lokasi1', 'PSCP D', opts);
  rows = updateLokasiRow(rows, 0, 'lokasi2', '1', opts);
  rows = addLokasiRow(rows, false);
  assert.equal(rows.length, 2);
  rows = updateLokasiRow(rows, 1, 'lokasi1', LOKASI_MANUAL_ENTRY, opts);
  assert.deepEqual(rows[1], { lokasi1: '', lokasi2: '-', isManual: true });
  rows = updateLokasiRow(rows, 1, 'lokasi1', 'Gudang SSES', opts);
  assert.equal(formatLokasiRows(rows), 'PSCP D 1, Gudang SSES');
  assert.deepEqual(lokasiRowToList(rows, 1)[1], emptyLokasiRow());
  assert.equal(removeLokasiRow(rows, 1, false).length, 1);
  assert.deepEqual(removeLokasiRow([rows[0]], 0, false), [emptyLokasiRow()]);
  // Peralatan manual: baris baru juga manual
  assert.deepEqual(addLokasiRow([], true), [{ lokasi1: '', lokasi2: '-', isManual: true }]);
});

test('lokasiRows: opsi menyembunyikan lokasi/titik yang sudah dipakai baris lain', () => {
  const rows = [{ lokasi1: 'PSCP E', lokasi2: '1' }, { lokasi1: 'PSCP D', lokasi2: '1' }, emptyLokasiRow()];
  const o = lokasiRowOptions(rows, 2, ['PSCP D', 'PSCP E', 'Ruang Monitoring'], lokasi2Options);
  assert.deepEqual(o.lokasi1, ['PSCP D', 'Ruang Monitoring']); // PSCP E habis titiknya
  const o2 = lokasiRowOptions([...rows.slice(0, 2), { lokasi1: 'PSCP D', lokasi2: '' }], 2, ['PSCP D'], lokasi2Options);
  assert.deepEqual(o2.lokasi2, ['2']);
  assert.equal(lokasiRowOptions([{ lokasi1: 'Ruang Monitoring', lokasi2: '-' }], 0, [], lokasi2Options).lokasi2Disabled, true);
});

const tab = readFileSync(new URL('../src/components/features/TabKegiatan.tsx', import.meta.url), 'utf8');

test('TabKegiatan: lokasi bertingkat bila peralatan dipilih, teks bebas bila tanpa peralatan', () => {
  assert.match(tab, /const lokasiBertingkat = isManualPeralatan \|\| Boolean\(kegiatanData\.peralatan\)/);
  assert.match(tab, /\{lokasiBertingkat \? \(\s*<div[^>]*>\s*<LokasiRowsField/);
  // validasi, pesan WA, dan simpan memakai lokasi akhir
  assert.match(tab, /validateKegiatan\(laporanData\)/);
  assert.match(tab, /generateWA_Kegiatan\(laporanData, generatorInfo\)/);
  assert.match(tab, /lokasi: normalizeLokasi\(lokasiLaporan\)/);
});

test('TabKegiatan: switch Ganti/Pasang Generator hanya untuk peralatan X-Ray', () => {
  assert.match(tab, /const isXRayPeralatan = !isManualPeralatan && isXRayTipe\(penempatanData, kegiatanData\.peralatan\)/);
  assert.match(tab, /\{isXRayPeralatan && \(\s*<GantiGeneratorSection/);
  assert.match(tab, /const generatorSnaps = isXRayPeralatan \? gen\.snapshots\(\) : \[\]/);
});

test('LokasiRowsField punya tombol Tambah Lokasi dan opsi Ketik Manual', () => {
  const field = readFileSync(new URL('../src/components/shared/LokasiRowsField.tsx', import.meta.url), 'utf8');
  assert.match(field, /Tambah Lokasi/);
  assert.match(field, /\+ Ketik Manual \(Lokasi Lainnya\)/);
  assert.match(field, /data-field="lokasi"/);
});
