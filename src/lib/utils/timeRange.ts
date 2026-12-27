// src/lib/utils/timeRange.ts
// Aturan pukul: mulai tidak boleh melebihi selesai, dan tanggal + pukul tidak boleh melebihi waktu saat ini.
// Modul murni agar bisa diuji langsung.

const toMinutes = (t?: string): number | null => {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec((t ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// Batas Shift Malam (20:00-08:00): satu-satunya rentang yang sah melewati tengah malam.
const SHIFT_MALAM_START = 20 * 60;
const SHIFT_MALAM_END = 8 * 60;

/**
 * `true` bila pukul mulai lebih lambat dari pukul selesai.
 * Rentang yang melewati tengah malam di Shift Malam (mulai >= 20:00 dan selesai < 08:00) tetap sah.
 * Isian kosong atau tidak terbaca dianggap belum bisa dibandingkan, bukan salah.
 */
export const isStartAfterEnd = (start?: string, end?: string): boolean => {
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s === null || e === null || s <= e) return false;
  return !(s >= SHIFT_MALAM_START && e < SHIFT_MALAM_END);
};

/** Kalimat maskot untuk rentang pukul yang terbalik. */
export const buildTimeRangeMessage = (start: string, end: string, noun = 'pukul'): string =>
  `Bip bip! Hasil scan: ${noun} mulai (${start}) melebihi ${noun} selesai (${end}). Mohon periksa lagi.`;

const parseTanggal = (tanggal?: string): [number, number, number] | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(tanggal ?? '');
  return m ? [Number(m[1]), Number(m[2]) - 1, Number(m[3])] : null;
};

/**
 * Tanggal + pukul form sebagai waktu lokal. Bila `mulai` diberikan dan rentangnya melewati tengah malam
 * di Shift Malam (mis. 23:15 - 00:30), pukul itu jatuh pada hari berikutnya.
 */
const toLocalDateTime = (tanggal?: string, pukul?: string, mulai?: string): Date | null => {
  const ymd = parseTanggal(tanggal);
  const minutes = toMinutes(pukul);
  if (!ymd || minutes === null) return null;
  const s = toMinutes(mulai);
  const nextDay = s !== null && s >= SHIFT_MALAM_START && minutes < SHIFT_MALAM_END;
  return new Date(ymd[0], ymd[1], ymd[2] + (nextDay ? 1 : 0), 0, minutes);
};

const pad = (n: number): string => String(n).padStart(2, '0');
const formatDateTime = (d: Date): string =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Waktu saat ini untuk pesan, lengkap dengan tanggalnya. */
export const nowLabel = (now: Date = new Date()): string => formatDateTime(now);

/**
 * `true` bila tanggal + pukul belum terjadi. Tanggal dan jam sama-sama waktu lokal; jangan memakai
 * `toISOString()` (UTC), karena pukul 00:00-06:59 WIB masih bertanggal kemarin di UTC.
 * Tanggal atau pukul yang kosong dianggap belum bisa dibandingkan. `mulai` hanya untuk pukul selesai.
 */
export const isFutureTime = (tanggal?: string, pukul?: string, mulai?: string, now: Date = new Date()): boolean => {
  const d = toLocalDateTime(tanggal, pukul, mulai);
  return d !== null && d > now;
};

/** Pesan bila tanggal + pukul belum terjadi, atau `null` bila sah. */
export const futureTimeMessage = (label: string, tanggal?: string, pukul?: string, mulai?: string, now: Date = new Date()): string | null => {
  const d = toLocalDateTime(tanggal, pukul, mulai);
  return d !== null && d > now
    ? `${label} (${formatDateTime(d)}) tidak boleh melebihi waktu saat ini (${nowLabel(now)})`
    : null;
};

/** Pemeriksaan pukul mulai lalu pukul selesai saat laporan dibagikan. */
export const futureRangeMessage = (tanggal?: string, mulai?: string, selesai?: string, now: Date = new Date()): string | null =>
  futureTimeMessage('Pukul Mulai', tanggal, mulai, undefined, now) ??
  futureTimeMessage('Pukul Selesai', tanggal, selesai, mulai, now);
