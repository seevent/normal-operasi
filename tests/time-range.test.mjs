import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { isStartAfterEnd, buildTimeRangeMessage, isFutureTime, futureTimeMessage, futureRangeMessage } from '../src/lib/utils/timeRange.ts';

test('mulai lebih awal atau sama dengan selesai: sah', () => {
  assert.equal(isStartAfterEnd('08:00', '10:30'), false);
  assert.equal(isStartAfterEnd('09:15', '09:15'), false);
  assert.equal(isStartAfterEnd('00:00', '23:59'), false);
});

test('mulai melebihi selesai: tidak sah', () => {
  assert.equal(isStartAfterEnd('14:00', '13:59'), true);
  assert.equal(isStartAfterEnd('10:00', '08:30'), true);
  assert.equal(isStartAfterEnd('19:59', '08:00'), true);
});

test('Shift Malam yang melewati tengah malam tetap sah', () => {
  assert.equal(isStartAfterEnd('20:00', '07:59'), false);
  assert.equal(isStartAfterEnd('23:30', '00:30'), false);
  // di luar jendela Shift Malam tetap salah
  assert.equal(isStartAfterEnd('20:00', '08:00'), true);
  assert.equal(isStartAfterEnd('19:00', '02:00'), true);
});

test('isian kosong atau tidak terbaca belum dibandingkan', () => {
  assert.equal(isStartAfterEnd('', '08:00'), false);
  assert.equal(isStartAfterEnd('08:00', ''), false);
  assert.equal(isStartAfterEnd(undefined, undefined), false);
  assert.equal(isStartAfterEnd('abc', '08:00'), false);
});

test('menerima pemisah titik dan jam satu digit', () => {
  assert.equal(isStartAfterEnd('9.30', '08:00'), true);
  assert.equal(isStartAfterEnd('8:00', '9.30'), false);
});

test('buildTimeRangeMessage menyebut kedua pukul', () => {
  const msg = buildTimeRangeMessage('14:00', '13:00');
  assert.match(msg, /14:00/);
  assert.match(msg, /13:00/);
  assert.match(msg, /melebihi/);
});

test('Tab dengan pukul mulai dan selesai memperingatkan saat diubah dan memblokir saat dibagikan', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  for (const f of ['TabChecklist', 'TabStoring', 'TabKegiatan', 'TabKalibrasi', 'TabPerbaikan']) {
    const src = read(`src/components/features/${f}.tsx`);
    assert.match(src, /warnTimeRange\(/, `${f} harus memperingatkan saat pukul diubah`);
    assert.match(src, /if \(reportTimeRangeError\(/, `${f} harus memblokir pembagian bila pukul terbalik`);
  }
});

// === Pukul dibandingkan dengan waktu saat ini beserta tanggalnya ===
const at = (y, mo, d, h, mi, s = 0) => new Date(y, mo - 1, d, h, mi, s);

test('kemarin malam sah saat sekarang dini hari (27 Des 23:15-23:50, sekarang 28 Des 03:40)', () => {
  const now = at(2026, 12, 28, 3, 40);
  assert.equal(futureRangeMessage('2026-12-27', '23:15', '23:50', now), null);
  assert.equal(isFutureTime('2026-12-27', '23:50', undefined, now), false);
});

test('tanggal hari ini: pukul setelah sekarang ditolak, menit yang sama sah', () => {
  const now = at(2026, 12, 28, 3, 40, 30);
  assert.equal(isFutureTime('2026-12-28', '03:40', undefined, now), false);
  assert.equal(isFutureTime('2026-12-28', '03:41', undefined, now), true);
  assert.equal(isFutureTime('2026-12-28', '23:15', undefined, now), true);
});

test('tanggal yang belum terjadi selalu ditolak, juga saat ganti bulan dan tahun', () => {
  assert.equal(isFutureTime('2026-12-29', '01:00', undefined, at(2026, 12, 28, 3, 40)), true);
  assert.equal(isFutureTime('2026-12-31', '23:50', undefined, at(2027, 1, 1, 0, 5)), false);
  assert.equal(isFutureTime('2027-01-01', '00:10', undefined, at(2026, 12, 31, 23, 50)), true);
});

test('pukul selesai yang melewati tengah malam dihitung pada hari berikutnya', () => {
  const now = at(2026, 12, 28, 3, 40);
  assert.equal(isFutureTime('2026-12-27', '03:30', '23:15', now), false);
  assert.equal(isFutureTime('2026-12-27', '04:30', '23:15', now), true);
  assert.equal(isFutureTime('2026-12-31', '00:30', '23:15', at(2027, 1, 1, 0, 20)), true);
});

test('tanggal atau pukul kosong belum dibandingkan', () => {
  const now = at(2026, 12, 28, 3, 40);
  assert.equal(isFutureTime('', '23:50', undefined, now), false);
  assert.equal(isFutureTime('2026-12-28', '', undefined, now), false);
  assert.equal(futureRangeMessage('2026-12-28', '', '', now), null);
});

test('pesan menyebut tanggal dan pukul kedua sisi', () => {
  const now = at(2026, 12, 28, 3, 40);
  assert.equal(
    futureTimeMessage('Pukul Selesai', '2026-12-27', '04:30', '23:15', now),
    'Pukul Selesai (28/12/2026 04:30) tidak boleh melebihi waktu saat ini (28/12/2026 03:40)',
  );
  assert.match(futureRangeMessage('2026-12-28', '23:15', '23:50', now), /^Pukul Mulai/);
  assert.match(futureRangeMessage('2026-12-28', '03:00', '03:50', now), /^Pukul Selesai/);
});

test('semua Tab berpukul memakai aturan bersama, tanpa membandingkan tanggal UTC dengan jam lokal', () => {
  const read = (f) => readFileSync(new URL(`../src/components/features/${f}.tsx`, import.meta.url), 'utf8');
  for (const f of ['TabChecklist', 'TabStoring', 'TabKegiatan', 'TabKalibrasi', 'TabPerbaikan']) {
    assert.match(read(f), /futureRangeMessage\(/, `${f} harus memeriksa pukul saat dibagikan`);
  }
  for (const f of ['TabChecklist', 'TabStoring', 'TabKegiatan', 'TabKalibrasi', 'TabPerbaikan', 'TabBASerahTerima', 'TabInitialReport']) {
    const src = read(f);
    assert.match(src, /futureTimeMessage\(/, `${f} harus memeriksa pukul saat diubah`);
    assert.doesNotMatch(src, /currentTimeStr/, `${f} tidak boleh punya aturan pukul sendiri`);
    assert.doesNotMatch(src, /todayStr = now\.toISOString\(\)/, `${f} tidak boleh memakai tanggal UTC`);
  }
});
