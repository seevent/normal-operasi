import assert from 'node:assert/strict';
import test from 'node:test';
import { breakdownLiftLocations, expandStoringNomor, planStoringAssets, storingDailyKey, storingToEntries } from '../src/lib/utils/storingPreventiveAssets.ts';
import { PLACE_ASSETS } from './fixtures/preventive-assets-2026-12-07.mjs';

const PLACE_GROUP_NAMES = ['PSCP D', 'PSCP E', 'PSCP F', 'PSCP UMRAH', 'SSCP E', 'SSCP F', 'TRANSFER DESK', 'HBSCP 1.1 - 2.3', 'HBSCP 2.4 - 2.8', 'T2 CUSTOM'];
const asset = (equipmentNumber, assetType, name, groupId, extra = {}) => ({
  equipmentNumber, assetType, name, groupId, periods: ['D', 'W', 'M'], active: true, locationGroup: 'Terminal 2', locationOverride: null, ...extra,
});
// 69 pintu Access Control aktif (nama prima_assets, 27 Des 2026); nomor equipment di sini rekaan.
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const BL_DOORS = ['Pintu Breakdown D', 'Pintu Breakdown E1', 'Pintu Breakdown E2', 'Pintu Breakdown F', 'Pintu Breakdown Umrah', 'Pintu HBSCP Umrah',
  'Pintu Lift Barang D', 'Pintu Lift Barang F', 'Pintu Lift Difable D', 'Pintu Lift Difable F', 'Ruang Monitoring'];
