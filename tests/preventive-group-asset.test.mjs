import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { groupAssets, groupAssetsByGroupAsset, isGroupedAsset, isPlaceAssetType } from '../src/lib/utils/preventiveGrouping.ts';

const ACS = 'ACCESS CONTROL SYSTEM';
const P = 'Access Control System Pintu ';
const asset = (n, name, locationGroup, extra = {}) => ({
  equipmentNumber: `ESE12100007${n}`, name: name.startsWith('Access') ? name : P + name, assetType: ACS, locationGroup,
  locationOverride: null, periods: ['D', 'W', 'M'], active: true, ...extra,
});
const seq = (start, prefix, nums, zone) => nums.map((x, i) => asset(start + i, `${prefix} ${zone}${x}`, `Zona ${zone}`));
const r7 = [1, 2, 3, 4, 5, 6, 7];

// Group bawaan (data di preventive_groups) dan aturan pengisian awal keanggotaan yang sama dengan migrasi
// 20261207130000_preventive_groups.sql (pola nama). Dipakai hanya untuk menyiapkan data uji.
const GROUP_NAMES = [
  'ACCESS CONTROL SYSTEM TERMINAL D',
  'ACCESS CONTROL SYSTEM TERMINAL E',
  'ACCESS CONTROL SYSTEM TERMINAL F',
  'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT',
];
const groups = GROUP_NAMES.map((name, i) => ({ id: `00000000-0000-4000-8000-00000000000${i + 1}`, name, sortOrder: i + 1, qrPublicId: null, qrTarget: null }));
const seedGroupName = (name) => {
  const terminal = name.match(/\b(?:Avio|Rampout|BL|Arrival)\s+([DEF])\d+\s*$/i);
  if (terminal) return `ACCESS CONTROL SYSTEM TERMINAL ${terminal[1].toUpperCase()}`;
  if (/\b(?:Breakdown|Lift\s+(?:Difable|Barang)|HBSCP\s+Umrah|Ruang\s+Monitoring)\b/i.test(name)) return 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT';
  return null;
};
const withGroup = (a) => ({ ...a, groupId: groups.find((g) => g.name === seedGroupName(a.name))?.id ?? null });

// Seluruh aset Access Control di prima_assets (nomor equipment dan nama sungguhan), 70 baris.
const acsRaw = [
  ...seq(4827, 'Avio', r7, 'D'), ...seq(4834, 'Rampout', [2, 4, 6], 'D'), ...seq(4837, 'BL', r7, 'D'),
  ...seq(4844, 'Avio', r7, 'E'), ...seq(4851, 'Rampout', [2, 4, 6], 'E'), ...seq(4854, 'BL', r7, 'E'),
  ...seq(4861, 'Avio', r7, 'F'), ...seq(4868, 'Rampout', r7, 'F'), ...seq(4875, 'BL', r7, 'F'), ...seq(4882, 'Arrival', [1, 6, 7], 'F'),
  asset(4885, 'Breakdown D', 'Zona D'), asset(4886, 'Breakdown E1', 'Zona E'), asset(4887, 'Breakdown E2', 'Zona E'), asset(4888, 'Breakdown F', 'Zona F'),
  asset(4889, 'Breakdown Umrah', 'Umrah'), asset(4890, 'HBSCP Umrah', 'Umrah'),
  asset(4891, 'Lift Difable D', 'Zona D'), asset(4892, 'Lift Difable E', 'Zona E', { locationOverride: 'Gudang', active: false }), asset(4893, 'Lift Difable F', 'Zona F'),
  asset(4894, 'Lift Barang D', 'Zona D'), asset(4895, 'Lift Barang F', 'Zona F'),
  asset(4896, 'Access Control System Ruang Monitoring', 'Lokasi belum terpetakan'),
];
const acs = acsRaw.map(withGroup);
const idle = () => 'idle';
const all = { query: '', filter: 'all' };

test('data uji sama dengan 70 aset Access Control di database', () => {
  assert.equal(acs.length, 70);
  assert.equal(new Set(acs.map((a) => a.equipmentNumber)).size, 70);
});

