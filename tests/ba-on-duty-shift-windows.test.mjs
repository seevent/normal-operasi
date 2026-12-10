import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolveOnDutyShiftWindows } from '../src/lib/services/operationalReportService.ts';

const windowsAt = (date, time) =>
  resolveOnDutyShiftWindows(date, time).windows.map((w) => `${w.targetShiftCode}@${w.targetDate}`);

test('BA Serah Terima: jendela tampil personel PS 08-22 dan M 20-10 hari berikutnya', () => {
  assert.deepEqual(windowsAt('2026-09-23', '00:00'), ['M@2026-09-22']);
  assert.deepEqual(windowsAt('2026-09-23', '07:59'), ['M@2026-09-22']);
  // irisan pagi: PS hari ini + M kemarin
  assert.deepEqual(windowsAt('2026-09-23', '08:00'), ['PS@2026-09-23', 'M@2026-09-22']);
  assert.deepEqual(windowsAt('2026-09-23', '09:59'), ['PS@2026-09-23', 'M@2026-09-22']);
  // PS saja
  assert.deepEqual(windowsAt('2026-09-23', '10:00'), ['PS@2026-09-23']);
  assert.deepEqual(windowsAt('2026-09-23', '19:59'), ['PS@2026-09-23']);
  // irisan malam: PS hari ini + M hari ini
  assert.deepEqual(windowsAt('2026-09-23', '20:00'), ['PS@2026-09-23', 'M@2026-09-23']);
  assert.deepEqual(windowsAt('2026-09-23', '21:59'), ['PS@2026-09-23', 'M@2026-09-23']);
  // M saja
  assert.deepEqual(windowsAt('2026-09-23', '22:00'), ['M@2026-09-23']);
  assert.deepEqual(windowsAt('2026-09-23', '23:59'), ['M@2026-09-23']);
});

test('BA Serah Terima: tanggal sebelumnya benar di pergantian bulan dan tahun', () => {
  assert.deepEqual(windowsAt('2026-03-01', '08:30'), ['PS@2026-03-01', 'M@2026-02-28']);
  assert.deepEqual(windowsAt('2027-01-01', '03:00'), ['M@2026-12-31']);
});

test('BA Serah Terima: label shift', () => {
  assert.equal(resolveOnDutyShiftWindows('2026-09-23', '12:00').shiftLabel, 'Shift Pagi/Siang');
  assert.equal(resolveOnDutyShiftWindows('2026-09-23', '23:00').shiftLabel, 'Shift Malam');
  assert.equal(resolveOnDutyShiftWindows('2026-09-23', '09:00').shiftLabel, 'Shift Pagi/Siang & Malam');
});

test('Tab BA Serah Terima: memakai grup kolase dan jendela personel baru', () => {
  const tab = readFileSync(new URL('../src/components/features/TabBASerahTerima.tsx', import.meta.url), 'utf8');
  assert.match(tab, /usePhotoGroups\(/);
  assert.match(tab, /Tambah Grup Kolase Baru/);
  assert.match(tab, /removePhotoGroup\(group\.id\)/);
  assert.match(tab, /fetchOnDutyPersonnelAt/);

  const doc = readFileSync(new URL('../src/components/features/ba-serah-terima/BADocumentPrint.tsx', import.meta.url), 'utf8');
  assert.match(doc, /photoGroups/);
});
