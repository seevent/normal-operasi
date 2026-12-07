import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  GROUP_ASSET_ORDER,
  groupAssetName,
  groupAssets,
  groupAssetsByGroupAsset,
  isPlaceAssetType,
} from '../src/lib/utils/preventiveGrouping.ts';

const ACS = 'ACCESS CONTROL SYSTEM';
const P = 'Access Control System Pintu ';
const asset = (n, name, locationGroup, extra = {}) => ({
  equipmentNumber: `ESE12100007${n}`, name: name.startsWith('Access') ? name : P + name, assetType: ACS, locationGroup,
  locationOverride: null, periods: ['D', 'W', 'M'], active: true, ...extra,
});
const seq = (start, prefix, nums, zone) => nums.map((x, i) => asset(start + i, `${prefix} ${zone}${x}`, `Zona ${zone}`));
const r7 = [1, 2, 3, 4, 5, 6, 7];

// Seluruh aset Access Control di prima_assets (nomor equipment dan nama sungguhan), 70 baris.
const acs = [
  ...seq(4827, 'Avio', r7, 'D'), ...seq(4834, 'Rampout', [2, 4, 6], 'D'), ...seq(4837, 'BL', r7, 'D'),
  ...seq(4844, 'Avio', r7, 'E'), ...seq(4851, 'Rampout', [2, 4, 6], 'E'), ...seq(4854, 'BL', r7, 'E'),
  ...seq(4861, 'Avio', r7, 'F'), ...seq(4868, 'Rampout', r7, 'F'), ...seq(4875, 'BL', r7, 'F'), ...seq(4882, 'Arrival', [1, 6, 7], 'F'),
  asset(4885, 'Breakdown D', 'Zona D'), asset(4886, 'Breakdown E1', 'Zona E'), asset(4887, 'Breakdown E2', 'Zona E'), asset(4888, 'Breakdown F', 'Zona F'),
  asset(4889, 'Breakdown Umrah', 'Umrah'), asset(4890, 'HBSCP Umrah', 'Umrah'),
  asset(4891, 'Lift Difable D', 'Zona D'), asset(4892, 'Lift Difable E', 'Zona E', { locationOverride: 'Gudang', active: false }), asset(4893, 'Lift Difable F', 'Zona F'),
  asset(4894, 'Lift Barang D', 'Zona D'), asset(4895, 'Lift Barang F', 'Zona F'),
  asset(4896, 'Access Control System Ruang Monitoring', 'Lokasi belum terpetakan'),
];
const idle = () => 'idle';
const all = { query: '', filter: 'all' };

test('data uji sama dengan 70 aset Access Control di database', () => {
  assert.equal(acs.length, 70);
  assert.equal(new Set(acs.map((a) => a.equipmentNumber)).size, 70);
});

