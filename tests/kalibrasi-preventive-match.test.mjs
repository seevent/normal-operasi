import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REASON_AMBIGUOUS,
  REASON_NO_ASSET,
  REASON_NOT_IN_PREVENTIVE,
  kalibrasiMonthlyKey,
  matchKalibrasiToPreventive,
  normalizePlace,
  parseAssetPlace,
} from '../src/lib/utils/kalibrasiPreventiveMatch.ts';

// Nama aset diambil apa adanya dari prima_assets (Supabase) agar aturan diuji terhadap penamaan PRIMA sebenarnya.
const a = (equipmentNumber, assetType, name) => ({ equipmentNumber, assetType, name });
const ASSETS = [
  a('ESE011000074748', 'X-RAY KABIN', 'X-Ray Kabin PSCP D No.1'),
  a('ESE011000074749', 'X-RAY KABIN', 'X-Ray Kabin PSCP D No.2'),
  a('ESE011000074758', 'X-RAY KABIN', 'X-Ray Kabin SSCP E'),
  a('ESE011000074771', 'X-RAY KABIN', 'X-Ray Kabin Arrival F'),
  a('ESE021000074730', 'X-RAY BAGASI', 'X-Ray Bagasi HBSCP 1.1'),
  a('ESE021000074742', 'X-RAY BAGASI', 'X-Ray Bagasi HBSCP Umrah 2.7'),
  a('ESE021000074744', 'X-RAY BAGASI', 'X-Ray Bagasi Breakdown Umrah Belt 15'),
  a('ESE021000074746', 'X-RAY BAGASI', 'X-Ray Bagasi Red Lane No.1 Arr F'),
  a('ESE061000074772', 'WALK THROUGH METAL DETECTOR', 'Walk Through Metal Detector PSCP 2D No.1'),
  a('ESE061000074776', 'WALK THROUGH METAL DETECTOR', 'Walk Through Metal Detector Transfer Desk 2D'),
  a('ESE061000074781', 'WALK THROUGH METAL DETECTOR', 'Walk Through Metal Detector SSCP 2E'),
  a('ESE051000074801', 'HANDHELD METAL DETECTOR', 'Handheld Metal Detector PSCP 2D No.1'),
  a('ESE051000074813', 'HANDHELD METAL DETECTOR', 'Handheld Metal Detector SSCP 2E'),
  a('ESE051000074814', 'HANDHELD METAL DETECTOR', 'Handheld Metal Detector SSCP 2E'),
  a('ESE071000074793', 'BODY SCANNER', 'Body Scanner PSCP 2D No.2'),
  a('ESE071000074798', 'BODY SCANNER', 'Body Scanner PSCP Umrah No.2'),
  a('ESE071000074799', 'BODY SCANNER', 'Body Scanner PSCP Umrah No.4'),
  a('ESE091000074897', 'ETD DESKTOP', 'ETD Desktop PSCP 2D'),
  a('ESE091000074900', 'ETD DESKTOP', 'ETD Desktop HBSCP 2.5'),
  a('ESE121000074827', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Avio D1'),
  a('ESE121000074828', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Avio D2'),
  a('ESE121000074837', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu BL D1'),
  a('ESE121000074882', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Arrival F1'),
  a('ESE121000074886', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Breakdown E1'),
  a('ESE121000074891', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Lift Difable D'),
  a('ESE121000074894', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Lift Barang D'),
  a('ESE121000074896', 'ACCESS CONTROL SYSTEM', 'Access Control System Ruang Monitoring'),
];

const numbersOf = (result) => result.assets.map((x) => x.equipmentNumber);
const entry = (peralatan, lokasi1 = '', lokasi2 = '', extra = {}) => ({ peralatan, lokasi1, lokasi2, acLokasi: [], ...extra });

test('normalizePlace menyamakan PSCP 2D/PSCP D, Umroh/Umrah, Aviobridge/Avio', () => {
  assert.equal(normalizePlace('PSCP 2D'), 'PSCP D');
  assert.equal(normalizePlace('Transfer Desk 2D'), 'TRANSFER DESK D');
  assert.equal(normalizePlace('SSCP  2E'), 'SSCP E');
  assert.equal(normalizePlace('PSCP Umroh'), 'PSCP UMRAH');
  assert.equal(normalizePlace('Aviobridge D'), 'AVIO D');
  assert.equal(normalizePlace('Breakdown E1'), 'BREAKDOWN E1');
});

test('parseAssetPlace membaca tempat dan nomor dari nama PRIMA', () => {
  const p = (assetType, name) => parseAssetPlace({ assetType, name });
  assert.deepEqual(p('WALK THROUGH METAL DETECTOR', 'Walk Through Metal Detector PSCP 2D No.1'), { place: 'PSCP D', number: '1' });
  assert.deepEqual(p('X-RAY BAGASI', 'X-Ray Bagasi HBSCP 1.1'), { place: 'HBSCP', number: '1.1' });
  assert.deepEqual(p('X-RAY BAGASI', 'X-Ray Bagasi HBSCP Umrah 2.7'), { place: 'HBSCP UMRAH', number: '2.7' });
  assert.deepEqual(p('X-RAY BAGASI', 'X-Ray Bagasi Breakdown Umrah Belt 15'), { place: 'BREAKDOWN UMRAH', number: 'BELT 15' });
  assert.deepEqual(p('X-RAY BAGASI', 'X-Ray Bagasi Red Lane No.1 Arr F'), { place: 'RED LANE NO.1 ARR F', number: null });
  assert.deepEqual(p('ETD DESKTOP', 'ETD Desktop PSCP 2D'), { place: 'PSCP D', number: null });
  assert.deepEqual(p('ACCESS CONTROL SYSTEM', 'Access Control System Pintu Avio D1'), { place: 'AVIO D', number: '1' });
  assert.deepEqual(p('ACCESS CONTROL SYSTEM', 'Access Control System Pintu Breakdown E1'), { place: 'BREAKDOWN E1', number: null });
  assert.deepEqual(p('ACCESS CONTROL SYSTEM', 'Access Control System Ruang Monitoring'), { place: 'RUANG MONITORING', number: null });
});

test('lokasi + titik dicocokkan ke aset dengan tempat dan nomor yang sama, untuk tiap jenis yang dipilih', () => {
  const r = matchKalibrasiToPreventive([entry(['X-Ray', 'WTMD', 'HHMD'], 'PSCP D', '1')], ASSETS);
  assert.deepEqual(numbersOf(r), ['ESE011000074748', 'ESE061000074772', 'ESE051000074801']);
  assert.deepEqual(r.unmatched, []);
});

test('titik kosong dan model "Semua ..." = semua aset jenis itu di lokasi tersebut', () => {
  const r = matchKalibrasiToPreventive([entry(['X-Ray'], 'PSCP D', '', { xrayModel: 'Semua X-Ray' })], ASSETS);
  assert.deepEqual(numbersOf(r), ['ESE011000074748', 'ESE011000074749']);
});

test('titik kosong + model tertentu: titik diambil dari penempatan model itu', () => {
  const penempatan = [
    { lokasi: { nama: 'PSCP D' }, titik_lokasi: { nomor: '2' }, tipe_peralatan: { nama: 'Model B', jenis_peralatan: { nama: 'X-Ray' } } },
    { lokasi: { nama: 'PSCP D' }, titik_lokasi: { nomor: '1' }, tipe_peralatan: { nama: 'Model A', jenis_peralatan: { nama: 'X-Ray' } } },
  ];
  const r = matchKalibrasiToPreventive([entry(['X-Ray'], 'PSCP D', '', { xrayModel: 'Model B' })], ASSETS, penempatan);
  assert.deepEqual(numbersOf(r), ['ESE011000074749']);
});

test('aset tanpa nomor yang satu-satunya di tempat itu ikut cocok (ETD PSCP D titik 2, SSCP tanpa titik)', () => {
  const r = matchKalibrasiToPreventive(
    [entry(['ETD'], 'PSCP D', '2'), entry(['X-Ray', 'WTMD'], 'SSCP E', '-'), entry(['WTMD'], 'Transfer Desk D', '-')],
    ASSETS,
  );
  assert.deepEqual(numbersOf(r), ['ESE091000074897', 'ESE011000074758', 'ESE061000074781', 'ESE061000074776']);
  assert.deepEqual(r.unmatched, []);
});

test('HHMD SSCP: titik 1 = nomor ESE terkecil, titik 2 = berikutnya (ketetapan pengguna)', () => {
  const assets = [
    ...ASSETS,
    a('ESE051000074820', 'HANDHELD METAL DETECTOR', 'Handheld Metal Detector SSCP 2F'),
    a('ESE051000074819', 'HANDHELD METAL DETECTOR', 'Handheld Metal Detector SSCP 2F'),
  ];
  const one = (lok, t) => numbersOf(matchKalibrasiToPreventive([entry(['HHMD'], lok, t)], assets));
  assert.deepEqual(one('SSCP E', '1'), ['ESE051000074813']);
  assert.deepEqual(one('SSCP E', '2'), ['ESE051000074814']);
  assert.deepEqual(one('SSCP F', '1'), ['ESE051000074819']);
  assert.deepEqual(one('SSCP F', '2'), ['ESE051000074820']);
  const r = matchKalibrasiToPreventive([entry(['HHMD'], 'SSCP E', '3')], assets);
  assert.deepEqual(r.unmatched, [{ label: 'HHMD SSCP E 3', reason: REASON_AMBIGUOUS }]);
});

test('di luar SSCP, dua aset bernama sama tanpa nomor + titik tertentu tetap ambigu, tidak ditebak', () => {
  const assets = [
    a('ESE000000000002', 'HANDHELD METAL DETECTOR', 'Handheld Metal Detector Transfer Desk 2D'),
    a('ESE000000000001', 'HANDHELD METAL DETECTOR', 'Handheld Metal Detector Transfer Desk 2D'),
  ];
  const r = matchKalibrasiToPreventive([entry(['HHMD'], 'Transfer Desk D', '1')], assets);
  assert.deepEqual(numbersOf(r), []);
  assert.deepEqual(r.unmatched, [{ label: 'HHMD Transfer Desk D 1', reason: REASON_AMBIGUOUS }]);
});

test('nomor yang tidak ada di PRIMA dilaporkan, tidak dipetakan ke nomor lain', () => {
  // Penempatan Body Scanner PSCP Umrah memakai titik 2,5,7; PRIMA memakai No.2, No.4, No.6.
  const r = matchKalibrasiToPreventive([entry(['Body Scanner'], 'PSCP Umrah', '5')], ASSETS);
  assert.deepEqual(numbersOf(r), []);
  assert.deepEqual(r.unmatched, [{ label: 'Body Scanner PSCP Umrah 5', reason: REASON_NO_ASSET }]);
});

test('tempat yang namanya berbeda di PRIMA tidak ditebak', () => {
  const r = matchKalibrasiToPreventive(
    [
      entry(['X-Ray'], 'HBSCP', '2.7'), // PRIMA: "HBSCP Umrah 2.7"
      entry(['X-Ray'], 'Redline Arrival F', '1'), // PRIMA: "Red Lane No.1 Arr F"
      entry(['X-Ray'], 'Arrival Hall F', '-'), // PRIMA: "X-Ray Kabin Arrival F"
      entry(['X-Ray'], 'X-Ray Conveyor Belt', '15'), // PRIMA: "Breakdown Umrah Belt 15"
    ],
    ASSETS,
  );
  assert.deepEqual(numbersOf(r), []);
  assert.deepEqual(
    r.unmatched.map((u) => u.label),
    ['X-Ray HBSCP 2.7', 'X-Ray Redline Arrival F 1', 'X-Ray Arrival Hall F', 'X-Ray X-Ray Conveyor Belt 15'],
  );
});

test('jenis yang tidak ada di Preventive dilaporkan', () => {
  const r = matchKalibrasiToPreventive([entry(['Extension Conveyor', 'X-Ray'], 'PSCP D', '1')], ASSETS);
  assert.deepEqual(numbersOf(r), ['ESE011000074748']);
  assert.deepEqual(r.unmatched, [{ label: 'Extension Conveyor PSCP D 1', reason: REASON_NOT_IN_PREVENTIVE }]);
});

test('Access Control: tiap lokasi terpilih -> semua pintu di lokasi itu', () => {
  const r = matchKalibrasiToPreventive(
    [entry(['Access Control'], '', '', { acLokasi: ['Aviobridge D', 'BL D', 'Arrival F', 'Breakdown E1', 'Lift Difable D', 'Lift D', 'Ruang Monitoring E1'] })],
    ASSETS,
  );
  assert.deepEqual(numbersOf(r), [
    'ESE121000074827',
    'ESE121000074828',
    'ESE121000074837',
    'ESE121000074882',
    'ESE121000074886',
    'ESE121000074891',
  ]);
  assert.deepEqual(
    r.unmatched.map((u) => u.label),
    ['Access Control Lift D', 'Access Control Ruang Monitoring E1'],
  );
});

test('aset yang sama dari beberapa entri hanya muncul sekali', () => {
  const r = matchKalibrasiToPreventive([entry(['X-Ray'], 'PSCP D', '1'), entry(['X-Ray'], 'PSCP D', '1')], ASSETS);
  assert.deepEqual(numbersOf(r), ['ESE011000074748']);
});

test('kalibrasiMonthlyKey: periode berganti tanggal 1 pukul 07.00 WIB', () => {
  assert.equal(kalibrasiMonthlyKey('2026-12-07', '10:00'), '2026-12-01');
  assert.equal(kalibrasiMonthlyKey('2026-12-01', '07:00'), '2026-12-01');
  assert.equal(kalibrasiMonthlyKey('2026-12-01', '06:59'), '2026-11-01');
  assert.equal(kalibrasiMonthlyKey('2026-12-31', '23:59'), '2026-12-01');
  assert.equal(kalibrasiMonthlyKey('', '10:00'), null);
  assert.equal(kalibrasiMonthlyKey('2026-12-07', ''), null);
});
