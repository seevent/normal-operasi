import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  lokasiParts,
  peralatanParts,
  reportMatchesUnit,
  unitHistory,
  historyIndex,
  countHistory,
  similarCounts,
  kalibrasiBlock,
  parseXRayParams,
  kalibrasiParamTable,
  formatBulan,
} from '../src/lib/utils/unitHistoryMatch.ts';
import {
  buildPeralatanUnits,
  countPlacementsWithoutUnit,
  groupByLokasi,
  countByJenis,
  unitMatchesQuery,
  umurTahun,
} from '../src/lib/utils/peralatanUnit.ts';

// Contoh di bawah diambil dari data asli laporan_operasional dan penempatan_peralatan (Des 2026).
const XRAY_F1 = { lokasiLabel: 'PSCP F 1', jenis: 'X-Ray', tipe: 'X-Ray Rapiscan 620DV' };
const WTMD_F1 = { lokasiLabel: 'PSCP F 1', jenis: 'WTMD', tipe: 'WTMD CEIA HI-PE/PZ Multizone' };
const HHMD_F1 = { lokasiLabel: 'PSCP F 1', jenis: 'HHMD', tipe: 'HHMD CEIA' };
const ETD_F1 = { lokasiLabel: 'PSCP F 1', jenis: 'ETD', tipe: 'ETD Leidos B220' };
const MIRROR = { lokasiLabel: 'PSCP F 1', jenis: 'Mirroring X-Ray', tipe: 'Mirroring X-Ray ' };

const KAL_DES = `Kegiatan :
- Pembersihan X-Ray Rapiscan 620DV, WTMD CEIA HI-PE/PZ Multizone & HHMD CEIA
- Kalibrasi X-Ray Rapiscan 620DV, WTMD CEIA HI-PE/PZ Multizone & HHMD CEIA

Catatan :
X-Ray Rapiscan 620DV
- kV Vertikal/Horizontal : 160,8 kV / 170,6 kV
- mA Vertikal/Horizontal : 0,992 mA / 0,992 mA
- Ontime Vertikal/Horizontal : 251 h / 252 h
- Archive : +- 1 bulan

WTMD CEIA HI-PE/PZ Multizone
- Z1 : 25 - Z2 : 10 - Z3 : 25`;

const kal = (id, tanggal, kvH, onV, onH) => ({
  id,
  tanggal,
  jenis: 'Kalibrasi',
  lokasi: 'PSCP F 1',
  peralatan: 'X-Ray, WTMD',
  uraian: `Catatan :\nX-Ray Rapiscan 620DV\n- kV Vertikal/Horizontal : 160,8 kV / ${kvH} kV\n- mA Vertikal/Horizontal : 0,992 mA / 0,992 mA\n- Ontime Vertikal/Horizontal : ${onV} h / ${onH} h\n- Archive : +- 1 bulan`,
});

test('lokasi laporan dirapikan: "PSCP F No.1" sama dengan "PSCP F 1"', () => {
  assert.deepEqual(lokasiParts('PSCP F No.1'), ['pscp f 1']);
  assert.deepEqual(lokasiParts('Breakdown D, Lift D, Mainframe E'), ['breakdown d', 'lift d', 'mainframe e']);
  assert.ok(reportMatchesUnit({ lokasi: 'PSCP F No.1', peralatan: 'X-Ray Rapiscan 620DV' }, XRAY_F1));
});

test('lokasi tanpa titik atau lokasi gabungan "&" tidak ditebak', () => {
  assert.equal(reportMatchesUnit({ lokasi: 'PSCP F', peralatan: 'X-ray, WTMD, ETD & Body Scanner' }, XRAY_F1), false);
  assert.equal(
    reportMatchesUnit({ lokasi: 'HBSCP 2.4 & 2.5', peralatan: 'X-Ray & ETD' }, { lokasiLabel: 'HBSCP 2.4', jenis: 'X-Ray', tipe: 'X-Ray Rapiscan 628DV' }),
    false,
  );
  assert.equal(reportMatchesUnit({ lokasi: 'PSCP F 1', peralatan: 'X-Ray Rapiscan 620DV' }, { ...XRAY_F1, lokasiLabel: 'PSCP F 10' }), false);
});

test('Kalibrasi "X-Ray, WTMD, HHMD" di PSCP F 1 masuk ke 3 unit, tidak ke ETD', () => {
  const row = { lokasi: 'PSCP F 1', peralatan: 'X-Ray, WTMD, HHMD' };
  assert.deepEqual(
    [XRAY_F1, WTMD_F1, HHMD_F1, ETD_F1].map(u => reportMatchesUnit(row, u)),
    [true, true, true, false],
  );
});