test('pola pengisian awal: nama aset -> group (semua 70 aset ACS punya group, aset baru tidak)', () => {
  assert.equal(seedGroupName(P + 'Avio D1'), GROUP_NAMES[0]);
  assert.equal(seedGroupName(P + 'BL E7'), GROUP_NAMES[1]);
  assert.equal(seedGroupName(P + 'Arrival F6'), GROUP_NAMES[2]);
  assert.equal(seedGroupName(P + 'Breakdown E1'), GROUP_NAMES[3]);
  assert.equal(seedGroupName(P + 'Lift Barang F'), GROUP_NAMES[3]);
  assert.equal(seedGroupName('Access Control System Ruang Monitoring'), GROUP_NAMES[3]);
  assert.equal(seedGroupName(P + 'Pintu Baru Z9'), null);
  assert.ok(acs.every((a) => a.groupId));
});

test('jumlah per group sama dengan "Total Asset" di OPTIMA: D 17, E 17, F 24, Breakdown & Lift 11', () => {
  const cards = groupAssetsByGroupAsset(acs, 'DAILY', idle, all, groups);
  assert.deepEqual(cards.map((c) => c.name), GROUP_NAMES);
  assert.deepEqual(cards.map((c) => c.total), [17, 17, 24, 11]);
  assert.deepEqual(cards.map((c) => c.assets.length), [17, 17, 24, 11]);
});

test('semua aset aktif non-gudang masuk tepat satu group; tidak ada yang tersisa untuk kartu lama', () => {
  const cards = groupAssetsByGroupAsset(acs, 'DAILY', idle, all, groups);
  assert.equal(cards.reduce((n, c) => n + c.total, 0), 69, 'Lift Difable E ada di gudang');
  const rest = groupAssets(acs.filter((a) => !isPlaceAssetType(a.assetType) && !isGroupedAsset(a, groups)), 'DAILY', idle, all);
  assert.deepEqual(rest, []);
});

test('urutan di dalam group mengikuti nomor equipment (sama dengan daftar di OPTIMA)', () => {
  const [d, , f, bl] = groupAssetsByGroupAsset(acs, 'DAILY', idle, all, groups);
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
  const cards = groupAssetsByGroupAsset(acs, 'DAILY', st, { query: 'avio d', filter: 'all' }, groups);
  assert.deepEqual(cards.map((c) => c.name), ['ACCESS CONTROL SYSTEM TERMINAL D']);
  assert.equal(cards[0].assets.length, 7);
  assert.equal(cards[0].total, 17);
  assert.equal(cards[0].saved, 1);
  const saved = groupAssetsByGroupAsset(acs, 'DAILY', st, { query: '', filter: 'tersimpan' }, groups);
  assert.deepEqual(saved.map((c) => c.assets.length), [1]);
});

test('aset baru yang tidak cocok group mana pun tetap tampil lewat kartu lama', () => {
  const extra = [...acs, withGroup(asset(9999, 'Pintu Baru Z9', 'Zona Z'))];
  const rest = groupAssets(extra.filter((a) => !isPlaceAssetType(a.assetType) && !isGroupedAsset(a, groups)), 'DAILY', idle, all);
  assert.equal(rest[0].locations[0].assets[0].equipmentNumber, 'ESE121000079999');
});

test('group buatan sendiri: urutan sort_order, group kosong/tanpa aset lolos filter disembunyikan, group tak dikenal tidak menghilangkan aset', () => {
  const extraGroup = { id: '00000000-0000-4000-8000-0000000000aa', name: 'GROUP BARU', sortOrder: 0, qrPublicId: null, qrTarget: null };
  const moved = acs.map((a) => (a.name.endsWith('Avio D1') ? { ...a, groupId: extraGroup.id } : a));
  const cards = groupAssetsByGroupAsset(moved, 'DAILY', idle, all, [...groups, extraGroup, { ...extraGroup, id: '00000000-0000-4000-8000-0000000000bb', name: 'KOSONG', sortOrder: 9 }]);
  assert.deepEqual(cards.map((c) => c.name), ['GROUP BARU', ...GROUP_NAMES]);
  assert.deepEqual(cards[0].assets.map((a) => a.name.replace(P, '')), ['Avio D1']);
  assert.equal(cards[1].total, 16);
  // Aset yang groupId-nya tidak ada di daftar group (mis. group gagal dimuat) tetap tampil lewat kartu per jenis.
  const orphan = groupAssets(moved.filter((a) => !isPlaceAssetType(a.assetType) && !isGroupedAsset(a, [])), 'DAILY', idle, all);
  assert.equal(orphan.reduce((n, t) => n + t.total, 0), 69);
});

test('TabPreventive memakai pengelompokan group asset', () => {
  const tab = readFileSync(new URL('../src/components/features/TabPreventive.tsx', import.meta.url), 'utf8');
  assert.match(tab, /groupAssetsByGroupAsset\(/);
});
