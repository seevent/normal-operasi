import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeKodeSumber, findKodeSumberOwner, unitLabel, isUniqueViolation, kodeSumberDobelMessage } from '../src/lib/utils/kodeSumber.ts';

test('normalizeKodeSumber: kosong jadi null, spasi tepi dibuang', () => {
  assert.equal(normalizeKodeSumber('  '), null);
  assert.equal(normalizeKodeSumber(undefined), null);
  assert.equal(normalizeKodeSumber(' KS-1 '), 'KS-1');
});

test('findKodeSumberOwner: tanpa beda huruf besar/kecil, unit sendiri dikecualikan', () => {
  const units = [{ id: 'a', kode_sumber: 'KS-01' }, { id: 'b', kode_sumber: null }];
  assert.equal(findKodeSumberOwner(units, ' ks-01 ', 'b')?.id, 'a');
  assert.equal(findKodeSumberOwner(units, 'KS-01', 'a'), null);
  assert.equal(findKodeSumberOwner(units, '', 'b'), null);
});

test('unitLabel: unit Bea Cukai tanpa S/N disebut lokasi + titik', () => {
  const penempatan = [{ id_unit: 'bc', lokasi: { nama: 'X-Ray Conveyor Belt' }, titik_lokasi: { nomor: '11' }, tipe_peralatan: { nama: 'X-Ray Smith Heimann HS 100100T-2is' } }];
  assert.equal(unitLabel({ id: 'bc', serial_number: null }, penempatan), 'X-Ray Conveyor Belt 11 · X-Ray Smith Heimann HS 100100T-2is');
  assert.equal(unitLabel({ id: 'x', serial_number: '123', tipe_peralatan: { nama: 'T' } }, penempatan), 'unit belum terpasang · T · S/N 123');
});

test('isUniqueViolation & pesan', () => {
  assert.equal(isUniqueViolation({ code: '23505' }), true);
  assert.equal(isUniqueViolation(new Error('x')), false);
  assert.match(kodeSumberDobelMessage('KS-1', 'PSCP E 2'), /sudah dipakai unit PSCP E 2/);
});

test('Kode Sumber bisa diedit di Unit Peralatan dan di modal Edit Unit Penempatan Mesin, hanya untuk X-Ray', () => {
  for (const [file, flag] of [['UnitPeralatanManager.tsx', 'isFormXRay'], ['AssetManager.tsx', 'editUnitIsXRay']]) {
    const src = readFileSync(new URL(`../src/components/features/${file}`, import.meta.url), 'utf8');
    assert.match(src, new RegExp(`${flag} \\? normalizeKodeSumber\\(`), file);
    assert.match(src, /findKodeSumberOwner\(/, file);
    assert.match(src, new RegExp(`if \\(${flag}\\) payload\\.kode_sumber = kodeSumber;`), file);
    assert.match(src, /isUniqueViolation\(err\) && kodeSumber/, file);
  }
  const asset = readFileSync(new URL('../src/components/features/AssetManager.tsx', import.meta.url), 'utf8');
  assert.match(asset, /from\('unit_peralatan'\)\.select\('[^']*kode_sumber[^']*'\)/);
});