test('peralatan dipecah per "," dan "&"; ejaan Xray/X-ray sama, Mirroring X-Ray tetap beda', () => {
  assert.deepEqual(peralatanParts('X-Ray & ETD'), ['xray', 'etd']);
  assert.deepEqual(peralatanParts('Xray, WTMD, Extension Conveyor, ETD & Body Scanner'), ['xray', 'wtmd', 'extensionconveyor', 'etd', 'bodyscanner']);
  assert.ok(reportMatchesUnit({ lokasi: 'PSCP F 1', peralatan: 'X-ray, WTMD' }, XRAY_F1));
  assert.equal(reportMatchesUnit({ lokasi: 'PSCP F 1', peralatan: 'X-Ray' }, MIRROR), false);
  assert.ok(reportMatchesUnit({ lokasi: 'PSCP F 1', peralatan: 'Mirroring X-Ray' }, MIRROR));
});

test('tipe tidak lengkap atau teks bebas tidak dicocokkan', () => {
  assert.equal(reportMatchesUnit({ lokasi: 'PSCP F 1', peralatan: 'X-Ray Rapiscan' }, XRAY_F1), false);
  assert.equal(reportMatchesUnit({ lokasi: 'PSCP F 1', peralatan: 'All Faskampen' }, XRAY_F1), false);
  assert.ok(reportMatchesUnit({ lokasi: 'PSCP F 1', peralatan: 'WTMD CEIA HI-PE/PZ Multizone' }, WTMD_F1));
});

test('riwayat: hanya Perbaikan/Kegiatan/Kalibrasi, terbaru dulu, dengan jumlah per jenis', () => {
  const rows = [
    { id: 'a', tanggal: '2026-12-13', waktu: '12:50 - 15:45', jenis: 'Perbaikan', lokasi: 'PSCP F 1', peralatan: 'X-Ray Rapiscan 620DV' },
    { id: 'b', tanggal: '2026-12-19', waktu: '06:33 - 07:00', jenis: 'Perbaikan', lokasi: 'PSCP F 1', peralatan: 'X-Ray Rapiscan 620DV' },
    { id: 'c', tanggal: '2026-12-11', waktu: '17:40 - 18:35', jenis: 'Kalibrasi', lokasi: 'PSCP F 1', peralatan: 'X-Ray, WTMD, HHMD' },
    { id: 'd', tanggal: '2026-12-18', jenis: 'Storing', lokasi: 'PSCP F 1', peralatan: 'X-Ray Rapiscan 620DV' },
    { id: 'e', tanggal: '2026-12-01', jenis: 'Perbaikan', lokasi: 'PSCP F 2', peralatan: 'X-Ray Rapiscan 620DV' },
  ];
  const h = unitHistory(rows, XRAY_F1);
  assert.deepEqual(h.map(r => r.id), ['b', 'a', 'c']);
  assert.deepEqual(countHistory(h), { Perbaikan: 2, Kegiatan: 0, Kalibrasi: 1, total: 3, terakhir: '2026-12-19' });

  // Indeks semua unit memberi hasil yang sama dengan unitHistory per unit.
  const units = [XRAY_F1, WTMD_F1, HHMD_F1, ETD_F1].map((u, i) => ({ ...u, unitId: `u${i}` }));
  const idx = historyIndex(rows, units);
  for (const u of units) assert.deepEqual(idx.get(u.unitId).map(r => r.id), unitHistory(rows, u).map(r => r.id));
  assert.deepEqual(idx.get('u1').map(r => r.id), ['c']);
  assert.deepEqual(idx.get('u3'), []);
});

test('laporan kembar (jenis, tanggal, waktu, uraian sama) ditandai, tidak dihapus', () => {
  const base = { jenis: 'Perbaikan', tanggal: '2026-11-06', waktu: '15:00 - 15:11', uraian: '• Indikator Lampu Sensor Nyala Ketika Tidak Ada Barang' };
  const m = similarCounts([{ id: 'x', ...base }, { id: 'y', ...base }, { id: 'z', ...base, waktu: '16:00' }]);
  assert.equal(m.get('x'), 2);
  assert.equal(m.get('y'), 2);
  assert.equal(m.has('z'), false);
});

test('blok catatan Kalibrasi per tipe unit dan parameter X-Ray (koma desimal)', () => {
  const block = kalibrasiBlock(KAL_DES, 'X-Ray Rapiscan 620DV');
  assert.ok(block.startsWith('X-Ray Rapiscan 620DV\n- kV'));
  assert.ok(!block.includes('WTMD'));
  assert.deepEqual(parseXRayParams(block), { kvV: 160.8, kvH: 170.6, maV: 0.992, maH: 0.992, onV: 251, onH: 252 });
  assert.ok(kalibrasiBlock(KAL_DES, 'WTMD CEIA HI-PE/PZ Multizone').includes('Z1 : 25'));
  assert.equal(kalibrasiBlock(KAL_DES, 'X-Ray Rapiscan 628DV'), null);
  assert.deepEqual(parseXRayParams('X-Ray Nuctech CX100100D\n- kV Vertikal/Horizontal : 159.9 kV / 159.9 kV'), {
    kvV: 159.9, kvH: 159.9, maV: null, maH: null, onV: null, onH: null,
  });
  assert.equal(parseXRayParams('- kV Vertikal/Horizontal : kV / kV'), null);
});

