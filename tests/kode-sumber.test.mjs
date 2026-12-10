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
