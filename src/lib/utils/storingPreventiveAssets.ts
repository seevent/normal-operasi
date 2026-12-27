// src/lib/utils/storingPreventiveAssets.ts
// Laporan Storing -> aset Preventive Daily yang menerima foto peralatan itu. Satu foto X-Ray PSCP D masuk ke semua X-Ray PSCP D,
// foto WTMD ke semua WTMD, dan seterusnya (spec 2026-12-27-storing-foto-per-aset-design.md).
//
// Aset tujuan TIDAK ditulis tangan per lokasi: peralatan + lokasi (+ nomor) form Storing dicocokkan ke aset Preventive
// dengan pencocok Kalibrasi (matchKalibrasiToPreventive). Modul murni agar bisa diuji langsung.

import { matchKalibrasiToPreventive, parseAssetPlace } from './kalibrasiPreventiveMatch.ts';
import type { KalibrasiEntryLike, PenempatanLike, UnmatchedItem } from './kalibrasiPreventiveMatch.ts';
import { periodKey, WIB_OFFSET_HOURS } from './preventivePeriod.ts';
import { countedAssetsForPeriod, isInWarehouse } from './preventiveGrouping.ts';
import type { PreventiveAsset } from './preventiveGrouping.ts';
import type { PreventiveGroup } from './preventiveGroups.ts';

export interface StoringFormLike {
  peralatan: string[];
  /** Lokasi terpilih (dipakai untuk semua peralatan, bukan hanya Access Control). */
  acLokasi: string[];
  /** Nomor per lokasi, mis. { 'HBSCP': '1.1-1.6', 'Aviobridge D': '1-7', 'Rampout D': '2,4,6' }. */
  acNomor: Record<string, string>;
}

/**
 * Nomor pilihan form Storing -> daftar titik. '1.1-1.6' -> 1.1..1.6, '1-7' -> 1..7, '2,4,6' -> 2, 4, 6,
 * '11-14' -> 11..14, '3' -> 3. Kosong / tidak terbaca -> [] (berarti semua titik di lokasi itu).
 */
export const expandStoringNomor = (nomor: string | null | undefined): string[] => {
  const out: string[] = [];
  for (const raw of String(nomor ?? '').split(',')) {
    const part = raw.trim();
    if (!part) continue;
    const dotted = /^(\d+)\.(\d+)\s*-\s*\1\.(\d+)$/.exec(part);
    if (dotted) {
      for (let i = Number(dotted[2]); i <= Number(dotted[3]); i++) out.push(`${dotted[1]}.${i}`);
      continue;
    }
    const range = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (range) {
      for (let i = Number(range[1]); i <= Number(range[2]); i++) out.push(String(i));
      continue;
    }
    // "1.1 - 1.6" yang dua angkanya beda induk (mis. 1.5-2.2) tidak dipakai form; diperlakukan sebagai satu titik apa adanya.
    out.push(part);
  }
  return [...new Set(out)];
};

/** Isian form Storing dalam bentuk entri Kalibrasi agar bisa memakai pencocok yang sama. */
export const storingToEntries = (form: StoringFormLike): KalibrasiEntryLike[] => {
  const peralatan = form.peralatan ?? [];
  const lokasi = form.acLokasi ?? [];
  if (peralatan.length === 0 || lokasi.length === 0) return [];
  // Access Control: nomor pintu sengaja diabaikan. Ketetapan pengguna: foto Rampout D masuk ke semua pintu Rampout D, dst.
  if (peralatan.includes('Access Control')) return [{ peralatan, acLokasi: lokasi }];
  const entries: KalibrasiEntryLike[] = [];
  for (const loc of lokasi) {
    const titik = expandStoringNomor(form.acNomor?.[loc]);
    if (titik.length === 0) entries.push({ peralatan, lokasi1: loc, lokasi2: '' });
    else for (const t of titik) entries.push({ peralatan, lokasi1: loc, lokasi2: t });
  }
  return entries;
};