test('groupAssetName: nama aset -> group asset OPTIMA', () => {
  assert.equal(groupAssetName({ assetType: ACS, name: P + 'Avio D1' }), 'ACCESS CONTROL SYSTEM TERMINAL D');
  assert.equal(groupAssetName({ assetType: ACS, name: P + 'BL E7' }), 'ACCESS CONTROL SYSTEM TERMINAL E');
  assert.equal(groupAssetName({ assetType: ACS, name: P + 'Arrival F6' }), 'ACCESS CONTROL SYSTEM TERMINAL F');
  assert.equal(groupAssetName({ assetType: ACS, name: P + 'Breakdown D' }), 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT');
  assert.equal(groupAssetName({ assetType: ACS, name: P + 'Breakdown E1' }), 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT');
  assert.equal(groupAssetName({ assetType: ACS, name: P + 'Lift Barang F' }), 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT');
  assert.equal(groupAssetName({ assetType: ACS, name: 'Access Control System Ruang Monitoring' }), 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT');
  assert.equal(groupAssetName({ assetType: ACS, name: P + 'Pintu Baru Z9' }), null);
  assert.equal(groupAssetName({ assetType: 'X-RAY KABIN', name: 'X-Ray Kabin PSCP D No.1' }), null);
});

test('jumlah per group sama dengan "Total Asset" di OPTIMA: D 17, E 17, F 24, Breakdown & Lift 11', () => {
  const cards = groupAssetsByGroupAsset(acs, 'DAILY', idle, all);
  assert.deepEqual(cards.map((c) => c.name), [...GROUP_ASSET_ORDER]);
  assert.deepEqual(cards.map((c) => c.total), [17, 17, 24, 11]);
  assert.deepEqual(cards.map((c) => c.assets.length), [17, 17, 24, 11]);
});

test('semua aset aktif non-gudang masuk tepat satu group; tidak ada yang tersisa untuk kartu lama', () => {
  const cards = groupAssetsByGroupAsset(acs, 'DAILY', idle, all);
  assert.equal(cards.reduce((n, c) => n + c.total, 0), 69, 'Lift Difable E ada di gudang');
  const rest = groupAssets(acs.filter((a) => !isPlaceAssetType(a.assetType) && groupAssetName(a) === null), 'DAILY', idle, all);
  assert.deepEqual(rest, []);
});

test('urutan di dalam group mengikuti nomor equipment (sama dengan daftar di OPTIMA)', () => {
  const [d, , f, bl] = groupAssetsByGroupAsset(acs, 'DAILY', idle, all);
  assert.deepEqual(d.assets.map((a) => a.name.replace(P, '')), [
    'Avio D1', 'Avio D2', 'Avio D3', 'Avio D4', 'Avio D5', 'Avio D6', 'Avio D7', 'Rampout D2', 'Rampout D4', 'Rampout D6',
    'BL D1', 'BL D2', 'BL D3', 'BL D4', 'BL D5', 'BL D6', 'BL D7',
  ]);
  assert.deepEqual(f.assets.slice(-4).map((a) => a.name.replace(P, '')), ['BL F7', 'Arrival F1', 'Arrival F6', 'Arrival F7']);
  assert.deepEqual(bl.assets.map((a) => a.name.replace(P, '')), [
    'Breakdown D', 'Breakdown E1', 'Breakdown E2', 'Breakdown F', 'Breakdown Umrah', 'HBSCP Umrah',
    'Lift Difable D', 'Lift Difable F', 'Lift Barang D', 'Lift Barang F', 'Access Control System Ruang Monitoring',
  ]);
});

test('progres, pencarian, dan filter; total group tidak ikut tersaring', () => {
  const st = (a) => (a.name.endsWith('Avio D1') ? 'saved' : 'idle');
  const cards = groupAssetsByGroupAsset(acs, 'DAILY', st, { query: 'avio d', filter: 'all' });
  assert.deepEqual(cards.map((c) => c.name), ['ACCESS CONTROL SYSTEM TERMINAL D']);
  assert.equal(cards[0].assets.length, 7);
  assert.equal(cards[0].total, 17);
  assert.equal(cards[0].saved, 1);
  const saved = groupAssetsByGroupAsset(acs, 'DAILY', st, { query: '', filter: 'tersimpan' });
  assert.deepEqual(saved.map((c) => c.assets.length), [1]);
});

test('aset baru yang tidak cocok group mana pun tetap tampil lewat kartu lama', () => {
  const extra = [...acs, asset(9999, 'Pintu Baru Z9', 'Zona Z')];
  const rest = groupAssets(extra.filter((a) => !isPlaceAssetType(a.assetType) && groupAssetName(a) === null), 'DAILY', idle, all);
  assert.equal(rest[0].locations[0].assets[0].equipmentNumber, 'ESE121000079999');
});

test('TabPreventive memakai pengelompokan group asset', () => {
  const tab = readFileSync(new URL('../src/components/features/TabPreventive.tsx', import.meta.url), 'utf8');
  assert.match(tab, /groupAssetsByGroupAsset\(/);
});
