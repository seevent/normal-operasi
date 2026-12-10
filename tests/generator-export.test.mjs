import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {
  GENERATOR_EXPORT_HEADERS,
  buildGeneratorExportRows,
  buildGeneratorWorkbook,
  generatorExportFileName,
} from '../src/lib/utils/generatorExport.ts';

const units = [
  { unitId: 'u3', tipe: 'X-Ray Rapiscan 620DV', lokasi: 'PSCP E', titik: '3', lokasiLabel: 'PSCP E 3', snUnit: '61208N33', milik: 'API', kodeSumber: '', status: '' },
  { unitId: 'u4', tipe: 'X-Ray Rapiscan 620DV', lokasi: 'PSCP E', titik: '4', lokasiLabel: 'PSCP E 4', snUnit: '6191711', milik: 'API', kodeSumber: 'KS-4', status: '' },
];
const T1 = '2026-12-01T00:00:00+00:00';
const T2 = '2026-12-10T03:00:00+00:00';
const rows = [
  // u4 Vertikal: data awal, lalu diganti (lama rusak + catatan)
  { id: 'a', id_unit: 'u4', posisi: 'Vertikal', serial_number: 'V-OLD', foto_url: 'https://x/a', dipasang_pada: T1, sumber: 'data_awal', dilepas_pada: T2, kondisi_dilepas: 'Rusak', catatan_dilepas: 'konektor HV retak' },
  // S/N dari u3 Horizontal dipindah ke u4 Vertikal pada waktu yang sama
  { id: 'b', id_unit: 'u3', posisi: 'Horizontal', serial_number: 'H-9', foto_url: 'https://x/b', dipasang_pada: T1, sumber: 'data_awal', dilepas_pada: T2, kondisi_dilepas: 'Dipindah', dipindah_ke_unit: 'u4' },
  { id: 'c', id_unit: 'u4', posisi: 'Vertikal', serial_number: 'h-9', sn_tabung: 'TB-1', foto_url: 'https://x/c', dipasang_pada: T2, sumber: 'perbaikan', teknisi: 'Ahmad & Budi' },
];

test('export: 1 baris per posisi, posisi kosong "Belum tercatat", catatan generator lama, sumber dipindah', () => {
  const out = buildGeneratorExportRows(units, rows);
  assert.equal(out.length, 4);
  assert.deepEqual(out.map(r => `${r.lokasi}|${r.posisi}|${r.snGenerator}`), [
    'PSCP E 3|Vertikal|', 'PSCP E 3|Horizontal|', 'PSCP E 4|Vertikal|h-9', 'PSCP E 4|Horizontal|',
  ]);
  assert.equal(out[0].catatan, 'Belum tercatat');
  const v4 = out[2];
  assert.equal(v4.snTabung, 'TB-1');
  assert.equal(v4.kodeSumber, 'KS-4');
  assert.equal(v4.sumber, 'Perbaikan · Ahmad & Budi · dipindah dari PSCP E 3');
  assert.equal(v4.catatan, 'Generator lama: konektor HV retak');
  assert.deepEqual(out.map(r => r.no), [1, 2, 3, 4]);
});

test('export: opsi riwayat menambah baris generator yang dilepas', () => {
  const out = buildGeneratorExportRows(units, rows, { riwayat: true });
  const hist = out.filter(r => r.riwayat);
  assert.equal(hist.length, 2);
  assert.match(hist.find(r => r.snGenerator === 'H-9').catatan, /^Dilepas 10\/12\/2026 · dipindah ke PSCP E 4$/);
  assert.match(hist.find(r => r.snGenerator === 'V-OLD').catatan, /Rusak · konektor HV retak$/);
});

test('workbook: header 13 kolom, baris data, foto ditanam, tanpa foto = tautan', async () => {
  const out = buildGeneratorExportRows(units, rows);
  const png1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const photos = out.map(r => (r.fotoUrl ? { dataUrl: png1x1, width: 1, height: 1, extension: 'png' } : null));
  const wb = buildGeneratorWorkbook(ExcelJS, out, photos, { judul: 'Generator X-Ray', keterangan: 'Semua' });
  const ws = wb.getWorksheet('Generator X-Ray');
  assert.deepEqual(GENERATOR_EXPORT_HEADERS.map((_, i) => ws.getRow(4).getCell(i + 1).value), [...GENERATOR_EXPORT_HEADERS]);
  assert.equal(ws.getRow(7).getCell(8).value, 'h-9');
  assert.equal(ws.getImages().length, 1);
  const buf = await wb.xlsx.writeBuffer();
  assert.ok(buf.byteLength > 1000);

  const wb2 = buildGeneratorWorkbook(ExcelJS, out, null, { judul: 'x', keterangan: 'y' });
  assert.deepEqual(wb2.getWorksheet('Generator X-Ray').getRow(7).getCell(10).value, { text: 'Lihat foto', hyperlink: 'https://x/c' });
});

test('nama berkas', () => {
  assert.equal(generatorExportFileName('xlsx', new Date(2026, 11, 10)), 'Generator_XRay_SSES_T2_2026-12-10.xlsx');
});
