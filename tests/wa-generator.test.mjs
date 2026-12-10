import assert from 'node:assert/strict';
import test from 'node:test';
import { formatGeneratorBlock, validateGeneratorForm, isXRayJenis } from '../src/lib/utils/generatorMessage.ts';
import { generateWA_Perbaikan } from '../src/lib/utils/perbaikanMessage.ts';
import { generateWA_Kegiatan } from '../src/lib/utils/kegiatanMessage.ts';

const formData = {
  peralatan: 'X-Ray Rapiscan 620DV',
  lokasiList: [{ lokasi1: 'PSCP E', lokasi2: '2', isManual: false }],
  sumberLaporan: 'Avsec',
  indikasiAwal: 'X-Ray subsystem fault',
  tanggal: '2026-12-09',
  waktuMulai: '08:30',
  waktuSelesai: '11:10',
  lamaPengerjaan: '2 Jam 40 Menit',
  teknisi: 'Ahmad & Budi',
  permasalahan: '• X-Ray subsystem fault',
  tindakLanjut: '• Penggantian generator vertikal dan horizontal',
  status: 'Pekerjaan Selesai'
};

const gen = {
  lokasiUnit: 'PSCP E 2',
  snUnit: '6191223',
  items: [
    { posisi: 'Horizontal', snLama: 'H-1904-0031', snBaru: 'H-2305-0711', kondisiLama: 'Rusak', catatan: 'konektor HV retak' },
    { posisi: 'Vertikal', snLama: 'V-2108-0193', snBaru: 'V-2306-0058', kondisiLama: 'Rusak' }
  ]
};

test('Blok generator: urut Vertikal lalu Horizontal, catatan di bawah posisinya', () => {
  assert.equal(formatGeneratorBlock(gen), [
    '☢️ Penggantian Generator X-Ray PSCP E 2 (S/N unit 6191223) :',
    '• Vertikal : V-2108-0193 ➜ V-2306-0058 (lama: Rusak)',
    '• Horizontal : H-1904-0031 ➜ H-2305-0711 (lama: Rusak)',
    '  Catatan : konektor HV retak'
  ].join('\n'));
});

test('Blok generator: belum tercatat, dipasang kembali, dipindah, unit tanpa S/N', () => {
  const block = formatGeneratorBlock({
    lokasiUnit: 'X-Ray Conveyor Belt 11',
    snUnit: '',
    items: [
      { posisi: 'Vertikal', snLama: '', snBaru: 'V-1', kondisiLama: 'Normal', dipindahDari: 'PSCP E 3' },
      { posisi: 'Horizontal', snLama: 'H-2', snBaru: 'H-1', kondisiLama: 'Rusak', dipasangKembali: true }
    ]
  });
  assert.equal(block, [
    '☢️ Penggantian Generator X-Ray X-Ray Conveyor Belt 11 :',
    '• Vertikal : (belum tercatat) ➜ V-1 (dipindah dari PSCP E 3; lama: Normal)',
    '• Horizontal : H-2 ➜ H-1 (dipasang kembali; lama: Rusak)'
  ].join('\n'));
});

test('Blok generator kosong bila tidak ada item', () => {
  assert.equal(formatGeneratorBlock(null), '');
  assert.equal(formatGeneratorBlock({ lokasiUnit: 'PSCP E 2', items: [] }), '');
});

test('S/N tabung dan kode sumber tidak pernah masuk pesan WA', () => {
  const block = formatGeneratorBlock({ ...gen, items: gen.items.map(i => ({ ...i, snTabung: 'TB-9', kodeSumber: 'KS-9' })) });
  assert.doesNotMatch(block, /TB-9|KS-9|tabung|Kode Sumber/i);
});

test('Perbaikan: blok generator di antara Tindak lanjut dan Status; tanpa generator pesan tidak berubah', () => {
  const tanpa = generateWA_Perbaikan(formData, false);
  assert.equal(generateWA_Perbaikan(formData, false, null), tanpa);
  const msg = generateWA_Perbaikan(formData, false, gen);
  assert.ok(msg.includes('• Penggantian generator vertikal dan horizontal\n\n☢️ Penggantian Generator X-Ray PSCP E 2 (S/N unit 6191223) :\n'));
  assert.ok(msg.includes('  Catatan : konektor HV retak\n\n✅ Status : Pekerjaan Selesai'));
  assert.equal(msg.replace(`${formatGeneratorBlock(gen)}\n\n`, ''), tanpa);
});

test('Perbaikan verifikasi ETD tidak memuat blok generator', () => {
  assert.doesNotMatch(generateWA_Perbaikan(formData, true, gen), /Generator/);
});

test('Kegiatan: blok generator di akhir pesan; tanpa generator pesan tidak berubah', () => {
  const base = { tanggal: '2026-12-10', waktuMulai: '13:00', waktuSelesai: '14:30', lokasi: 'PSCP E 2', kegiatan: 'Uji swap generator' };
  const tanpa = generateWA_Kegiatan(base);
  assert.equal(generateWA_Kegiatan(base, null), tanpa);
  assert.equal(generateWA_Kegiatan(base, gen), `${tanpa}\n\n${formatGeneratorBlock(gen)}`);
});

test('Validasi form generator', () => {
  const blok = { posisi: 'Vertikal', sn: 'V-1', snTabung: '', hasFoto: true, kondisiLama: 'Rusak', catatan: '' };
  assert.deepEqual(validateGeneratorForm({ aktif: false, unitId: null, blocks: [] }), []);
  assert.deepEqual(validateGeneratorForm({ aktif: true, unitId: 'u', blocks: [blok] }), []);
  assert.deepEqual(validateGeneratorForm({ aktif: true, unitId: null, blocks: [] }), ['Unit X-Ray belum dipilih.', 'Pilih generator yang diganti (Vertikal / Horizontal).']);
  assert.deepEqual(
    validateGeneratorForm({ aktif: true, unitId: 'u', blocks: [{ ...blok, sn: ' ', hasFoto: false }] }),
    ['S/N generator vertikal wajib diisi!', 'Foto generator vertikal wajib diunggah!']
  );
  assert.deepEqual(
    validateGeneratorForm({ aktif: true, unitId: 'u', blocks: [blok, { ...blok, posisi: 'Horizontal', sn: 'v-1' }] }),
    ['S/N generator yang sama tidak boleh dipakai untuk dua posisi.']
  );
  // S/N tabung dan catatan tidak wajib.
  assert.deepEqual(validateGeneratorForm({ aktif: true, unitId: 'u', blocks: [{ ...blok, snTabung: '', catatan: '' }] }), []);
});

test('Hanya jenis X-Ray yang punya generator (Mirroring X-Ray tidak)', () => {
  assert.equal(isXRayJenis('X-Ray'), true);
  assert.equal(isXRayJenis('Mirroring X-Ray'), false);
  assert.equal(isXRayJenis('WTMD'), false);
  assert.equal(isXRayJenis(undefined), false);
});