export interface StoringAssetPlan<A extends PreventiveAsset = PreventiveAsset> {
  /** Aset yang menerima foto, berurutan menurut nama. */
  assets: A[];
  /** Aset gudang di tempat yang dicentang, bila tempat itu tidak punya aset lain yang cocok (mis. Lift Difable E). */
  warehouse: A[];
  /** Peralatan/lokasi form yang tidak punya aset Preventive (mis. ATRS, Belt 11-14). */
  unmatched: UnmatchedItem[];
}

const collator = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });
const byName = (x: PreventiveAsset, y: PreventiveAsset): number => collator.compare(x.name, y.name);

/** Aset Preventive Daily tujuan foto Storing. `assets` = seluruh daftar; yang nonaktif, tidak terjadwal, atau di gudang disaring di sini. */
export const planStoringAssets = <A extends PreventiveAsset>(
  form: StoringFormLike,
  assets: readonly A[],
  penempatan: readonly PenempatanLike[] = [],
): StoringAssetPlan<A> => {
  const entries = storingToEntries(form);
  const counted = countedAssetsForPeriod([...assets], 'DAILY') as A[];
  const { assets: matched, unmatched } = matchKalibrasiToPreventive(entries, counted, penempatan);
  const filled = new Set(matched.map((a) => `${a.assetType}|${parseAssetPlace(a).place}`));
  const stored = matchKalibrasiToPreventive(entries, assets.filter(isInWarehouse), penempatan).assets;
  return {
    assets: [...matched].sort(byName),
    warehouse: stored.filter((a) => !filled.has(`${a.assetType}|${parseAssetPlace(a).place}`)).sort(byName),
    unmatched,
  };
};

/** Group yang tempat-tempatnya cukup difoto dalam satu foto kumpulan (ketetapan pengguna). */
const BREAKDOWN_LIFT = /\bBREAKDOWN\s*&\s*LIFT\b/i;

/**
 * Lokasi form Access Control yang asetnya anggota group Breakdown & Lift (urutan `locations`). Dibaca dari keanggotaan group,
 * bukan daftar tetap: aset yang aktif lagi ikut sendiri, aset yang masuk gudang tidak ikut.
 */
export const breakdownLiftLocations = (locations: readonly string[], assets: readonly PreventiveAsset[], groups: readonly PreventiveGroup[]): string[] => {
  const group = groups.find((g) => BREAKDOWN_LIFT.test(g.name));
  if (!group) return [];
  const members = assets.filter((a) => a.groupId === group.id);
  return locations.filter((loc) => planStoringAssets({ peralatan: ['Access Control'], acLokasi: [loc], acNomor: {} }, members).assets.length > 0);
};

/** Toleransi jam perangkat yang sedikit lebih cepat dari jam server. */
const FUTURE_SKEW_MS = 5 * 60_000;

/**
 * Kunci periode DAILY untuk pukul selesai Storing. Tanggal form Storing adalah tanggal dinas: dinas malam 20.00-08.00
 * memakai tanggal mulai dinas, jadi pukul 02.00 bisa berarti tanggal itu atau sehari sesudahnya. Dipilih waktu
 * nyata terdekat yang tidak di masa depan. null bila tanggal/jam tidak valid atau semua kemungkinan di masa depan.
 */
export const storingDailyKey = (tanggal: string, jam: string, nowMs: number): string | null => {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tanggal ?? '').trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(String(jam ?? '').trim());
  if (!d || !t) return null;
  const hour = Number(t[1]);
  const base = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), hour - WIB_OFFSET_HOURS, Number(t[2]));
  if (Number.isNaN(base)) return null;
  const candidates = hour < 8 ? [base, base + 24 * 3_600_000] : [base];
  const past = candidates.filter((ms) => ms <= nowMs + FUTURE_SKEW_MS);
  if (past.length === 0) return null;
  return periodKey('DAILY', new Date(Math.max(...past)));
};
