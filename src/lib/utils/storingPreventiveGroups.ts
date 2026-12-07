// src/lib/utils/storingPreventiveGroups.ts
// Laporan Storing -> foto group Preventive Daily. Kolase Storing disimpan sebagai foto group untuk setiap group asset
// yang tersentuh laporan; foto group menjadikan setiap anggota group "Tersimpan" (lihat deriveAssetStatus).
//
// Group tujuan TIDAK ditulis tangan per lokasi: peralatan + lokasi (+ nomor) form Storing dicocokkan ke aset Preventive
// dengan pencocok Kalibrasi (matchKalibrasiToPreventive), lalu diambil group_id aset-aset itu. Group asset OPTIMA tidak
// selalu sama dengan tempat (HBSCP terbagi dua group, T2 CUSTOM berisi Arrival F, Belt 15/16, dan Red Lane).
// Modul murni agar bisa diuji langsung.

import { matchKalibrasiToPreventive } from './kalibrasiPreventiveMatch.ts';
import type { KalibrasiEntryLike, MatchableAsset, PenempatanLike, UnmatchedItem } from './kalibrasiPreventiveMatch.ts';
import { periodKey, WIB_OFFSET_HOURS } from './preventivePeriod.ts';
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
  // Access Control: nomor Avio/BL/Rampout tidak memengaruhi group (semua pintu satu terminal ada di group yang sama).
  if (peralatan.includes('Access Control')) return [{ peralatan, acLokasi: lokasi }];
  const entries: KalibrasiEntryLike[] = [];
  for (const loc of lokasi) {
    const titik = expandStoringNomor(form.acNomor?.[loc]);
    if (titik.length === 0) entries.push({ peralatan, lokasi1: loc, lokasi2: '' });
    else for (const t of titik) entries.push({ peralatan, lokasi1: loc, lokasi2: t });
  }
  return entries;
};

export interface GroupableAsset extends MatchableAsset {
  groupId?: string | null;
}

export interface StoringGroupTarget<A extends GroupableAsset = GroupableAsset> {
  group: PreventiveGroup;
  /** Aset group ini yang cocok dengan isian Storing. */
  matched: A[];
  /** Seluruh anggota group (yang ikut "Tersimpan" lewat foto group). */
  members: number;
}

export interface StoringGroupPlan<A extends GroupableAsset = GroupableAsset> {
  /** Group yang akan menerima kolase sebagai foto group. */
  targets: StoringGroupTarget<A>[];
  /** Group yang tersentuh tetapi belum punya QR code: server menolak foto group-nya. */
  noQr: StoringGroupTarget<A>[];
  /** Aset yang cocok tetapi tidak masuk group mana pun (kolase tidak tercatat untuk aset ini). */
  ungrouped: A[];
  /** Peralatan/lokasi form yang tidak punya aset Preventive (mis. ATRS, Belt 11-14). */
  unmatched: UnmatchedItem[];
}

/**
 * Rencana kiriman kolase Storing: group tujuan dalam urutan sort_order lalu nama.
 * `assets` sebaiknya aset yang terjadwal Daily dan tidak di gudang (countedAssetsForPeriod).
 */
export const planStoringGroups = <A extends GroupableAsset>(
  form: StoringFormLike,
  assets: readonly A[],
  groups: readonly PreventiveGroup[],
  penempatan: readonly PenempatanLike[] = [],
): StoringGroupPlan<A> => {
  const { assets: matched, unmatched } = matchKalibrasiToPreventive(storingToEntries(form), assets, penempatan);
  const byId = new Map(groups.map((g) => [g.id, g]));
  const touched = new Map<string, A[]>();
  const ungrouped: A[] = [];
  for (const asset of matched) {
    const group = asset.groupId ? byId.get(asset.groupId) : undefined;
    if (!group) {
      ungrouped.push(asset);
      continue;
    }
    const list = touched.get(group.id);
    if (list) list.push(asset);
    else touched.set(group.id, [asset]);
  }
  const ordered = [...touched.keys()]
    .map((id) => byId.get(id) as PreventiveGroup)
    .sort((x, y) => x.sortOrder - y.sortOrder || x.name.localeCompare(y.name, 'id', { numeric: true }));
  const all = ordered.map((group) => ({
    group,
    matched: touched.get(group.id) as A[],
    members: assets.filter((a) => a.groupId === group.id).length,
  }));
  return {
    targets: all.filter((t) => !!t.group.qrPublicId),
    noQr: all.filter((t) => !t.group.qrPublicId),
    ungrouped,
    unmatched,
  };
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
