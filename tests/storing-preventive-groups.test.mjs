import assert from 'node:assert/strict';
import test from 'node:test';
import { expandStoringNomor, planStoringGroups, storingDailyKey, storingToEntries } from '../src/lib/utils/storingPreventiveGroups.ts';
import { PLACE_ASSETS } from './fixtures/preventive-assets-2026-12-07.mjs';

// Group asset: 4 group Access Control (sudah ada, ber-QR) + 10 group OPTIMA peralatan pemeriksaan.
const G = (id, name, sortOrder, qr = true) => ({ id, name, sortOrder, qrPublicId: qr ? `PRIMA/QR CODE/GROUP ASSET/${id}` : null, qrTarget: null });
const PLACE_GROUP_NAMES = ['PSCP D', 'PSCP E', 'PSCP F', 'PSCP UMRAH', 'SSCP E', 'SSCP F', 'TRANSFER DESK', 'HBSCP 1.1 - 2.3', 'HBSCP 2.4 - 2.8', 'T2 CUSTOM'];
const groupsWithQr = (noQr = []) => [
  G('acs-d', 'ACCESS CONTROL SYSTEM TERMINAL D', 1),
  G('acs-bl', 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT', 4),
  ...PLACE_GROUP_NAMES.map((name, i) => G(name, name, 10 + i, !noQr.includes(name))),
];

const asset = (equipmentNumber, assetType, name, groupId) => ({ equipmentNumber, assetType, name, groupId });
const AC = [
  ...[1, 2, 3, 4, 5, 6, 7].map((i) => asset(`ESE1210000748${26 + i}`, 'ACCESS CONTROL SYSTEM', `Access Control System Pintu Avio D${i}`, 'acs-d')),
  ...[1, 2, 3, 4, 5, 6, 7].map((i) => asset(`ESE1210000748${36 + i}`, 'ACCESS CONTROL SYSTEM', `Access Control System Pintu BL D${i}`, 'acs-d')),
  asset('ESE121000074885', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Breakdown D', 'acs-bl'),
  asset('ESE121000074889', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Breakdown Umrah', 'acs-bl'),
  asset('ESE121000074894', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Lift Barang D', 'acs-bl'),
];
const ASSETS = [...AC, ...PLACE_ASSETS.map(([en, type, name, group]) => asset(en, type, name, group))];
const form = (peralatan, acLokasi, acNomor = {}) => ({ peralatan, acLokasi, acNomor });
const names = (plan) => plan.targets.map((t) => t.group.name);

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

test('Access Control @ Aviobridge D, BL D, Breakdown D, Lift D -> TERMINAL D, BREAKDOWN & LIFT', () => {
  const plan = planStoringGroups(form(['Access Control'], ['Aviobridge D', 'BL D', 'Breakdown D', 'Lift D'], { 'Aviobridge D': '1-7', 'BL D': '1-7' }), ASSETS, groupsWithQr());
  assert.deepEqual(names(plan), ['ACCESS CONTROL SYSTEM TERMINAL D', 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT']);
  assert.equal(plan.targets[0].members, 14);
  assert.deepEqual(plan.unmatched, []);
});

test('Access Control @ HBSCP Umrah + Breakdown Umrah -> BREAKDOWN & LIFT sekali; HBSCP Umrah tidak punya aset AC', () => {
  const plan = planStoringGroups(form(['Access Control'], ['HBSCP Umrah', 'Breakdown Umrah']), ASSETS, groupsWithQr());
  assert.deepEqual(names(plan), ['ACCESS CONTROL SYSTEM BREAKDOWN & LIFT']);
  assert.deepEqual(plan.unmatched.map((u) => u.label), ['Access Control HBSCP Umrah']);
});

test('X-Ray, WTMD, HHMD, Body Scanner @ PSCP E -> PSCP E (16 anggota, termasuk ETD yang tidak dicentang)', () => {
  const plan = planStoringGroups(form(['X-Ray', 'WTMD', 'HHMD', 'Body Scanner'], ['PSCP E']), ASSETS, groupsWithQr());
  assert.deepEqual(names(plan), ['PSCP E']);
  assert.equal(plan.targets[0].matched.length, 15);
  assert.equal(plan.targets[0].members, 16);
});

test('X-Ray @ HBSCP: nomor menentukan group (1.1-1.6 / 2.1-2.6 / 2.7-2.8)', () => {
  const xr = (nomor) => names(planStoringGroups(form(['X-Ray'], ['HBSCP'], { HBSCP: nomor }), ASSETS, groupsWithQr()));
  assert.deepEqual(xr('1.1-1.6'), ['HBSCP 1.1 - 2.3']);
  assert.deepEqual(xr('2.1-2.6'), ['HBSCP 1.1 - 2.3', 'HBSCP 2.4 - 2.8']);
  assert.deepEqual(xr('2.7-2.8'), ['HBSCP 2.4 - 2.8']);
});

test('X-Ray @ X-Ray Conveyor Belt: 15-16 -> T2 CUSTOM; 11-14 tidak punya aset Preventive', () => {
  assert.deepEqual(names(planStoringGroups(form(['X-Ray'], ['X-Ray Conveyor Belt'], { 'X-Ray Conveyor Belt': '15-16' }), ASSETS, groupsWithQr())), ['T2 CUSTOM']);
  const belt = planStoringGroups(form(['X-Ray'], ['X-Ray Conveyor Belt'], { 'X-Ray Conveyor Belt': '11-14' }), ASSETS, groupsWithQr());
  assert.deepEqual(names(belt), []);
  assert.equal(belt.unmatched.length, 4);
});

test('X-Ray @ Redline Arrival F, Redline Arrival Umrah, Arrival Hall F -> T2 CUSTOM sekali', () => {
  const plan = planStoringGroups(form(['X-Ray'], ['Redline Arrival F', 'Redline Arrival Umrah', 'Arrival Hall F']), ASSETS, groupsWithQr());
  assert.deepEqual(names(plan), ['T2 CUSTOM']);
  assert.equal(plan.targets[0].matched.length, 3);
});

test('HHMD, WTMD @ Transfer Desk D -> TRANSFER DESK', () => {
  assert.deepEqual(names(planStoringGroups(form(['HHMD', 'WTMD'], ['Transfer Desk D']), ASSETS, groupsWithQr())), ['TRANSFER DESK']);
});

test('group tanpa QR masuk noQr, bukan target', () => {
  const plan = planStoringGroups(form(['X-Ray', 'WTMD'], ['PSCP D', 'PSCP E']), ASSETS, groupsWithQr(['PSCP E']));
  assert.deepEqual(names(plan), ['PSCP D']);
  assert.deepEqual(plan.noQr.map((t) => t.group.name), ['PSCP E']);
});

test('aset tanpa group dilaporkan sebagai ungrouped', () => {
  const loose = ASSETS.map((a) => (a.groupId === 'SSCP F' ? { ...a, groupId: null } : a));
  const plan = planStoringGroups(form(['X-Ray'], ['SSCP F']), loose, groupsWithQr());
  assert.deepEqual(names(plan), []);
  assert.deepEqual(plan.ungrouped.map((a) => a.name), ['X-Ray Kabin SSCP F']);
});

test('peralatan tanpa aset Preventive (ATRS, Mirroring X-Ray) tidak menghasilkan group', () => {
  assert.deepEqual(names(planStoringGroups(form(['ATRS'], ['HBSCP']), ASSETS, groupsWithQr())), []);
  assert.deepEqual(names(planStoringGroups(form(['Mirroring X-Ray'], ['PSCP D']), ASSETS, groupsWithQr())), []);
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