test('tabel parameter: lama → baru, tandai kV berubah dan Ontime turun (PSCP F 1 Okt–Des 2026)', () => {
  const t = kalibrasiParamTable([kal('des', '2026-12-11', '170,6', 251, 252), kal('okt', '2026-10-11', '160,8', 861, 862), kal('nov', '2026-11-11', '170,6', 121, 121)], 'X-Ray Rapiscan 620DV');
  assert.deepEqual(t.map(r => r.id), ['okt', 'nov', 'des']);
  assert.deepEqual(t[0].tanda, {});
  assert.deepEqual(t[1].tanda, { kvH: true, onV: true, onH: true });
  assert.deepEqual(t[2].tanda, {});
});

test('nama bulan Indonesia', () => {
  assert.equal(formatBulan('2026-12'), 'Desember 2026');
});

const P = (id, jenis, tipe, lokasi, titik, unit) => ({
  id: `p-${id}`,
  id_unit: unit ? id : null,
  tipe_peralatan: { nama: tipe, varian: null, jenis_peralatan: { nama: jenis } },
  unit_peralatan: unit ? { id, serial_number: unit.sn ?? null, milik: unit.milik ?? 'API', status: 'operasi', tahun_instalasi: unit.tahun ?? null, foto_url: unit.foto ?? null } : null,
  lokasi: { nama: lokasi },
  titik_lokasi: titik ? { nomor: titik } : null,
});

const PEN = [
  P('u1', 'X-Ray', 'X-Ray Rapiscan 620DV', 'PSCP F', '1', { sn: '6154318', tahun: '2017' }),
  P('u2', 'WTMD', 'WTMD CEIA HI-PE/PZ Multizone', 'PSCP F', '1', { sn: '' }),
  P('u3', 'X-Ray', 'X-Ray Rapiscan 620DV', 'PSCP F', '10', { sn: 'A10' }),
  P('u4', 'X-Ray', 'X-Ray Rapiscan 620DV', 'PSCP F', '2', { sn: 'A2' }),
  P('u5', 'X-Ray', 'X-Ray Nuctech CX100100D', 'HBSCP', '2.5', { sn: 'BC1', milik: 'Bea Cukai' }),
  P('ac', 'Access Control', 'Access Control', 'Aviobridge D', '1', null),
  P('u6', 'HHMD', 'HHMD CEIA', 'Arrival F', '', { sn: 'H1' }),
];

test('unit: hanya milik API dan yang punya data unit; penempatan tanpa unit dihitung terpisah', () => {
  const units = buildPeralatanUnits(PEN);
  assert.deepEqual(units.map(u => u.unitId), ['u6', 'u2', 'u1', 'u4', 'u3']);
  assert.equal(units[2].lokasiLabel, 'PSCP F 1');
  assert.equal(countPlacementsWithoutUnit(PEN), 1);
});

test('kelompok per lokasi lalu titik (urut angka: 1, 2, 10)', () => {
  const g = groupByLokasi(buildPeralatanUnits(PEN));
  assert.deepEqual(g.map(x => x.lokasi), ['Arrival F', 'PSCP F']);
  assert.deepEqual(g[1].titik.map(t => t.titik), ['1', '2', '10']);
  assert.equal(g[1].titik[0].units.length, 2);
  assert.deepEqual(countByJenis(buildPeralatanUnits(PEN)), [
    { jenis: 'X-Ray', count: 3 },
    { jenis: 'HHMD', count: 1 },
    { jenis: 'WTMD', count: 1 },
  ]);
});

test('cari: S/N sebagian, lokasi-titik; huruf pendek cocok di awal kata', () => {
  const u1 = buildPeralatanUnits(PEN).find(u => u.unitId === 'u1');
  assert.ok(unitMatchesQuery(u1, '6154'));
  assert.ok(unitMatchesQuery(u1, 'pscp f 1'));
  assert.ok(unitMatchesQuery(u1, 'rapiscan'));
  assert.equal(unitMatchesQuery(u1, 'wtmd'), false);
});

test('umur dari tahun instalasi', () => {
  const now = new Date(2026, 11, 20);
  assert.equal(umurTahun('2017', now), 9);
  assert.equal(umurTahun('', now), null);
  assert.equal(umurTahun('abc', now), null);
});