const AC_DOORS = [
  ...['Avio', 'BL'].flatMap((p) => ['D', 'E', 'F'].flatMap((t) => range(7).map((i) => [`Pintu ${p} ${t}${i}`, `acs-${t}`]))),
  ...['D', 'E'].flatMap((t) => [2, 4, 6].map((i) => [`Pintu Rampout ${t}${i}`, `acs-${t}`])),
  ...range(7).map((i) => [`Pintu Rampout F${i}`, 'acs-F']),
  ...[1, 6, 7].map((i) => [`Pintu Arrival F${i}`, 'acs-F']),
  ...BL_DOORS.map((n) => [n, 'acs-bl']),
];
const acAsset = (name, groupId, i, extra) => asset(`ESE1210000${String(90000 + i)}`, 'ACCESS CONTROL SYSTEM', `Access Control System ${name}`, groupId, extra);
const AC = AC_DOORS.map(([n, g], i) => acAsset(n, g, i));
const ASSETS = [...AC, ...PLACE_ASSETS.map(([en, type, name, group]) => asset(en, type, name, group))];
const GROUPS = [
  { id: 'acs-D', name: 'ACCESS CONTROL SYSTEM TERMINAL D', sortOrder: 1, qrPublicId: 'x', qrTarget: null },
  { id: 'acs-bl', name: 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT', sortOrder: 4, qrPublicId: 'x', qrTarget: null },
];
const AC_LOCATIONS = ['Arrival F', 'Aviobridge D', 'BL D', 'Breakdown D', 'Breakdown E1', 'Breakdown E2', 'Breakdown F', 'Breakdown Umrah', 'Gate 4 Exit Trolley',
  'HBSCP Umrah', 'Lift D', 'Lift Difable D', 'Lift Difable E', 'Lift Difable F', 'Lift F', 'Mainframe E', 'Rampout D', 'Ruang Monitoring E1', 'Server Access'];
const BL_LOCATIONS = ['Breakdown D', 'Breakdown E1', 'Breakdown E2', 'Breakdown F', 'Breakdown Umrah', 'HBSCP Umrah', 'Lift D', 'Lift Difable D', 'Lift Difable F', 'Lift F', 'Ruang Monitoring E1'];
const liftE = (extra) => acAsset('Pintu Lift Difable E', 'acs-bl', 500, extra);

const form = (peralatan, acLokasi, acNomor = {}) => ({ peralatan, acLokasi, acNomor });
const plan = (eq, lokasi, nomor = {}, assets = ASSETS) => planStoringAssets(form([eq], [].concat(lokasi), nomor), assets);
const count = (...args) => plan(...args).assets.length;
const short = (p) => p.assets.map((a) => a.name.replace(/^Access Control System (Pintu )?/, ''));

test('fixture: 101 aset non-Access Control, semuanya punya group', () => {
  assert.equal(PLACE_ASSETS.length, 101);
  assert.ok(PLACE_ASSETS.every((r) => PLACE_GROUP_NAMES.includes(r[3])));
});

test('expandStoringNomor: rentang, daftar, satu nomor, kosong', () => {
  assert.deepEqual(expandStoringNomor('1.1-1.6'), ['1.1', '1.2', '1.3', '1.4', '1.5', '1.6']);
  assert.deepEqual(expandStoringNomor('2.7-2.8'), ['2.7', '2.8']);
  assert.deepEqual(expandStoringNomor('2,4,6'), ['2', '4', '6']);
  assert.deepEqual(expandStoringNomor('1-7'), ['1', '2', '3', '4', '5', '6', '7']);
  assert.deepEqual(expandStoringNomor('11-14'), ['11', '12', '13', '14']);
  assert.deepEqual(expandStoringNomor('1,6,7'), ['1', '6', '7']);
  assert.deepEqual(expandStoringNomor('3'), ['3']);
  assert.deepEqual(expandStoringNomor(''), []);
  assert.deepEqual(expandStoringNomor(undefined), []);
});

test('storingToEntries: Access Control satu entri; peralatan lain per lokasi dan titik', () => {
  assert.deepEqual(storingToEntries(form(['Access Control'], ['Aviobridge D'], { 'Aviobridge D': '1-7' })), [{ peralatan: ['Access Control'], acLokasi: ['Aviobridge D'] }]);
  assert.deepEqual(storingToEntries(form(['X-Ray'], ['HBSCP', 'PSCP D'], { HBSCP: '2.7-2.8' })), [
    { peralatan: ['X-Ray'], lokasi1: 'HBSCP', lokasi2: '2.7' },
    { peralatan: ['X-Ray'], lokasi1: 'HBSCP', lokasi2: '2.8' },
    { peralatan: ['X-Ray'], lokasi1: 'PSCP D', lokasi2: '' },
  ]);
  assert.deepEqual(storingToEntries(form([], ['PSCP D'])), []);
});

test('69 pintu Access Control aktif', () => assert.equal(AC.length, 69));

test('peralatan pemeriksaan: semua aset sejenis di lokasi itu, jenis lain tidak ikut', () => {
  const types = ['X-Ray', 'WTMD', 'HHMD', 'Body Scanner', 'ETD'];
  const row = (loc) => types.map((t) => count(t, loc));
  assert.deepEqual(row('PSCP D'), [5, 3, 5, 2, 1]);
  assert.deepEqual(row('PSCP E'), [5, 4, 5, 1, 1]);
  assert.deepEqual(row('PSCP F'), [4, 4, 4, 2, 0]);
  assert.deepEqual(row('PSCP Umrah'), [7, 6, 6, 3, 1]);
  assert.deepEqual(row('SSCP E'), [1, 1, 2, 0, 0]);
  assert.ok(plan('X-Ray', 'PSCP D').assets.every((a) => a.assetType === 'X-RAY KABIN' && a.name.includes('PSCP D')));
});

test('hasil berurutan menurut nama (No.1, No.2, ...)', () => {
  assert.deepEqual(plan('X-Ray', 'PSCP D').assets.map((a) => a.name.slice(-1)), ['1', '2', '3', '4', '5']);
});

test('HBSCP dan X-Ray Conveyor Belt mengikuti nomor', () => {
  assert.equal(count('X-Ray', 'HBSCP', { HBSCP: '1.1-1.6' }), 6);
  assert.equal(count('X-Ray', 'HBSCP', { HBSCP: '2.7-2.8' }), 2);
  assert.equal(count('X-Ray', 'X-Ray Conveyor Belt', { 'X-Ray Conveyor Belt': '15-16' }), 2);
  assert.equal(count('X-Ray', 'X-Ray Conveyor Belt', { 'X-Ray Conveyor Belt': '11-14' }), 0);
});

test('Access Control: nomor pintu diabaikan, semua pintu di lokasi itu', () => {
  assert.deepEqual(short(plan('Access Control', 'Rampout D', { 'Rampout D': '2' })), ['Rampout D2', 'Rampout D4', 'Rampout D6']);
  assert.equal(count('Access Control', 'Rampout F', { 'Rampout F': '3' }), 7);
  assert.equal(count('Access Control', 'Arrival F', { 'Arrival F': '6' }), 3);
  assert.equal(count('Access Control', ['Aviobridge F', 'BL F'], { 'Aviobridge F': '3', 'BL F': '1-7' }), 14);
});

test('Access Control Breakdown & Lift: hanya tempat yang dicentang; semuanya = 11', () => {
  assert.deepEqual(short(plan('Access Control', 'Ruang Monitoring E1')), ['Ruang Monitoring']);
  assert.deepEqual(short(plan('Access Control', ['Lift D', 'Lift Difable D'])), ['Lift Barang D', 'Lift Difable D']);
  assert.equal(count('Access Control', BL_LOCATIONS), 11);
});

test('peralatan tanpa aset Preventive dan aset tanpa group', () => {
  assert.equal(count('ATRS', 'PSCP F'), 0);
  assert.equal(count('Mirroring X-Ray', 'Ruang Monitoring Custom'), 0);
  const loose = ASSETS.map((a) => ({ ...a, groupId: null }));
  assert.equal(count('X-Ray', 'SSCP F', {}, loose), 1);
});

test('Lift Difable E ikut hanya bila aktif DAN tidak di gudang', () => {
  const all = [...BL_LOCATIONS, 'Lift Difable E'];
  const run = (extra) => plan('Access Control', all, {}, [...ASSETS, liftE(extra)]);
  for (const extra of [{ active: false, locationOverride: 'Gudang' }, { locationOverride: 'Gudang' }]) {
    assert.equal(run(extra).assets.length, 11);
    assert.deepEqual(run(extra).warehouse.map((a) => a.name), ['Access Control System Pintu Lift Difable E']);
  }
  assert.equal(run({ active: false }).assets.length, 11);
  assert.equal(run({}).assets.length, 12);
  assert.deepEqual(run({}).warehouse, []);
});

test('aset gudang tidak disebut bila tempatnya tetap punya aset sejenis (WTMD PSCP 2D No.5)', () => {
  const wtmd5 = asset('ESE061000074775', 'WALK THROUGH METAL DETECTOR', 'Walk Through Metal Detector PSCP 2D No.5', null, { active: false, locationOverride: 'Gudang' });
  const p = plan('WTMD', 'PSCP D', {}, [...ASSETS, wtmd5]);
  assert.equal(p.assets.length, 3);
  assert.deepEqual(p.warehouse, []);
});

test('Pilih semua Breakdown & Lift: dari keanggotaan group, Lift Difable E ikut begitu aktif', () => {
  assert.deepEqual(breakdownLiftLocations(AC_LOCATIONS, [...ASSETS, liftE({ active: false, locationOverride: 'Gudang' })], GROUPS), BL_LOCATIONS);
  assert.equal(breakdownLiftLocations(AC_LOCATIONS, [...ASSETS, liftE({})], GROUPS).length, 12);
  assert.deepEqual(breakdownLiftLocations(AC_LOCATIONS, ASSETS, []), []);
});

// Jam WIB -> epoch ms
const wib = (date, time) => Date.parse(`${date}T${time}:00+07:00`);

test('storingDailyKey: periode Daily berganti 07.00 WIB; tanggal form = tanggal dinas', () => {
  assert.equal(storingDailyKey('2026-12-06', '23:30', wib('2026-12-07', '00:10')), '2026-12-06');
  // Dinas malam 6 Des, selesai 06.30 tanggal 7: masih Daily 6 Des.
  assert.equal(storingDailyKey('2026-12-06', '06:30', wib('2026-12-07', '06:45')), '2026-12-06');
  // Tanggal kalender diketik manual: hasil sama.
  assert.equal(storingDailyKey('2026-12-07', '06:30', wib('2026-12-07', '06:45')), '2026-12-06');
  assert.equal(storingDailyKey('2026-12-07', '07:00', wib('2026-12-07', '07:30')), '2026-12-07');
  // Dinas malam 6 Des, selesai 07.30 tanggal 7: Daily 7 Des.
  assert.equal(storingDailyKey('2026-12-06', '07:30', wib('2026-12-07', '07:40')), '2026-12-07');
});

test('storingDailyKey: input tidak valid atau seluruhnya di masa depan -> null', () => {
  assert.equal(storingDailyKey('', '10:00', wib('2026-12-07', '10:00')), null);
  assert.equal(storingDailyKey('2026-12-07', '', wib('2026-12-07', '10:00')), null);
  assert.equal(storingDailyKey('2026-12-08', '10:00', wib('2026-12-07', '10:00')), null);
});
