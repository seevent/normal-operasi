import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('Tab Peralatan: "Buka Data" meminta Data › Unit Peralatan dengan S/N unit yang dibuka', () => {
  const tab = read('components/features/TabPeralatan.tsx');
  assert.match(tab, /onOpenData=\{\(\) => \{[\s\S]*?openDataUnit\(selected\.sn \|\| ''\)/);
});

test('useAppStore: openDataUnit menyimpan kata cari dan pindah ke tab data', () => {
  const store = read('store/useAppStore.ts');
  assert.match(store, /dataUnitSearch: null,/);
  assert.match(store, /openDataUnit: \(search\) => set\(\{ dataUnitSearch: search, activeTab: 'data' \}\)/);
});

test('Data dan Manajemen Aset membuka sub-tab yang tepat bila ada permintaan', () => {
  assert.match(read('components/features/TabData.tsx'), /dataUnitSearch !== null \? 'manajemen_aset' : 'upload_jadwal'/);
  assert.match(read('components/features/AssetManager.tsx'), /dataUnitSearch !== null \? 'unit' : 'penempatan'/);
});

test('Unit Peralatan: kotak cari terisi dari permintaan, lalu permintaan dihapus', () => {
  const mgr = read('components/features/UnitPeralatanManager.tsx');
  assert.match(mgr, /useState<string>\(\(\) => useAppStore\.getState\(\)\.dataUnitSearch \?\? ''\)/);
  assert.match(mgr, /clearDataUnitSearch\(\)/);
  assert.match(mgr, /ref=\{searchInputRef\}/);
});
